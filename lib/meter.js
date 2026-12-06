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

/**
 * 读取某个会话的真实 token usage。
 * 优先用最近一次调用的 provider usage；没有就返回 null（调用方退化为估算）。
 */
export function measureSession(scope, sessionId) {
  try {
    if (!sessionId) return null;
    const sessions = typeof scope?.get === "function" ? scope.get("sessions") : undefined;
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

/**
 * 直接累加一个会话历史里所有 assistant/message 的真实 usage。
 * 不依赖 record_usage，用于报表兜底，保证有真实数据。
 */
export function sessionUsage(scope, sessionId) {
  try {
    if (!sessionId) return null;
    const sessions = typeof scope?.get === "function" ? scope.get("sessions") : undefined;
    const session = sessions && typeof sessions.get === "function" ? sessions.get(sessionId) : undefined;
    if (!session || typeof session.snapshotEvents !== "function") return null;
    let inputTokens = 0;
    let outputTokens = 0;
    let cacheReadTokens = 0;
    let reasoningTokens = 0;
    for (const ev of session.snapshotEvents()) {
      if (ev && ev.type === "assistant/message" && ev.data && ev.data.usage) {
        inputTokens += Number(ev.data.usage.inputTokens) || 0;
        outputTokens += Number(ev.data.usage.outputTokens) || 0;
        cacheReadTokens += Number(ev.data.usage.cacheReadTokens) || 0;
        reasoningTokens += Number(ev.data.usage.reasoningTokens) || 0;
      }
    }
    const rc = typeof session.requestContext === "function" ? session.requestContext() : null;
    return {
      inputTokens,
      outputTokens,
      cacheReadTokens,
      reasoningTokens,
      provider: rc && rc.provider ? rc.provider : "",
      model: rc && rc.model ? rc.model : ""
    };
  } catch {
    return null;
  }
}
