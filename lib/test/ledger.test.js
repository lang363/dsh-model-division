import test from "node:test";
import assert from "node:assert/strict";
import { entryCost, entryBaseline, summarize, normalizeEntry } from "../ledger.js";

const tiers = {
  cheap: { provider: "a", model: "m1", priceIn: 0.1, priceOut: 0.2 },
  premium: { provider: "b", model: "m2", priceIn: 2, priceOut: 8 }
};

test("单条成本：便宜档 1M 输入 = ¥0.1", () => {
  const entry = { tier: "cheap", inputTokens: 1_000_000, outputTokens: 0 };
  assert.equal(Math.round(entryCost(entry, tiers) * 1e6) / 1e6, 0.1);
});

test("对照成本：同样 token 全用 premium 更贵", () => {
  const entry = { tier: "cheap", inputTokens: 1_000_000, outputTokens: 0 };
  assert.equal(entryBaseline(entry, tiers), 2);
});

test("账单聚合：节省比例为正且调用数正确", () => {
  const entries = [
    { tier: "cheap", role: "executor", inputTokens: 1_000_000, outputTokens: 0 },
    { tier: "premium", role: "planner", inputTokens: 100_000, outputTokens: 10_000 }
  ];
  const s = summarize(entries, tiers, {});
  assert.equal(s.calls, 2);
  assert.ok(s.cost > 0);
  assert.ok(s.baseline > s.cost);
  assert.ok(s.savings > 0.8);
  assert.equal(s.byRole.executor.calls, 1);
  assert.ok(s.priced);
});

test("按 taskId 过滤", () => {
  const entries = [
    { taskId: "t1", tier: "cheap", inputTokens: 1000, outputTokens: 0 },
    { taskId: "t2", tier: "cheap", inputTokens: 2000, outputTokens: 0 }
  ];
  const s = summarize(entries, tiers, { taskId: "t1" });
  assert.equal(s.calls, 1);
});

test("坏数据规范化不抛错", () => {
  const e = normalizeEntry({ tier: "x", inputTokens: -5, outputTokens: "9" });
  assert.equal(e.tier, "cheap");
  assert.equal(e.inputTokens, 0);
  assert.equal(e.outputTokens, 9);
});
