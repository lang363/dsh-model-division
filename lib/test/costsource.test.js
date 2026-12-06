import test from "node:test";
import assert from "node:assert/strict";
import { summarizeSessionCost, flattenPriceCatalog, lookupFromCatalog } from "../costsource.js";

test("summarizeSessionCost 合并 own + subagents", () => {
  const cost = {
    found: true,
    own: { input: 1000, output: 200, cacheRead: 0, cacheWrite: 0, reasoning: 0, calls: 2, cost: 0.5, apiCost: 0.4 },
    subagents: { input: 3000, output: 500, reasoning: 100, calls: 4, cost: 0.2 },
    subagentCount: 2
  };
  const s = summarizeSessionCost(cost);
  assert.equal(s.found, true);
  assert.equal(s.tokens, 1000 + 200 + 3000 + 500 + 100);
  assert.equal(Math.round(s.cost * 100) / 100, 0.7);
  assert.equal(s.subagentCount, 2);
  assert.equal(summarizeSessionCost({ found: false }), null);
});

test("flattenPriceCatalog 提取 input/output/currency", () => {
  const catalog = {
    deepseek: { "deepseek-v4-pro": { USD: { input: 0.66, output: 1.98, currency: "USD" } } },
    moonshot: { "kimi-k3": { CNY: { input: 4, output: 16, currency: "CNY" } } }
  };
  const idx = flattenPriceCatalog(catalog);
  const a = lookupFromCatalog(idx, "deepseek", "DeepSeek-V4-Pro");
  assert.equal(a.priceIn, 0.66);
  assert.equal(a.priceOut, 1.98);
  assert.equal(a.currency, "USD");
  const b = lookupFromCatalog(idx, "moonshot", "kimi-k3");
  assert.equal(b.currency, "CNY");
});

test("cacheMiss 兜底作输入价", () => {
  const idx = flattenPriceCatalog({ p: { m: { v: { cacheMiss: 1, output: 2 } } } });
  const hit = lookupFromCatalog(idx, "p", "m");
  assert.equal(hit.priceIn, 1);
  assert.equal(hit.priceOut, 2);
});
