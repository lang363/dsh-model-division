import { DEFAULT_SETTINGS, mergeSettings, readSettings, updateSettings } from "./settings.js";
import { applyMode, resolveRoles } from "./policy.js";
import { appendEntries, readEntries, summarize } from "./ledger.js";
import { lookupPrice } from "./pricing.js";
import { loadCatalog, lookupCatalog, resolveCatalogPath } from "./costmeter.js";
import { measureSession } from "./meter.js";

export const name = "dsh-model-division";
const VERSION = "0.4.0";
const ROOT = "/api/dsh-model-division/";
const BODY_LIMIT = 512 * 1024;

function send(response, status, payload) {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.setHeader("x-content-type-options", "nosniff");
  response.end(JSON.stringify(payload));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      total += chunk.length;
      if (total > BODY_LIMIT) {
        reject(Object.assign(new Error("请求体超过大小限制"), { status: 413 }));
        request.destroy();
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    request.on("end", () => {
      try {
        const raw = chunks.length ? Buffer.concat(chunks).toString("utf8") : "{}";
        const obj = JSON.parse(raw);
        resolve(obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {});
      } catch {
        reject(Object.assign(new Error("请求体必须为有效 JSON 对象"), { status: 400 }));
      }
    });
    request.on("error", (error) => reject(error));
  });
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
    out.push({
      id: p.id,
      name: p.name || p.id,
      models: (Array.isArray(models) ? models : []).map((m) => ({ id: m.id, name: m.name || m.id }))
    });
  }
  return out;
}

function query(request) {
  try {
    return new URL(request.url || "/", "http://local").searchParams;
  } catch {
    return new URLSearchParams();
  }
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function resolved(settings) {
  return { ...settings, roles: resolveRoles(settings) };
}

function applyCatalog(settings, catalog) {
  if (!catalog || !catalog.index || catalog.index.size === 0) return settings;
  const tiers = { ...settings.tiers };
  for (const key of ["cheap", "premium"]) {
    const tier = tiers[key];
    if (!tier || tier.priceSource === "manual") continue;
    const hit = lookupCatalog(catalog, tier.provider, tier.model);
    if (!hit) continue;
    tiers[key] = {
      ...tier,
      priceIn: hit.priceIn,
      priceOut: hit.priceOut,
      currency: hit.currency || tier.currency,
      priceSource: "cost-meter",
      priceNote: hit.note
    };
  }
  return { ...settings, tiers };
}

async function withCatalog(settings) {
  try {
    const catalog = await loadCatalog(settings);
    return { settings: applyCatalog(settings, catalog), catalog };
  } catch {
    return { settings, catalog: null };
  }
}

function route(scope, suffix, methods) {
  scope.effect(() => scope.webServer.register({
    kind: "exact",
    path: ROOT + suffix,
    auth: "required",
    async handler(request, response, peer) {
      if (peer?.principal?.kind !== "owner") {
        send(response, 403, { ok: false, error: "仅限所有者" });
        return;
      }
      const method = request.method;
      const action = Object.hasOwn(methods, method) ? methods[method] : undefined;
      if (!action) {
        response.setHeader("allow", Object.keys(methods).join(", "));
        send(response, 405, { ok: false, error: "不支持此请求方法" });
        return;
      }
      try {
        const body = method === "POST" ? await readJson(request) : undefined;
        const result = await action(scope, body);
        send(response, 200, { ok: true, ...result });
      } catch (error) {
        send(response, error?.status ?? 500, { ok: false, error: error?.message ?? String(error) });
      }
    }
  }), `${name}: ${suffix}`);
}

export function apply(ctx) {
  ctx.inject(["webServer"], (scope) => {
    route(scope, "health", {
      GET: () => ({ plugin: name, version: VERSION })
    });

    route(scope, "models", {
      GET: async () => ({ providers: await listProviders(scope) })
    });

    route(scope, "prices/lookup", {
      GET: async (_scope, _body, request) => {
        const settings = await readSettings();
        const catalog = await loadCatalog(settings);
        const q = query(request);
        return lookupPrice(
          q.get("provider") || "",
          q.get("model") || "",
          settings.pricing,
          (provider, model) => lookupCatalog(catalog, provider, model)
        );
      }
    });

    route(scope, "prices/catalog", {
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

    route(scope, "usage", {
      GET: (_scope, _body, request) => {
        const q = query(request);
        const measured = measureSession(scope, q.get("session") || "");
        return measured ? { measured } : { measured: null, unavailable: true };
      }
    });

    route(scope, "session-state", {
      GET: async (_scope, _body, request) => {
        const settings = await readSettings();
        const q = query(request);
        const id = q.get("session") || "";
        return { sessionId: id, enabled: !(id && settings.sessions[id] === false) };
      }
    });

    route(scope, "session-toggle", {
      POST: async (_scope, body) => {
        const id = body && typeof body.sessionId === "string" ? body.sessionId : "";
        if (!id) throw Object.assign(new Error("缺少 sessionId"), { status: 400 });
        const enabled = !(body && body.enabled === false);
        const current = await readSettings();
        const sessions = { ...current.sessions };
        if (enabled) delete sessions[id];
        else sessions[id] = false;
        const settings = await updateSettings({ ...current, sessions });
        return { sessionId: id, enabled, settings };
      }
    });

    route(scope, "config", {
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
        const patch = body.settings && typeof body.settings === "object" ? body.settings : body;
        const current = await readSettings();
        let next = mergeSettings(current, patch);
        if (typeof patch.mode === "string") next = applyMode(next, patch.mode);
        const { settings: effective } = await withCatalog(next);
        const settings = await updateSettings(effective);
        return { settings, resolved: resolved(settings) };
      }
    });

    route(scope, "report", {
      GET: async (_scope, _body, request) => {
        const base = await readSettings();
        const { settings } = await withCatalog(base);
        const entries = await readEntries();
        const q = query(request);
        const taskId = q.get("task") || "";
        const conversationId = q.get("session") || "";
        const sinceTs = startOfToday();
        const summary = summarize(entries, settings.tiers, {
          taskId: taskId || undefined,
          conversationId: conversationId || undefined,
          sinceTs
        });
        return { summary, prices: { cheap: settings.tiers.cheap, premium: settings.tiers.premium } };
      }
    });

    route(scope, "ledger", {
      POST: async (_scope, body) => {
        const list = Array.isArray(body.entries) ? body.entries : body.entry && typeof body.entry === "object" ? [body.entry] : Array.isArray(body) ? body : [];
        const recorded = await appendEntries(list);
        return { recorded };
      }
    });

    route(scope, "reset", {
      POST: async () => {
        const settings = await updateSettings(DEFAULT_SETTINGS, { reset: true });
        return { settings, resolved: resolved(settings) };
      }
    });
  });
}
