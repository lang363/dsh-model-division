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

export function sessionTurns(scope, sessionId) {
  const out = [];
  try {
    if (!sessionId) return out;
    const sessions = sessionsOf(scope);
    const session = sessions && typeof sessions.get === "function" ? sessions.get(sessionId) : undefined;
    if (!session || typeof session.snapshotEvents !== "function") return out;
    let current = null;
    let index = 0;
    const begin = () => {
      if (current && (current.input || current.output || current.calls)) out.push(current);
      index += 1;
      current = { turn: index, input: 0, output: 0, reasoning: 0, calls: 0, ts: 0 };
    };
    for (const ev of session.snapshotEvents()) {
      const type = ev && ev.type;
      if (current && !current.ts) {
        const at = ev && (ev.at || ev.t);
        if (at) current.ts = Number(at) || 0;
      }
      if (type === "turn/start") begin();
      else if (type === "user/message") {
        if (!current) begin();
      } else if (type === "assistant/message" && ev.data && ev.data.usage) {
        if (!current) begin();
        const u = ev.data.usage;
        current.calls += 1;
        current.input += Number(u.inputTokens) || 0;
        current.output += Number(u.outputTokens) || 0;
        current.reasoning += Number(u.reasoningTokens) || 0;
      } else if (type === "turn/end" && current) {
        out.push(current);
        current = null;
      }
    }
    if (current && (current.input || current.output || current.calls)) out.push(current);
  } catch {
    return [];
  }
  return out;
}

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
