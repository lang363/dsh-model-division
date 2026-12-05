// 价格自动识别：按 provider / model 匹配规则。规则可扩展；不匹配则明确标记未知，绝不瞎猜。

export const PRICE_SOURCES = ["auto", "manual", "unknown"];

export const DEFAULT_PRICING = Object.freeze({
  mode: "auto",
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

/** 在规则表里找第一条命中的规则（对 "provider/model" 做不区分大小写的包含匹配）。 */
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
 * 返回 { priceIn, priceOut, source, note }。
 * source: "auto"（命中规则）/ "manual"（手动模式）/ "unknown"（未识别）。
 * priceIn/priceOut 为 null 时表示"没有可用价格"，调用方不得当成 0 计。
 */
export function lookupPrice(provider, model, pricing) {
  const mode = pricing && pricing.mode === "manual" ? "manual" : "auto";
  if (mode === "manual") {
    return { priceIn: null, priceOut: null, source: "manual", note: "手动定价" };
  }
  const rule = matchPriceRule(provider, model, pricing && pricing.rules);
  if (rule) {
    return {
      priceIn: num(rule.priceIn),
      priceOut: num(rule.priceOut),
      source: "auto",
      note: String(rule.note || rule.match)
    };
  }
  return { priceIn: null, priceOut: null, source: "unknown", note: "未识别，请手动填" };
}