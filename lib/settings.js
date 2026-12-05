import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { MODE_IDS } from "./policy.js";
import { DEFAULT_PRICING, lookupPrice } from "./pricing.js";

const DEFAULT_TIERS = {
  cheap: { provider: "", model: "", priceIn: 0, priceOut: 0, priceSource: "auto", currency: "USD" },
  premium: { provider: "", model: "", priceIn: 0, priceOut: 0, priceSource: "auto", currency: "USD" }
};

const DEFAULT_ROLES = [
  { id: "planner", label: "规划", tier: "premium", enabled: true, maxTokens: 8000, tools: ["read", "grep", "glob"], context: "condensed" },
  { id: "executor", label: "执行", tier: "cheap", enabled: true, maxTokens: 40000, tools: ["read", "write", "edit", "bash"], context: "plan+relevant" },
  { id: "reviewer", label: "审查", tier: "cheap", enabled: true, maxTokens: 12000, tools: ["read", "grep", "bash"], context: "changed-lines" }
];

const DEFAULT_POLICY = {
  preferSingleAgent: true,
  summaryOnlyHandoff: true,
  review: {
    deterministic: true,
    cheap: true,
    premiumOn: ["tests-failed", "high-risk-file", "large-diff", "uncertain"],
    premiumScope: "changed-lines",
    largeDiffLines: 300
  },
  escalation: {
    on: ["tests-failed", "typecheck-failed", "repeated-error", "no-progress"],
    maxPerTask: 1,
    onlyFailedStep: true,
    rollbackFirst: true
  },
  budget: { taskTokens: 60000, taskMoney: 0.05, hardStop: false },
  cache: { enabled: true, ttlHours: 24 }
};

const DEFAULT_RISK_FILES = ["**/auth/**", "**/payment/**", "**/migrations/**", "**/*.sql"];

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function str(value) {
  return typeof value === "string" ? value : "";
}

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

function bool(value, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeTier(raw, fallback) {
  const t = raw && typeof raw === "object" ? raw : {};
  const sourceRaw = str(t.priceSource).trim();
  const priceSource = ["auto", "manual", "unknown", "cost-meter"].includes(sourceRaw)
    ? sourceRaw
    : t.priceIn === undefined && t.priceOut === undefined ? "auto" : "manual";
  return {
    provider: str(t.provider).trim(),
    model: str(t.model).trim(),
    priceIn: num(t.priceIn, fallback.priceIn),
    priceOut: num(t.priceOut, fallback.priceOut),
    currency: str(t.currency).trim() || str(fallback.currency).trim() || "USD",
    priceSource
  };
}

function normalizeTiers(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    cheap: normalizeTier(src.cheap, DEFAULT_TIERS.cheap),
    premium: normalizeTier(src.premium, DEFAULT_TIERS.premium)
  };
}

function normalizeRole(raw, index) {
  const r = raw && typeof raw === "object" ? raw : {};
  const id = str(r.id).trim() || `role-${index + 1}`;
  const tools = Array.isArray(r.tools) ? r.tools.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim()) : [];
  return {
    id,
    label: str(r.label).trim() || id,
    tier: r.tier === "premium" ? "premium" : "cheap",
    enabled: bool(r.enabled, true),
    maxTokens: Math.max(256, Math.floor(num(r.maxTokens, 20000))),
    tools,
    context: str(r.context).trim() || "plan+relevant"
  };
}

function normalizeRoles(raw) {
  const list = Array.isArray(raw) && raw.length ? raw.map(normalizeRole) : DEFAULT_ROLES.map((r) => ({ ...r, tools: [...r.tools] }));
  const seen = new Set();
  return list.map((r, index) => {
    let id = r.id;
    while (seen.has(id)) id = `${r.id}-${index}`;
    seen.add(id);
    return { ...r, id };
  });
}

