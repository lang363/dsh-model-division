import { DEFAULT_SETTINGS, updateSettings, readSettings, mergeSettings } from "./settings.js";
import { applyMode, resolveRoles } from "./policy.js";
import { appendEntries, readEntries, summarize } from "./ledger.js";
import { lookupPrice } from "./pricing.js";
import { loadCatalog, lookupCatalog, resolveCatalogPath } from "./costmeter.js";
import { measureSession, sessionUsage, sessionContext, sessionHeader, sessionTurns, childSessionsUsage } from "./meter.js";
import { readSessionCost, summarizeSessionCost, readPriceCatalog, flattenPriceCatalog, lookupFromCatalog, splitModelKey } from "./costsource.js";

export const ROOT = "/api/dsh-model-division/";
const BODY_LIMIT = 512 * 1024;

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > BODY_LIMIT) {
        reject(Object.assign(new Error("request too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    req.on("end", () => {
      try {
        const raw = chunks.length ? Buffer.concat(chunks).toString("utf8") : "{}";
        const obj = JSON.parse(raw);
        resolve(obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {});
      } catch {
        reject(Object.assign(new Error("invalid json"), { status: 400 }));
      }
    });
    req.on("error", (err) => reject(err));
  });
}

function query(req) {
  try {
    return new URL(req.url || "/", "http://localhost").searchParams;
  } catch {
    return new URLSearchParams();
  }
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function tierForModel(settings, provider, model) {
  for (const key of ["cheap", "premium"]) {
    const t = settings.tiers[key];
    if (t && t.provider === provider && t.model === model) return t;
  }
  for (const key of ["cheap", "premium"]) {
    const t = settings.tiers[key];
    if (t && model && t.model === model) return t;
  }
  return null;
}

function resolved(settings) {
  return { ...settings, roles: resolveRoles(settings) };
}

async function withCatalog(settings) {
  try {
    const catalog = await loadCatalog(settings);
    if (!catalog || !catalog.index || catalog.index.size === 0) return { settings, catalog };
    const tiers = { ...settings.tiers };
    for (const key of ["cheap", "premium"]) {
      const tier = tiers[key];
      if (!tier || tier.priceSource === "manual") continue;
      const hit = lookupCatalog(catalog, tier.provider, tier.model);
      if (!hit) continue;
      tiers[key] = { ...tier, priceIn: hit.priceIn, priceOut: hit.priceOut, currency: hit.currency || tier.currency, priceSource: "cost-meter", priceNote: hit.note };
    }
    return { settings: { ...settings, tiers }, catalog };
  } catch {
    return { settings, catalog: null };
  }
}

async function listProviders(scope) {
  const llm = typeof scope?.get === "function" ? scope.get("llm") : undefined;
  if (!llm) return [];
  let providers = [];
  try {
    providers = await llm.listProviders();
  } catch {
    providers = [];
  }
  const out = [];
  for (const p of Array.isArray(providers) ? providers : []) {
    let models = [];
    try {
      models = await llm.listModels(p.id);
    } catch {
      models = [];
    }
    out.push({ id: p.id, name: p.name || p.id, models: (Array.isArray(models) ? models : []).map((m) => ({ id: m.id, name: m.name || m.id })) });
  }
  return out;
}

function route(scope, name, suffix, methods) {
  scope.effect(() => scope.webServer.register({
    kind: "exact",
    path: ROOT + suffix,
    auth: "required",
    async handler(req, res, peer) {
      if (peer?.principal?.kind !== "owner") {
        send(res, 403, { ok: false, error: "owner only" });
        return;
      }
      const method = req.method;
      const action = Object.hasOwn(methods, method) ? methods[method] : undefined;
      if (!action) {
        res.setHeader("Allow", Object.keys(methods).join(", "));
        send(res, 405, { ok: false, error: "method not allowed" });
        return;
      }
      try {
        const body = method === "POST" ? await readJson(req) : undefined;
        const result = await action(scope, body, req);
        send(res, 200, { ok: true, ...result });
      } catch (err) {
        send(res, err?.status ?? 500, { ok: false, error: err?.message ?? String(err) });
      }
    }
  }), `${name}: ${suffix}`);
}

export function registerRoutes(scope, name, version) {
  route(scope, name, "health", { GET: () => ({ plugin: name, version: version || "unknown" }) });

  route(scope, name, "models", {
    GET: async () => ({ providers: await listProviders(scope) })
  });

  route(scope, name, "prices/lookup", {
    GET: async (scope, _body, req) => {
      const settings = await readSettings();
      const q = query(req);
      const provider = q.get("provider") || "";
      const model = q.get("model") || "";
      try {
        const idx = flattenPriceCatalog(await readPriceCatalog(scope));
        const hit = lookupFromCatalog(idx, provider, model);
        if (hit && (hit.priceIn > 0 || hit.priceOut > 0)) {
          return { priceIn: hit.priceIn, priceOut: hit.priceOut, source: "cost-meter", currency: hit.currency, note: `cost-meter: ${hit.provider}/${hit.model}` };
        }
      } catch {}
      const catalog = await loadCatalog(settings);
      return lookupPrice(provider, model, settings.pricing, (p, m) => lookupCatalog(catalog, p, m));
    }
  });

  route(scope, name, "prices/catalog", {
    GET: async () => {
      const settings = await readSettings();
      const catalog = await loadCatalog(settings);
      return {
        path: catalog.path || resolveCatalogPath(settings),
        generatedAt: catalog.generatedAt,
        providers: catalog.providers,
        models: catalog.models,
        error: catalog.error
      };
    }
  });

  route(scope, name, "usage", {
    GET: (_scope, _body, req) => {
      const measured = measureSession(scope, query(req).get("session") || "");
      return measured ? { measured } : { measured: null, unavailable: true };
    }
  });

  route(scope, name, "turn-cost", {
    GET: async (scope, _body, req) => {
      const settings = await readSettings();
      const { settings: eff } = await withCatalog(settings);
      const id = query(req).get("session") || "";
      const turns = sessionTurns(scope, id);
      const premium = eff.tiers.premium;
      const priceOf = (tier, inTok, outTok) => (inTok * (tier.priceIn || 0) + outTok * (tier.priceOut || 0)) / 1e6;
      const ctx = sessionContext(scope, id);
      const tier = tierForModel(eff, ctx && ctx.provider, ctx && ctx.model) || eff.tiers.cheap;
      const out = turns.map((t) => {
        const outTok = t.output + t.reasoning;
        const cost = priceOf(tier, t.input, outTok);
        const baseline = priceOf(premium, t.input, outTok);
        return {
          turn: t.turn,
          input: t.input,
          output: t.output,
          reasoning: t.reasoning,
          tokens: t.input + t.output + t.reasoning,
          calls: t.calls,
          ts: t.ts,
          cost,
          baseline,
          savings: baseline > 0 ? 1 - cost / baseline : 0
        };
      });

      // 把子智能体按创建时间归到各轮：每轮显示这一轮实际用到的模型。
      const kids = childSessionsUsage(scope, id);
      const withSub = out.map((row, i) => {
        const next = out[i + 1];
        const rowTs = row.ts || 0;
        const nextTs = next && next.ts ? next.ts : Infinity;
        const subs = kids
          .filter((k) => {
            if (!k.createdAt) return false;
            const ct = Number(new Date(k.createdAt)) || 0;
            return ct >= rowTs && ct < nextTs;
          })
          .map((k) => {
            const t2 = tierForModel(eff, k.provider, k.model) || eff.tiers.cheap;
            const oTok = k.outputTokens + (k.reasoningTokens || 0);
            const c = priceOf(t2, k.inputTokens, oTok);
            return {
              provider: k.provider,
              model: k.model,
              tokens: k.inputTokens + oTok,
              cost: c
            };
          });
        return { ...row, subagents: subs };
      });

      return { sessionId: id, model: ctx && ctx.model, turns: withSub, currency: eff.pricing.currency };
    }
  });

  route(scope, name, "session-state", {
    GET: async (scope, _body, req) => {
      const settings = await readSettings();
      const id = query(req).get("session") || "";
      const ctx = sessionContext(scope, id);
      const header = sessionHeader(scope, id);
      const parentSession = header && typeof header.parentSession === "string" ? header.parentSession : "";
      return {
        sessionId: id,
        enabled: !(id && settings.sessions[id] === false),
        provider: ctx && ctx.provider ? ctx.provider : "",
        model: ctx && ctx.model ? ctx.model : "",
        parentSession,
        isSubagent: Boolean(parentSession)
      };
    }
  });

  route(scope, name, "session-toggle", {
    POST: async (_scope, body) => {
      const id = body && typeof body.sessionId === "string" ? body.sessionId : "";
      if (!id) throw Object.assign(new Error("missing sessionId"), { status: 400 });
      const enabled = !(body && body.enabled === false);
      const current = await readSettings();
      const sessions = { ...current.sessions };
      if (enabled) delete sessions[id];
      else sessions[id] = false;
      const settings = await updateSettings({ ...current, sessions });
      return { sessionId: id, enabled: !(settings.sessions[id] === false), settings };
    }
  });

  route(scope, name, "config", {
    GET: async () => {
      const settings = await readSettings();
      const { settings: effective, catalog } = await withCatalog(settings);
      return {
        settings: effective,
        resolved: resolved(effective),
        defaults: DEFAULT_SETTINGS,
        catalog: {
          path: catalog ? catalog.path : null,
          generatedAt: catalog ? catalog.generatedAt : "",
          models: catalog ? catalog.models : 0,
          error: catalog ? catalog.error : null
        }
      };
    },
    POST: async (_scope, body) => {
      const patch = body && body.settings && typeof body.settings === "object" ? body.settings : body;
      const current = await readSettings();
      let next = mergeSettings(current, patch);
      if (patch && typeof patch.mode === "string") next = applyMode(next, patch.mode);
      const { settings: effective } = await withCatalog(next);
      const settings = await updateSettings(effective);
      return { settings, resolved: resolved(settings) };
    }
  });

  route(scope, name, "report", {
    GET: async (scope, _body, req) => {
      const base = await readSettings();
      const { settings } = await withCatalog(base);
      const entries = await readEntries();
      const q = query(req);
      const taskId = q.get("task") || "";
      const conversationId = q.get("session") || "";
      const scopeName = q.get("scope") || "today";
      let summary = summarize(entries, settings.tiers, {
        taskId: taskId || undefined,
        conversationId: conversationId || undefined,
        sinceTs: scopeName === "all" ? undefined : startOfToday()
      });

      let cmSummary = null;
      if (conversationId) {
        const cm = summarizeSessionCost(await readSessionCost(scope, conversationId));
        if (cm && cm.tokens > 0) {
          const premiumTier = settings.tiers.premium;
          const allIn = cm.own.inputTokens + cm.subagents.inputTokens;
          const allOut = cm.own.outputTokens + cm.subagents.outputTokens + cm.own.reasoningTokens + cm.subagents.reasoningTokens;
          const baseline = (allIn * (premiumTier.priceIn || 0) + allOut * (premiumTier.priceOut || 0)) / 1e6;
          const byRole = {};
          const bySubagent = {};
          const addBucket = (b, target, hint) => {
            const bp = b.byProviderModel || {};
            const keys = Object.keys(bp);
            if (keys.length === 0) {
              if (b.inputTokens || b.outputTokens || b.cost) {
                const row = target[hint] || (target[hint] = { calls: 0, tokens: 0, cost: 0, provider: "", model: "" });
                row.calls += b.calls;
                row.tokens += b.inputTokens + b.outputTokens + b.reasoningTokens;
                row.cost += b.cost;
              }
              return;
            }
            for (const key of keys) {
              const val = bp[key] || {};
              const parts = splitModelKey(key);
              const tier = tierForModel(settings, parts.provider, parts.model) || settings.tiers.cheap;
              const role = hint === "subagent" ? (parts.model || "subagent") : (tier === premiumTier ? "planner" : "executor");
              const tk = (Number(val.input) || 0) + (Number(val.output) || 0) + (Number(val.reasoning) || 0);
              const row = target[role] || (target[role] = { calls: 0, tokens: 0, cost: 0, provider: parts.provider, model: parts.model });
              row.calls += Number(val.calls) || 0;
              row.tokens += tk;
              row.cost += Number(val.cost) || 0;
            }
          };
          addBucket(cm.own, byRole, "main");
          addBucket(cm.subagents, bySubagent, "subagent");
          cmSummary = {
            calls: (cm.own.calls + cm.subagents.calls) || 1,
            tokens: cm.tokens,
            cost: cm.cost,
            baseline,
            savings: baseline > 0 ? 1 - cm.cost / baseline : 0,
            escalations: 0,
            estimated: 0,
            priced: true,
            subagentCount: cm.subagentCount,
            byRole,
            bySubagent,
            source: "cost-meter"
          };
        }
      }
      if (cmSummary) summary = cmSummary;

      // 子智能体若未被 cost-meter 归到父会话，则枚举子会话补齐到主面板。
      if (summary && summary.bySubagent && Object.keys(summary.bySubagent).length === 0 && conversationId) {
        const kids = childSessionsUsage(scope, conversationId).filter((c) => c.inputTokens || c.outputTokens);
        if (kids.length > 0) {
          const premium = settings.tiers.premium;
          const priceOf = (tier, inTok, outTok) => (inTok * (tier.priceIn || 0) + outTok * (tier.priceOut || 0)) / 1e6;
          const bySubagent = { ...summary.bySubagent };
          let addTokens = 0;
          let addCost = 0;
          let addBase = 0;
          for (const c of kids) {
            const tier = tierForModel(settings, c.provider, c.model) || settings.tiers.cheap;
            const outTok = c.outputTokens + (c.reasoningTokens || 0);
            const cCost = priceOf(tier, c.inputTokens, outTok);
            const cTokens = c.inputTokens + c.outputTokens + (c.reasoningTokens || 0);
            const role = c.model || c.preset || "subagent";
            const row = bySubagent[role] || (bySubagent[role] = { calls: 0, tokens: 0, cost: 0, provider: c.provider, model: c.model });
            row.calls += 1;
            row.tokens += cTokens;
            row.cost += cCost;
            addTokens += cTokens;
            addCost += cCost;
            addBase += priceOf(premium, c.inputTokens, outTok);
          }
          const tokens = summary.tokens + addTokens;
          const cost = summary.cost + addCost;
          const baseline = summary.baseline + addBase;
          summary = { ...summary, tokens, cost, baseline, savings: baseline > 0 ? 1 - cost / baseline : 0, subagentCount: (summary.subagentCount || 0) + kids.length, bySubagent };
        }
      }

      if (!cmSummary && summary.calls === 0 && conversationId) {
        const premium = settings.tiers.premium;
        const priceOf = (tier, inTok, outTok) => (inTok * (tier.priceIn || 0) + outTok * (tier.priceOut || 0)) / 1e6;
        const withTokens = childSessionsUsage(scope, conversationId).filter((c) => c.inputTokens || c.outputTokens);
        if (withTokens.length > 0) {
          const byRole = {};
          let cost = 0;
          let baseline = 0;
          let total = 0;
          for (const c of withTokens) {
            const tier = tierForModel(settings, c.provider, c.model) || settings.tiers.cheap;
            const outTok = c.outputTokens + (c.reasoningTokens || 0);
            const cCost = priceOf(tier, c.inputTokens, outTok);
            const cBase = priceOf(premium, c.inputTokens, outTok);
            const cTokens = c.inputTokens + c.outputTokens + (c.reasoningTokens || 0);
            const role = tier === premium ? "planner" : "executor";
            const row = byRole[role] || (byRole[role] = { calls: 0, tokens: 0, cost: 0, provider: c.provider, model: c.model });
            row.calls += 1;
            row.tokens += cTokens;
            row.cost += cCost;
            cost += cCost;
            baseline += cBase;
            total += cTokens;
          }
          summary = { calls: withTokens.length, tokens: total, cost, baseline, savings: baseline > 0 ? 1 - cost / baseline : 0, escalations: 0, estimated: 0, priced: true, byRole, source: "children" };
        } else {
          const u = sessionUsage(scope, conversationId);
          if (u && (u.inputTokens || u.outputTokens)) {
            const tier = tierForModel(settings, u.provider, u.model) || settings.tiers.cheap;
            const outTok = u.outputTokens + (u.reasoningTokens || 0);
            const cost = priceOf(tier, u.inputTokens, outTok);
            const baseline = priceOf(premium, u.inputTokens, outTok);
            const total = u.inputTokens + u.outputTokens + (u.reasoningTokens || 0);
            summary = { calls: 1, tokens: total, cost, baseline, savings: baseline > 0 ? 1 - cost / baseline : 0, escalations: 0, estimated: 0, priced: true, byRole: { session: { calls: 1, tokens: total, cost } }, source: "session" };
          }
        }
      }

      return { summary, prices: { cheap: settings.tiers.cheap, premium: settings.tiers.premium }, currency: settings.pricing.currency };
    }
  });

  route(scope, name, "ledger", {
    POST: async (_scope, body) => {
      const list = Array.isArray(body && body.entries) ? body.entries : body && body.entry && typeof body.entry === "object" ? [body.entry] : Array.isArray(body) ? body : [];
      const recorded = await appendEntries(list);
      return { recorded };
    }
  });

  route(scope, name, "reset", {
    POST: async () => {
      const settings = await updateSettings(DEFAULT_SETTINGS, { reset: true });
      return { settings, resolved: resolved(settings) };
    }
  });
}
