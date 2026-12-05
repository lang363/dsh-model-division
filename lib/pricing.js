// 价格自动识别：先查 dsh-cost-meter 目录（由调用方注入），再退回本地规则；都不命中则明确标记未知。

export const PRICE_SOURCES = ["cost-meter", "auto", "manual", "unknown"];

export const DEFAULT_PRICING = Object.freeze({
  mode: "auto",
  currency: "USD",
  catalogPath: "",
  rules: [
    { match: "codearts", priceIn: 0, priceOut: 0, note: "本机 provider，按免费计" },
    { match: "ollama", priceIn: 0, priceOut: 0, note: "本地推理，按免费计" },
    { match: "lmstudio", priceIn: 0, priceOut: 0, note: "本地推理，按免费计" },
    { match: "localhost", priceIn: 0, priceOut: 0, note: "本地端点，按免费计" }
  ]
});

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

/** 在本地规则表里找第一条命中的规则（对 "provider/model" 做不区分大小写的包含匹配）。 */
export function matchPriceRule(provider, model, rules) {
  const hay = `${provider || ""}/${model || ""}`.toLowerCase();
  for (const rule of Array.isArray(rules) ? rules : []) {
    const needle = String((rule && rule.match) || "").trim().toLowerCase();
    if (!needle) continue;
    if (hay.includes(needle)) return rule;
  }
  return null;
}

/**
 * 查价。优先级：手动 > cost-meter 目录 > 本地规则 > 未知。
 * catalogLookup: 可选，(provider, model) => ({ priceIn, priceOut, currency, note, provider, model }) | null
 * 返回 { priceIn, priceOut, source, currency, note }；
 * priceIn/priceOut 为 null 表示“没有可用价格”，调用方不得当成 0 计。
 */
export function lookupPrice(provider, model, pricing, catalogLookup) {
  const mode = pricing && pricing.mode === "manual" ? "manual" : "auto";
  if (mode === "manual") {
    return { priceIn: null, priceOut: null, source: "manual", currency: null, note: "手动定价" };
  }

  if (typeof catalogLookup === "function") {
    try {
      const hit = catalogLookup(provider, model);
      if (hit) {
        return {
          priceIn: num(hit.priceIn),
          priceOut: num(hit.priceOut),
          source: "cost-meter",
          currency: hit.currency || "USD",
          note: hit.note || `cost-meter: ${hit.provider || ""}/${hit.model || ""}`
        };
      }
    } catch {
      // 目录读取失败时退回本地规则，不让查价整体失败
    }
  }

  const rule = matchPriceRule(provider, model, pricing && pricing.rules);
  if (rule) {
    return {
      priceIn: num(rule.priceIn),
      priceOut: num(rule.priceOut),
      source: "auto",
      currency: (pricing && pricing.currency) || "USD",
      note: String(rule.note || rule.match)
    };
  }

  return { priceIn: null, priceOut: null, source: "unknown", currency: null, note: "未识别，请手动填" };
}