function normalizePolicy(raw) {
  const p = raw && typeof raw === "object" ? raw : {};
  const review = p.review && typeof p.review === "object" ? p.review : {};
  const escalation = p.escalation && typeof p.escalation === "object" ? p.escalation : {};
  const budget = p.budget && typeof p.budget === "object" ? p.budget : {};
  const cache = p.cache && typeof p.cache === "object" ? p.cache : {};
  return {
    preferSingleAgent: bool(p.preferSingleAgent, DEFAULT_POLICY.preferSingleAgent),
    summaryOnlyHandoff: bool(p.summaryOnlyHandoff, DEFAULT_POLICY.summaryOnlyHandoff),
    review: {
      deterministic: bool(review.deterministic, DEFAULT_POLICY.review.deterministic),
      cheap: bool(review.cheap, DEFAULT_POLICY.review.cheap),
      premiumOn: Array.isArray(review.premiumOn) ? review.premiumOn.filter((x) => typeof x === "string" && x.trim()) : [...DEFAULT_POLICY.review.premiumOn],
      premiumScope: str(review.premiumScope).trim() || DEFAULT_POLICY.review.premiumScope,
      largeDiffLines: Math.max(1, Math.floor(num(review.largeDiffLines, DEFAULT_POLICY.review.largeDiffLines)))
    },
    escalation: {
      on: Array.isArray(escalation.on) ? escalation.on.filter((x) => typeof x === "string" && x.trim()) : [...DEFAULT_POLICY.escalation.on],
      maxPerTask: Math.max(0, Math.floor(num(escalation.maxPerTask, DEFAULT_POLICY.escalation.maxPerTask))),
      onlyFailedStep: bool(escalation.onlyFailedStep, DEFAULT_POLICY.escalation.onlyFailedStep),
      rollbackFirst: bool(escalation.rollbackFirst, DEFAULT_POLICY.escalation.rollbackFirst)
    },
    budget: {
      taskTokens: Math.max(0, Math.floor(num(budget.taskTokens, DEFAULT_POLICY.budget.taskTokens))),
      taskMoney: num(budget.taskMoney, DEFAULT_POLICY.budget.taskMoney),
      hardStop: bool(budget.hardStop, DEFAULT_POLICY.budget.hardStop)
    },
    cache: {
      enabled: bool(cache.enabled, DEFAULT_POLICY.cache.enabled),
      ttlHours: Math.max(1, Math.floor(num(cache.ttlHours, DEFAULT_POLICY.cache.ttlHours)))
    }
  };
}

function normalizeRiskFiles(raw) {
  return Array.isArray(raw) ? raw.filter((p) => typeof p === "string" && p.trim()).map((p) => p.trim()) : [...DEFAULT_RISK_FILES];
}

function normalizeSessions(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const [id, value] of Object.entries(src)) {
    if (typeof id === "string" && value === false) out[id] = false;
  }
  return out;
}

function normalizePricing(raw) {
  const p = raw && typeof raw === "object" ? raw : {};
  const rules = Array.isArray(p.rules) && p.rules.length
    ? p.rules.filter((r) => r && typeof r === "object" && str(r.match).trim()).map((r) => ({ match: str(r.match).trim(), priceIn: num(r.priceIn, 0), priceOut: num(r.priceOut, 0), note: str(r.note) }))
    : DEFAULT_PRICING.rules.map((r) => ({ ...r }));
  return {
    mode: p.mode === "manual" ? "manual" : "auto",
    currency: str(p.currency).trim() || DEFAULT_PRICING.currency || "USD",
    catalogPath: str(p.catalogPath).trim(),
    rules
  };
}

function applyAutoPrices(tiers, pricing) {
  if (!pricing || pricing.mode !== "auto") return tiers;
  const out = { ...tiers };
  for (const key of ["cheap", "premium"]) {
    const tier = out[key];
    if (!tier || tier.priceSource === "manual" || tier.priceSource === "cost-meter") continue;
    const hit = lookupPrice(tier.provider, tier.model, pricing);
    if (hit.source === "auto") {
      out[key] = { ...tier, priceIn: hit.priceIn, priceOut: hit.priceOut, priceSource: "auto" };
    } else {
      out[key] = { ...tier, priceSource: "unknown" };
    }
  }
  return out;
}

