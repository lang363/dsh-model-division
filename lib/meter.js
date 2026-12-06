// token 测量适配层：用宿主 session store + tokenMeter 读真实 usage；
// 拿不到时返回 null，由调用方决定是否退化为估算。绝不抛错。

export function estimateTokens(text) {
  const s = typeof text === "string" ? text : "";
  return s.length === 0 ? 0 : Math.max(1, Math.ceil(s.length / 4));
}

export function tokenMeterOf(scope) {
  try {
    return typeof scope?.get === "function" ? scope.get("tokenMeter") : undefined;
  } catch {
    return undefined;
  }
}

function sessionsOf(scope) {
  try {
    return typeof scope?.get === "function" ? scope.get("sessions") : undefined;
  } catch {
    return undefined;
  }
}

function usageOfSession(session) {
  const out = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, reasoningTokens: 0 };
  if (!session || typeof session.snapshotEvents !== "function") return out;
  for (const ev of session.snapshotEvents()) {
    if (ev && ev.type === "assistant/message" && ev.data && ev.data.usage) {
      const u = ev.data.usage;
      out.inputTokens += Number(u.inputTokens) || 0;
      out.outputTokens += Number(u.outputTokens) || 0;
      out.cacheReadTokens += Number(u.cacheReadTokens) || 0;
      out.reasoningTokens += Number(u.reasoningTokens) || 0;
    }
  }
  return out;
}

function contextOfSession(session) {
  try {
    const rc = session && typeof session.requestContext === "function" ? session.requestContext() : null;
    return { provider: rc && rc.provider ? rc.provider : "", model: rc && rc.model ? rc.model : "" };
  } catch {
    return { provider: "", model: "" };
  }
}

export function measureSession(scope, sessionId) {
  try {
    if (!sessionId) return null;
    const sessions = sessionsOf(scope);
    const session = sessions && typeof sessions.get === "function" ? sessions.get(sessionId) : undefined;
    if (!session) return null;
    const meter = tokenMeterOf(scope);
    if (!meter || typeof meter.measure !== "function") return null;
    const measured = meter.measure(session);
    const baseline = measured && measured.baseline;
    const usage = baseline && baseline.kind === "usage" ? baseline.usage : null;
    if (!usage) return null;
    return {
      inputTokens: Number(usage.inputTokens) || 0,
      outputTokens: Number(usage.outputTokens) || 0,
      reasoningTokens: Number(usage.reasoningTokens) || 0,
      cacheReadTokens: Number(usage.cacheReadTokens) || 0,
      totalTokens: Number(measured.totalTokens) || 0,
      source: "provider"
    };
  } catch {
    return null;
  }
}

/** 只取会话头（含 parentSession），用于判断是否子智能体会话。 */
export function sessionHeader(scope, sessionId) {
  try {
    if (!sessionId) return null;
    const sessions = sessionsOf(scope);
    const session = sessions && typeof sessions.get === "function" ? sessions.get(sessionId) : undefined;
    return session && session.header ? session.header : null;
  } catch {
    return null;
  }
}

/** 只取会话的 provider/model，不扫描事件，用于高频轮询。 */
export function sessionContext(scope, sessionId) {
  try {
    if (!sessionId) return null;
    const sessions = sessionsOf(scope);
    const session = sessions && typeof sessions.get === "function" ? sessions.get(sessionId) : undefined;
    if (!session) return null;
    return contextOfSession(session);
  } catch {
    return null;
  }
}

/** 直接累加一个会话历史里所有 assistant/message 的真实 usage。 */
export function sessionUsage(scope, sessionId) {
  try {
    if (!sessionId) return null;
    const sessions = sessionsOf(scope);
    const session = sessions && typeof sessions.get === "function" ? sessions.get(sessionId) : undefined;
    if (!session) return null;
    return { ...usageOfSession(session), ...contextOfSession(session) };
  } catch {
    return null;
  }
}

/**
 * 列出某个会话的所有子会话（子智能体）及其真实 usage。
 * 用于报表按角色自动拆分，不依赖手动 record_usage。
 */
export function childSessionsUsage(scope, conversationId) {
  try {
    if (!conversationId) return [];
    const sessions = sessionsOf(scope);
    if (!sessions || typeof sessions.list !== "function") return [];
    const out = [];
    for (const session of sessions.list()) {
      const header = session && session.header ? session.header : null;
      if (!header || header.parentSession !== conversationId) continue;
      const usage = usageOfSession(session);
      const ctx = contextOfSession(session);
      out.push({
        id: header.id || "",
        preset: header.agentPreset || "",
        provider: ctx.provider,
        model: ctx.model,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        reasoningTokens: usage.reasoningTokens,
        createdAt: header.createdAt || ""
      });
    }
    return out;
  } catch {
    return [];
  }
}
