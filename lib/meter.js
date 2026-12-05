// token 测量适配层：优先用宿主 tokenMeter，拿不到则退化为保守估算，并让调用方标注来源。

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
 * 尽力读取某个会话的实际 usage。
 * 任一步不可用都返回 null，绝不抛错、绝不假装有数据。
 */
export async function measureSession(scope, sessionId) {
  try {
    if (!sessionId) return null;
    const meter = tokenMeterOf(scope);
    if (!meter || typeof meter.measure !== "function") return null;
    const agents = typeof scope?.get === "function" ? scope.get("agents") : undefined;
    if (!agents || typeof agents.get !== "function") return null;
    const agent = agents.get(sessionId);
    const session = agent && agent.session;
    if (!session) return null;
    const measured = meter.measure(session);
    if (!measured || typeof measured !== "object") return null;
    return {
      inputTokens: Number(measured.inputTokens) || 0,
      outputTokens: Number(measured.outputTokens) || 0,
      source: "provider"
    };
  } catch {
    return null;
  }
}
