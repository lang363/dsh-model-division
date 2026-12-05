// 三档模式预设 + 角色解析 + 风险文件匹配。纯函数，无 I/O。

export const MODE_IDS = ["frugal", "balanced", "quality"];

export const MODE_LABELS = Object.freeze({
  frugal: "省钱",
  balanced: "平衡",
  quality: "质量优先"
});

export const MODE_PRESETS = Object.freeze({
  frugal: {
    roleTiers: { planner: "cheap", executor: "cheap", reviewer: "cheap" },
    disablePlanner: true,
    policy: {
      review: { premiumOn: ["tests-failed"] },
      escalation: { maxPerTask: 1 }
    }
  },
  balanced: {
    roleTiers: { planner: "premium", executor: "cheap", reviewer: "cheap" },
    disablePlanner: false,
    policy: {
      review: { premiumOn: ["tests-failed", "high-risk-file", "large-diff", "uncertain"] },
      escalation: { maxPerTask: 1 }
    }
  },
  quality: {
    roleTiers: { planner: "premium", executor: "cheap", reviewer: "premium" },
    disablePlanner: false,
    policy: {
      review: { premiumOn: ["always"] },
      escalation: { maxPerTask: 3 }
    }
  }
});

/** 把某个模式预设应用到配置上，返回新配置。 */
export function applyMode(settings, mode) {
  const id = MODE_IDS.includes(mode) ? mode : "balanced";
  const preset = MODE_PRESETS[id];
  const roles = settings.roles.map((role) => {
    const tier = preset.roleTiers[role.id] || role.tier;
    const enabled = preset.disablePlanner && role.id === "planner" ? false : role.enabled;
    return { ...role, tier, enabled };
  });
  const policy = {
    ...settings.policy,
    review: { ...settings.policy.review, ...preset.policy.review },
    escalation: { ...settings.policy.escalation, ...preset.policy.escalation }
  };
  return { ...settings, mode: id, roles, policy };
}

/** 角色 → tier → provider/model，供 agent 直接使用。 */
export function resolveRoles(settings) {
  return settings.roles.map((role) => {
    const tier = settings.tiers[role.tier] || settings.tiers.cheap || {};
    return {
      id: role.id,
      label: role.label,
      tier: role.tier,
      enabled: role.enabled,
      maxTokens: role.maxTokens,
      tools: [...(role.tools || [])],
      context: role.context,
      provider: tier.provider || "",
      model: tier.model || ""
    };
  });
}

function globToRegExp(pattern) {
  const p = String(pattern || "").replace(/\\/g, "/");
  let out = "";
  let i = 0;
  while (i < p.length) {
    if (p.startsWith("**/", i)) { out += "(?:.*/)?"; i += 3; continue; }
    if (p.startsWith("/**", i)) { out += "(?:/.*)?"; i += 3; continue; }
    if (p.startsWith("**", i)) { out += ".*"; i += 2; continue; }
    const ch = p[i];
    if (ch === "*") { out += "[^/]*"; i += 1; continue; }
    if ("\\^$+.()|{}[]".includes(ch)) { out += `\\${ch}`; i += 1; continue; }
    out += ch;
    i += 1;
  }
  try {
    return new RegExp(`^${out}$`);
  } catch {
    return null;
  }
}

export function isRiskFile(filePath, patterns) {
  const file = String(filePath || "").replace(/\\/g, "/");
  for (const pattern of Array.isArray(patterns) ? patterns : []) {
    const re = globToRegExp(pattern);
    if (re && re.test(file)) return true;
  }
  return false;
}

/** 根据验证结果决定是否升级（返回布尔），保持策略可审计。 */
export function shouldEscalate(signals, policy) {
  const escalation = policy && policy.escalation ? policy.escalation : {};
  const on = Array.isArray(escalation.on) ? escalation.on : [];
  const hits = (Array.isArray(signals) ? signals : []).filter((s) => on.includes(s));
  return hits.length > 0 && (escalation.maxPerTask ?? 0) > 0;
}
