import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSettings, mergeSettings } from "../settings.js";

test("默认配置是 v2，且有规划/执行/审查三个角色", () => {
  const s = normalizeSettings({});
  assert.equal(s.version, 2);
  assert.equal(s.mode, "balanced");
  assert.equal(s.roles.length, 3);
  assert.deepEqual(s.roles.map((r) => r.id), ["planner", "executor", "reviewer"]);
});

test("v1 配置能迁移：角色落到 cheap 档", () => {
  const s = normalizeSettings({ roles: [{ id: "a", label: "A", provider: "p", model: "m" }] });
  assert.equal(s.version, 2);
  assert.equal(s.mode, "balanced");
  assert.equal(s.roles.length, 1);
  assert.equal(s.roles[0].tier, "cheap");
});

test("合并配置时保留嵌套 policy 默认值", () => {
  const base = normalizeSettings({});
  const merged = mergeSettings(base, { policy: { escalation: { maxPerTask: 2 } } });
  assert.equal(merged.policy.escalation.maxPerTask, 2);
  assert.equal(merged.policy.review.deterministic, true);
  assert.equal(merged.policy.budget.taskTokens, 60000);
});

test("非法输入不抛错，回退到默认值", () => {
  const s = normalizeSettings({ roles: "nope", tiers: 5, policy: null });
  assert.equal(s.version, 2);
  assert.equal(s.roles.length, 3);
});
