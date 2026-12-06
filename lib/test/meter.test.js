import test from "node:test";
import assert from "node:assert/strict";
import { sessionTurns } from "../meter.js";

function scopeWith(events) {
  return {
    get(key) {
      if (key !== "sessions") return undefined;
      return { get: () => ({ snapshotEvents: () => events }) };
    }
  };
}

test("sessionTurns 按 turn 分组累计 usage", () => {
  const events = [
    { type: "turn/start" },
    { type: "user/message" },
    { type: "assistant/message", data: { usage: { inputTokens: 10, outputTokens: 5, reasoningTokens: 1 } } },
    { type: "assistant/message", data: { usage: { inputTokens: 20, outputTokens: 7 } } },
    { type: "turn/end" },
    { type: "turn/start" },
    { type: "assistant/message", data: { usage: { inputTokens: 4, outputTokens: 2 } } },
    { type: "turn/end" }
  ];
  const turns = sessionTurns(scopeWith(events), "s1");
  assert.equal(turns.length, 2);
  assert.equal(turns[0].turn, 1);
  assert.equal(turns[0].input, 30);
  assert.equal(turns[0].output, 12);
  assert.equal(turns[0].reasoning, 1);
  assert.equal(turns[0].calls, 2);
  assert.equal(turns[1].input, 4);
  assert.equal(turns[1].calls, 1);
});

test("sessionTurns 无 turn 标记时按 user/message 起步", () => {
  const events = [
    { type: "user/message" },
    { type: "assistant/message", data: { usage: { inputTokens: 3, outputTokens: 1 } } }
  ];
  const turns = sessionTurns(scopeWith(events), "s2");
  assert.equal(turns.length, 1);
  assert.equal(turns[0].input, 3);
});

test("sessionTurns 无会话返回空数组", () => {
  assert.deepEqual(sessionTurns({ get: () => undefined }, "x"), []);
  assert.deepEqual(sessionTurns(undefined, ""), []);
});
