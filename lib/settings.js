import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const DEFAULT_SETTINGS = Object.freeze({
  version: 1,
  roles: [
    { id: "planner", label: "规划", provider: "", model: "", reasoningEffort: null, hint: "只出方案，不写代码" },
    { id: "executor", label: "执行", provider: "", model: "", reasoningEffort: null, hint: "按方案实现并自测" },
    { id: "reviewer", label: "审查", provider: "", model: "", reasoningEffort: null, hint: "检查结果并挑错" }
  ],
  pipelines: [
    { id: "dev", name: "标准开发", steps: ["planner", "executor", "reviewer"], passOutput: true }
  ],
  defaultPipelineId: "dev"
});

function text(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function normalizeRole(raw, index) {
  const r = raw && typeof raw === "object" ? raw : {};
  const id = text(r.id).trim() || `role-${index + 1}`;
  const effort = typeof r.reasoningEffort === "string" && r.reasoningEffort ? r.reasoningEffort : null;
  return {
    id,
    label: text(r.label).trim() || id,
    provider: text(r.provider).trim(),
    model: text(r.model).trim(),
    reasoningEffort: effort,
    hint: text(r.hint)
  };
}

function normalizePipeline(raw, index, roleIds) {
  const p = raw && typeof raw === "object" ? raw : {};
  const id = text(p.id).trim() || `pipe-${index + 1}`;
  const steps = Array.isArray(p.steps)
    ? p.steps.filter((s) => typeof s === "string" && roleIds.has(s))
    : [];
  return {
    id,
    name: text(p.name).trim() || `流水线${index + 1}`,
    steps,
    passOutput: p.passOutput !== false
  };
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const roles = Array.isArray(src.roles) && src.roles.length
    ? src.roles.map(normalizeRole)
    : DEFAULT_SETTINGS.roles.map((r) => ({ ...r }));
  const roleIds = new Set(roles.map((r) => r.id));
  const pipelines = Array.isArray(src.pipelines) && src.pipelines.length
    ? src.pipelines.map((p, i) => normalizePipeline(p, i, roleIds))
    : DEFAULT_SETTINGS.pipelines.map((p) => ({ ...p, steps: p.steps.filter((s) => roleIds.has(s)) }));
  const wanted = text(src.defaultPipelineId).trim();
  const defaultPipelineId = pipelines.some((p) => p.id === wanted)
    ? wanted
    : (pipelines[0] ? pipelines[0].id : "");
  return { version: 1, roles, pipelines, defaultPipelineId };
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
    const merged = reset
      ? base
      : normalizeSettings({ ...base, ...(patch && typeof patch === "object" ? patch : {}) });
    await writeAtomic(file, `${JSON.stringify(merged, null, 2)}\n`);
    return merged;
  });
}
