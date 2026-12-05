import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PRICING, lookupPrice, matchPriceRule } from "../pricing.js";
import { normalizeSettings } from "../settings.js";

test("本机 provider 命规则，自动识别为 0", () => {
  const hit = lookupPrice("codearts", "deepseek-v4.1-flash-1017", DEFAULT_PRICING);
  assert.equal(hit.source, "auto");
  assert.equal(hit.priceIn, 0);
  assert.equal(hit.priceOut, 0);
});

test("未知付费模型标记 unknown，且价格不是 0", () => {
  const miss = lookupPrice("somecloud", "gpt-x", DEFAULT_PRICING);
  assert.equal(miss.source, "unknown");
  assert.equal(miss.priceIn, null);
  assert.equal(miss.priceOut, null);
});

test("手动模式不自动回填", () => {
  const r = lookupPrice("codearts", "m", { mode: "manual", rules: DEFAULT_PRICING.rules });
  assert.equal(r.source, "manual");
});

test("规则对 provider/model 做包含匹配", () => {
  const rule = matchPriceRule("my-proxy", "codearts-v2", DEFAULT_PRICING.rules);
  assert.ok(rule);
});

test("规范化时自动回填：命中为 auto，未命中为 unknown", () => {
  const s = normalizeSettings({
    version: 2,
    tiers: {
      cheap: { provider: "codearts", model: "m", priceSource: "auto" },
      premium: { provider: "somecloud", model: "x", priceSource: "auto" }
    }
  });
  assert.equal(s.tiers.cheap.priceSource, "auto");
  assert.equal(s.tiers.cheap.priceIn, 0);
  assert.equal(s.tiers.premium.priceSource, "unknown");
});

test("手动价格不被自动覆盖", () => {
  const s = normalizeSettings({
    version: 2,
    tiers: {
      cheap: { provider: "codearts", model: "m", priceIn: 9, priceOut: 9, priceSource: "manual" }
    }
  });
  assert.equal(s.tiers.cheap.priceIn, 9);
  assert.equal(s.tiers.cheap.priceSource, "manual");
});