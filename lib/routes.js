import { DEFAULT_SETTINGS, mergeSettings, readSettings, updateSettings } from "./settings.js";
import { applyMode, resolveRoles } from "./policy.js";
import { appendEntries, readEntries, summarize } from "./ledger.js";
import { lookupPrice } from "./pricing.js";
import { loadCatalog, lookupCatalog, resolveCatalogPath } from "./costmeter.js";
import { measureSession, sessionUsage, childSessionsUsage } from "./meter.js";

export const ROOT = "/api/dsh-model-division/";
const BODY_LIMIT = 512 * 1024;

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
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
    return new URL(req.url || "/", "http://local").searchParams;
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
        res.setHeader("allow", Object.keys(methods).join(", "));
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

export function registerRoutes(scope, name) {
  route(scope, name, "health", { GET: () => ({ plugin: name, version: "0.5.0" }) });

  route(scope, name, "models", { GET: async () => ({ providers: await listProviders(scope) }) });

  route(scope, name, "prices/lookup", {
    GET: async (_scope, _body, req) => {
      const settings = await readSettings();
      const catalog = await loadCatalog(settings);
      const q = query(req);
      return lookupPrice(q.get("provider") || "", q.get("model") || "", settings.pricing, (provider, model) => lookupCatalog(catalog, provider, model));
    }
  });

  route(scope, name, "prices/catalog", {
    GET: async () => {
      const settings = await readSettings();
      const catalog = await loadCatalog(settings);
      return { path: catalog.path || resolveCatalogPath(settings), generatedAt: catalog.generatedAt, providers: catalog.providers, models: catalog.models, error: catalog.error };
    }
  });

  route(scope, name, "usage", {
    GET: (_scope, _body, req) => {
      const measured = measureSession(scope, query(req).get("session") || "");
      return measured ? { measured } : { measured: null, unavailable: true };
    }
  });

  route(scope, name, "session-state", {
    GET: async (scope, _body, req) => {
      const settings = await readSettings();
      const id = query(req).get("session") || "";
      const u = sessionUsage(scope, id);
      return { sessionId: id, enabled: !(id && settings.sessions[id] === false), provider: u && u.provider ? u.provider : "", model: u && u.model ? u.model : "" };
    }
  });

  route(scope, name, "session-toggle", {
    POST: async (_scope, body) => {
      const id = body && typeof body.sessionId === "string" ? body.sessionId : "";
      if (!id) throw Object.assign(new Error("missing sessionId"), { status: 400 });
      const enabled = !(body && body.enabled === false);
      const current = await readSettings();
      const sessions = { ...current.sessions };
      if (enabled) delete sessions[id]; else sessions[id] = false;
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
        catalog: { path: catalog ? catalog.path : null, generatedAt: catalog ? catalog.generatedAt : "", models: catalog ? catalog.models : 0, error: catalog ? catalog.error : null }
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

      if (summary.calls === 0 && conversationId) {
        const prem = settings.tiers.premium;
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
            const cBase = priceOf(prem, c.inputTokens, outTok);
            const cTokens = c.inputTokens + c.outputTokens + (c.reasoningTokens || 0);
            const role = tier === prem ? "planner" : tier === settings.tiers.cheap ? "executor" : (c.preset || c.id || "child");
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
            const baseline = priceOf(prem, u.inputTokens, outTok);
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
      return { recorded: await appendEntries(list) };
    }
  });

  route(scope, name, "reset", {
    POST: async () => {
      const settings = await updateSettings(DEFAULT_SETTINGS, { reset: true });
      return { settings, resolved: resolved(settings) };
    }
  });
}
