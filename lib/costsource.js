// 用量与价格统一取自 dsh-cost-meter 的 costMeter 服务；
// 服务不可用时返回 null，由调用方回退到本地测量。

export function costMeterOf(scope) {
  try {
    return typeof scope?.get === "function" ? scope.get("costMeter") : undefined;
  } catch {
    return undefined;
  }
}

/** 读取某会话的真实用量与费用（own + subagents）。 */
export async function readSessionCost(scope, sessionId) {
  const svc = costMeterOf(scope);
  if (!svc || typeof svc.getSessionCost !== "function" || !sessionId) return null;
  try {
    return await svc.getSessionCost(sessionId);
  } catch {
    return null;
  }
}

/** 读取实时单价目录：provider → model → 变体 → 条目。 */
export async function readPriceCatalog(scope) {
  const svc = costMeterOf(scope);
  if (!svc || typeof svc.getPriceCatalog !== "function") return null;
  try {
    return await svc.getPriceCatalog();
  } catch {
    return null;
  }
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function bucket(s) {
  const x = s && typeof s === "object" ? s : {};
  return {
    inputTokens: num(x.input),
    outputTokens: num(x.output),
    cacheReadTokens: num(x.cacheRead),
    cacheWriteTokens: num(x.cacheWrite),
    reasoningTokens: num(x.reasoning),
    calls: num(x.calls),
    cost: num(x.cost),
    apiCost: num(x.apiCost),
    byProviderModel: x.byProviderModel && typeof x.byProviderModel === "object" ? x.byProviderModel : {}
  };
}

/** 把 costMeter.getSessionCost 结果压平成报表可用的结构。 */
export function summarizeSessionCost(cost) {
  if (!cost || cost.found !== true) return null;
  const own = bucket(cost.own);
  const sub = bucket(cost.subagents);
  const tokens = (b) => b.inputTokens + b.outputTokens + b.reasoningTokens;
  return {
    found: true,
    own,
    subagents: sub,
    subagentCount: num(cost.subagentCount),
    tokens: tokens(own) + tokens(sub),
    cost: own.cost + sub.cost
  };
}

/** 把 byProviderModel 的 key（可能是 "provider/model" 或自定义分隔）拆成 provider/model。 */
export function splitModelKey(key) {
  const s = String(key || "");
  if (s.includes("/")) {
    const i = s.indexOf("/");
    return { provider: s.slice(0, i), model: s.slice(i + 1) };
  }
  return { provider: "", model: s };
}

/**
 * 把三级价目表(provider→model→变体→entry)压平为 model 索引。
 * 价目条目字段：input / output / cacheMiss / cacheHit / currency。
 */
export function flattenPriceCatalog(catalog) {
  const index = new Map();
  if (!catalog || typeof catalog !== "object") return index;
  for (const [provider, models] of Object.entries(catalog)) {
    if (!models || typeof models !== "object") continue;
    for (const [model, variants] of Object.entries(models)) {
      if (!variants || typeof variants !== "object") continue;
      let entry = null;
      for (const v of Object.values(variants)) {
        if (v && typeof v === "object" && (v.input != null || v.cacheMiss != null || v.output != null)) {
          entry = v;
          break;
        }
      }
      if (!entry) continue;
      const priceIn = num(entry.input != null ? entry.input : entry.cacheMiss);
      const priceOut = num(entry.output);
      if (priceIn === 0 && priceOut === 0) continue;
      const rec = {
        provider,
        model,
        priceIn,
        priceOut,
        currency: typeof entry.currency === "string" && entry.currency ? entry.currency : "USD",
        unpriced: entry.unpriced === true
      };
      const key = model.toLowerCase();
      if (!index.has(key)) index.set(key, rec);
    }
  }
  return index;
}

/** 在压平后的目录里按 provider/model 查一条，命中返回 {priceIn,priceOut,currency}。 */
export function lookupFromCatalog(index, provider, model) {
  if (!index || index.size === 0) return null;
  const lower = String(model || "").trim().toLowerCase();
  if (!lower) return null;
  const direct = index.get(lower);
  if (direct) return direct;
  for (const [key, rec] of index) {
    if (key === lower || key.endsWith("/" + lower)) return rec;
  }
  return null;
}
