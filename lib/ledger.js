import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { resolveDshHome } from "./settings.js";

export function ledgerPath(dshHome = resolveDshHome()) {
  return join(dshHome, "dsh-model-division", "ledger.jsonl");
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function normalizeEntry(raw) {
  const e = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  return {
    ts: Number.isFinite(Number(e.ts)) ? Number(e.ts) : Date.now(),
    taskId: typeof e.taskId === "string" ? e.taskId : "",
    conversationId: typeof e.conversationId === "string" ? e.conversationId : "",
    sessionId: typeof e.sessionId === "string" ? e.sessionId : "",
    role: typeof e.role === "string" ? e.role : "",
    tier: e.tier === "premium" ? "premium" : "cheap",
    provider: typeof e.provider === "string" ? e.provider : "",
    model: typeof e.model === "string" ? e.model : "",
    inputTokens: num(e.inputTokens),
    outputTokens: num(e.outputTokens),
    cacheReadTokens: num(e.cacheReadTokens),
    reasoningTokens: num(e.reasoningTokens),
    escalated: e.escalated === true,
    source: e.source === "provider" ? "provider" : "estimate"
  };
}

export async function appendEntries(entries, file = ledgerPath()) {
  const list = (Array.isArray(entries) ? entries : []).map(normalizeEntry);
  if (list.length === 0) return 0;
  const dir = dirname(file);
  if (!existsSync(dir)) await mkdir(dir, { recursive: true });
  await appendFile(file, `${list.map((e) => JSON.stringify(e)).join("\n")}\n`, "utf8");
  return list.length;
}

export async function readEntries(file = ledgerPath()) {
  if (!existsSync(file)) return [];
  let raw = "";
  try {
    raw = await readFile(file, "utf8");
  } catch {
    return [];
  }
  const out = [];
  for (const line of raw.split("\n")) {
    const text = line.trim();
    if (!text) continue;
    try {
      out.push(normalizeEntry(JSON.parse(text)));
    } catch {
      // 跳过损坏行，不让一条坏数据毁掉整份账单
    }
  }
  return out;
}

function priceOf(tier, tiers) {
  const t = (tiers && tiers[tier]) || (tiers && tiers.cheap) || {};
  return { priceIn: num(t.priceIn), priceOut: num(t.priceOut) };
}

/** 单条账目成本（¥）。 */
export function entryCost(entry, tiers) {
  const { priceIn, priceOut } = priceOf(entry.tier, tiers);
  return (num(entry.inputTokens) * priceIn + (num(entry.outputTokens) + num(entry.reasoningTokens)) * priceOut) / 1_000_000;
}

/** 同样 token 若全程用 premium 的对照成本（¥）。 */
export function entryBaseline(entry, tiers) {
  const { priceIn, priceOut } = priceOf("premium", tiers);
  return (num(entry.inputTokens) * priceIn + (num(entry.outputTokens) + num(entry.reasoningTokens)) * priceOut) / 1_000_000;
}

function round6(n) {
  return Math.round(n * 1e6) / 1e6;
}

/** 聚合账单；scope = { conversationId?, taskId?, sinceTs? }。 */
export function summarize(entries, tiers, scope = {}) {
  let list = Array.isArray(entries) ? entries : [];
  if (scope.conversationId) list = list.filter((e) => e.conversationId === scope.conversationId);
  if (scope.taskId) list = list.filter((e) => e.taskId === scope.taskId);
  if (Number.isFinite(scope.sinceTs)) list = list.filter((e) => e.ts >= scope.sinceTs);

  let cost = 0;
  let baseline = 0;
  let tokens = 0;
  let escalations = 0;
  let estimated = 0;
  const byRole = {};

  for (const raw of list) {
    const entry = normalizeEntry(raw);
    const c = entryCost(entry, tiers);
    const b = entryBaseline(entry, tiers);
    cost += c;
    baseline += b;
    const t = entry.inputTokens + entry.outputTokens + entry.reasoningTokens;
    tokens += t;
    if (entry.escalated) escalations += 1;
    if (entry.source !== "provider") estimated += 1;
    const key = entry.role || "unknown";
    const row = byRole[key] || (byRole[key] = { calls: 0, tokens: 0, cost: 0 });
    row.calls += 1;
    row.tokens += t;
    row.cost += c;
  }

  const priced = Boolean(tiers && (tiers.cheap.priceIn || tiers.cheap.priceOut || tiers.premium.priceIn || tiers.premium.priceOut));
  return {
    calls: list.length,
    tokens,
    cost: round6(cost),
    baseline: round6(baseline),
    savings: baseline > 0 ? round6(1 - cost / baseline) : 0,
    escalations,
    estimated,
    priced,
    byRole
  };
}
