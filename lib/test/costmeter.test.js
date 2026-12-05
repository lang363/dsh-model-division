import test from "node:test";
import assert from "node:assert/strict";
import { indexCatalog, lookupCatalog } from "../costmeter.js";
import { lookupPrice } from "../pricing.js";

const json = {
  generatedAt: "2026-11-25",
  providers: {
    deepseek: {
      models: {
        "deepseek-v4-pro": { input: 0.66, output: 1.98, checkedAt: "2026-10-16" },
        "deepseek-v4.1-flash-1017": { input: 0.15, output: 0.6 },
        "unpriced-model": { unpriced: true }
      }
    },
    moonshot: {
      currency: "CNY",
      models: { "kimi-k3": { input: 4, output: 16 } }
    }
  }
};

test("目录索引跳过 unpriced，记录币种", () => {
  const catalog = indexCatalog(json);
  assert.equal(catalog.models, 3);
  assert.equal(catalog.generatedAt, "2026-11-25");
  const kimi = lookupCatalog(catalog, "moonshot", "kimi-k3");
  assert.equal(kimi.currency, "CNY");
  assert.equal(lookupCatalog(catalog, "x", "unpriced-model"), null);
});

test("精确匹配模型（忽略 llm- 前缀）", () => {
  const catalog = indexCatalog(json);
  const hit = lookupCatalog(catalog, "deepseek", "llm-deepseek-v4-pro");
  assert.equal(hit.provider, "deepseek");
  assert.equal(hit.priceIn, 0.66);
  assert.equal(hit.priceOut, 1.98);
});

test("查价优先命中 cost-meter 目录", () => {
  const catalog = indexCatalog(json);
  const hit = lookupPrice("deepseek", "deepseek-v4-pro", { mode: "auto", currency: "USD", rules: [] }, (p, m) => lookupCatalog(catalog, p, m));
  assert.equal(hit.source, "cost-meter");
  assert.equal(hit.priceIn, 0.66);
  assert.equal(hit.currency, "USD");
});

test("目录未命中退回本地规则", () => {
  const catalog = indexCatalog(json);
  const hit = lookupPrice("codearts", "local-x", { mode: "auto", currency: "USD", rules: [{ match: "codearts", priceIn: 0, priceOut: 0 }] }, (p, m) => lookupCatalog(catalog, p, m));
  assert.equal(hit.source, "auto");
  assert.equal(hit.priceIn, 0);
});

test("手动模式不查目录", () => {
  const catalog = indexCatalog(json);
  const hit = lookupPrice("deepseek", "deepseek-v4-pro", { mode: "manual", rules: [] }, (p, m) => lookupCatalog(catalog, p, m));
  assert.equal(hit.source, "manual");
  assert.equal(hit.priceIn, null);
});

test("模糊匹配只在没精确命中时兜底", () => {
  const catalog = indexCatalog(json);
  const hit = lookupCatalog(catalog, "x", "deepseek-v4");
  assert.ok(hit);
  assert.match(hit.note, /模糊匹配/);
});