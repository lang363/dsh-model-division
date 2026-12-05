import test from "node:test";
import assert from "node:assert/strict";
import { applyMode, isRiskFile, resolveRoles, shouldEscalate } from "../policy.js";
import { normalizeSettings } from "../settings.js";

test("省钱模式：关闭规划，角色全部落到 cheap", () => {
  const s = applyMode(normalizeSettings({}), "frugal");
  const planner = s.roles.find((r) => r.id === "planner");
  assert.equal(planner.enabled, false);
  assert.equal(planner.tier, "cheap");
  assert.equal(s.roles.find((r) => r.id === "executor").tier, "cheap");
});

test("质量优先：审查用 premium，升级上限 3", () => {
  const s = applyMode(normalizeSettings({}), "quality");
  assert.equal(s.roles.find((r) => r.id === "reviewer").tier, "premium");
  assert.equal(s.policy.escalation.maxPerTask, 3);
});

test("平衡模式：规划 premium、执行便宜", () => {
  const s = applyMode(normalizeSettings({}), "balanced");
  assert.equal(s.roles.find((r) => r.id === "planner").tier, "premium");
  assert.equal(s.roles.find((r) => r.id === "executor").tier, "cheap");
});

test("风险文件匹配（含前导目录）", () => {
  assert.equal(isRiskFile("src/auth/login.js", ["**/auth/**"]), true);
  assert.equal(isRiskFile("auth/login.js", ["**/auth/**"]), true);
  assert.equal(isRiskFile("src/ui/button.js", ["**/auth/**"]), false);
});

test("角色解析带出 provider/model", () => {
  const s = normalizeSettings({
    version: 2,
    tiers: {
      cheap: { provider: "a", model: "m1", priceIn: 0.1, priceOut: 0.2 },
      premium: { provider: "b", model: "m2", priceIn: 2, priceOut: 8 }
    }
  });
  const roles = resolveRoles(s);
  assert.equal(roles.find((r) => r.id === "executor").provider, "a");
  assert.equal(roles.find((r) => r.id === "planner").model, "m2");
});

test("升级判定：命中信号且预算未用尽才升级", () => {
  const policy = { escalation: { on: ["tests-failed"], maxPerTask: 1 } };
  assert.equal(shouldEscalate(["tests-failed"], policy), true);
  assert.equal(shouldEscalate(["unrelated"], policy), false);
  assert.equal(shouldEscalate(["tests-failed"], { escalation: { on: ["tests-failed"], maxPerTask: 0 } }), false);
});