function migrateV1(src) {
  const roles = normalizeRoles(Array.isArray(src.roles) ? src.roles.map((r) => ({ id: r && r.id, label: r && r.label, tier: "cheap" })) : []);
  return {
    version: 2,
    mode: "balanced",
    tiers: clone(DEFAULT_TIERS),
    pricing: clone(DEFAULT_PRICING),
    roles,
    policy: clone(DEFAULT_POLICY),
    sessions: {},
    riskFiles: [...DEFAULT_RISK_FILES]
  };
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const looksV2 = Number(src.version) === 2 || (Array.isArray(src.roles) && src.roles.some((r) => r && typeof r === "object" && "tier" in r));
  const base = looksV2 ? src : migrateV1(src);
  const mode = MODE_IDS.includes(base.mode) ? base.mode : "balanced";
  const pricing = normalizePricing(base.pricing);
  return {
    version: 2,
    mode,
    pricing,
    tiers: applyAutoPrices(normalizeTiers(base.tiers), pricing),
    roles: normalizeRoles(base.roles),
    policy: normalizePolicy(base.policy),
    sessions: normalizeSessions(base.sessions),
    riskFiles: normalizeRiskFiles(base.riskFiles)
  };
}

export const DEFAULT_SETTINGS = normalizeSettings({});

export function mergeSettings(current, patch) {
  const base = normalizeSettings(current);
  const p = patch && typeof patch === "object" && !Array.isArray(patch) ? patch : {};
  const merged = {
    ...base,
    ...(typeof p.mode === "string" ? { mode: p.mode } : {}),
    tiers: p.tiers && typeof p.tiers === "object"
      ? {
          cheap: { ...base.tiers.cheap, ...(p.tiers.cheap || {}) },
          premium: { ...base.tiers.premium, ...(p.tiers.premium || {}) }
        }
      : base.tiers,
    pricing: p.pricing && typeof p.pricing === "object"
      ? { ...base.pricing, ...p.pricing, rules: Array.isArray(p.pricing.rules) ? p.pricing.rules : base.pricing.rules }
      : base.pricing,
    roles: Array.isArray(p.roles) ? p.roles : base.roles,
    policy: p.policy && typeof p.policy === "object"
      ? {
          ...base.policy,
          ...p.policy,
          review: { ...base.policy.review, ...(p.policy.review || {}) },
          escalation: { ...base.policy.escalation, ...(p.policy.escalation || {}) },
          budget: { ...base.policy.budget, ...(p.policy.budget || {}) },
          cache: { ...base.policy.cache, ...(p.policy.cache || {}) }
        }
      : base.policy,
    sessions: p.sessions && typeof p.sessions === "object" ? { ...base.sessions, ...p.sessions } : base.sessions,
    riskFiles: Array.isArray(p.riskFiles) ? p.riskFiles : base.riskFiles
  };
  return normalizeSettings(merged);
}

export function resolveDshHome() {
  const custom = process.env.DSH_HOME;
  if (typeof custom === "string" && custom.trim() !== "") return custom.trim();
  return join(homedir(), ".dsh");
}

export function settingsFilePath(dshHome = resolveDshHome()) {
  return join(dshHome, "dsh-model-division", "settings.json");
}

let writeQueue = Promise.resolve();
function enqueue(task) {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(() => {}, () => {});
  return next;
}

async function writeAtomic(file, content) {
  const dir = dirname(file);
  if (!existsSync(dir)) await mkdir(dir, { recursive: true });
  const nonce = randomUUID();
  const tmp = `${file}.${process.pid}.${nonce}.tmp`;
  await writeFile(tmp, content, "utf8");
  await rename(tmp, file);
}

export async function readSettings(file = settingsFilePath()) {
  if (!existsSync(file)) return normalizeSettings(DEFAULT_SETTINGS);
  try {
    return normalizeSettings(JSON.parse(await readFile(file, "utf8")));
  } catch {
    return normalizeSettings(DEFAULT_SETTINGS);
  }
}

export async function updateSettings(patch, options = {}) {
  const file = options.file ?? settingsFilePath();
  const reset = options.reset === true;
  return enqueue(async () => {
    const base = reset ? normalizeSettings(DEFAULT_SETTINGS) : await readSettings(file);
    const merged = reset ? base : mergeSettings(base, patch);
    await writeAtomic(file, `${JSON.stringify(merged, null, 2)}\n`);
    return merged;
  });
}
