// 读取 dsh-cost-meter 自带的模型价格目录，供本插件自动识别使用。
// 目录随 cost-meter 版本更新，这里每次按 mtime 重新加载，做到“实时”。

import { existsSync, readdirSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { resolveDshHome } from "./settings.js";

const CACHE = new Map();

function emptyCatalog(error) {
  return { path: null, generatedAt: "", providers: 0, models: 0, index: new Map(), error };
}

export function candidatePaths(settings) {
  const out = [];
  const override = settings && settings.pricing && settings.pricing.catalogPath;
  if (typeof override === "string" && override.trim()) out.push(override.trim());
  const home = resolveDshHome();
  const profile = process.env.DSH_PROFILE;
  const profilesRoot = join(home, "profiles");
  try {
    if (existsSync(profilesRoot)) {
      for (const name of readdirSync(profilesRoot)) {
        out.push(join(profilesRoot, name, "node_modules", "dsh-cost-meter", "docs", "provider-pricing.json"));
      }
    }
  } catch {
    // 目录不可读时忽略，继续用其它候选路径
  }
  if (profile) out.push(join(profilesRoot, profile, "node_modules", "dsh-cost-meter", "docs", "provider-pricing.json"));
  out.push(join(home, "node_modules", "dsh-cost-meter", "docs", "provider-pricing.json"));
  return out;
}

export function resolveCatalogPath(settings) {
  for (const path of candidatePaths(settings)) {
    try {
      if (existsSync(path)) return path;
    } catch {
      // 忽略不可读路径，继续找下一个
    }
  }
  return null;
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function normKeys(model) {
  const lower = String(model || "").trim().toLowerCase();
  const keys = new Set([lower]);
  if (lower.startsWith("llm-")) keys.add(lower.slice(4));
  const slash = lower.split("/");
  if (slash.length > 1) keys.add(slash[slash.length - 1]);
  return [...keys].filter(Boolean);
}

export function indexCatalog(json, path = null) {
  const providers = json && typeof json === "object" && json.providers && typeof json.providers === "object"
    ? json.providers
    : {};
  const index = new Map();
  let providerCount = 0;
  let modelCount = 0;

  for (const [providerId, provider] of Object.entries(providers)) {
    const models = provider && typeof provider === "object" ? provider.models : undefined;
    if (!models || typeof models !== "object") continue;
    providerCount += 1;
    const currency = typeof provider.currency === "string" && provider.currency ? provider.currency : "USD";
    for (const [modelId, entry] of Object.entries(models)) {
      if (!entry || typeof entry !== "object") continue;
      if (entry.unpriced === true) continue;
      const priceIn = num(entry.input ?? entry.cacheMiss);
      const priceOut = num(entry.output);
      if (priceIn === null && priceOut === null) continue;
      modelCount += 1;
      const record = {
        provider: providerId,
        model: modelId,
        currency,
        priceIn: priceIn === null ? 0 : priceIn,
        priceOut: priceOut === null ? 0 : priceOut,
        checkedAt: typeof entry.checkedAt === "string" ? entry.checkedAt : ""
      };
      for (const key of normKeys(modelId)) {
        const existing = index.get(key);
        if (!existing || existing.model.length > record.model.length) index.set(key, record);
      }
    }
  }

  return {
    path,
    generatedAt: typeof json.generatedAt === "string" ? json.generatedAt : "",
    providers: providerCount,
    models: modelCount,
    index,
    error: null
  };
}

export async function loadCatalog(settings) {
  const path = resolveCatalogPath(settings);
  if (!path) return emptyCatalog("未找到 dsh-cost-meter 价格目录");
  let mtimeMs = 0;
  try {
    mtimeMs = statSync(path).mtimeMs;
  } catch (error) {
    return emptyCatalog(String(error));
  }
  const cached = CACHE.get(path);
  if (cached && cached.mtimeMs === mtimeMs) return cached.value;
  try {
    const json = JSON.parse(await readFile(path, "utf8"));
    const value = indexCatalog(json, path);
    CACHE.set(path, { mtimeMs, value });
    return value;
  } catch (error) {
    return emptyCatalog(String(error));
  }
}

export function lookupCatalog(catalog, provider, model) {
  if (!catalog || !catalog.index || catalog.index.size === 0) return null;

  for (const key of normKeys(model)) {
    const hit = catalog.index.get(key);
    if (hit) return { ...hit, note: `cost-meter: ${hit.provider}/${hit.model}${hit.checkedAt ? ` · ${hit.checkedAt}` : ""}` };
  }

  const qualified = `${provider || ""}/${model || ""}`.trim().toLowerCase();
  if (qualified) {
    for (const [, hit] of catalog.index) {
      if (`${hit.provider}/${hit.model}`.toLowerCase() === qualified) {
        return { ...hit, note: `cost-meter: ${hit.provider}/${hit.model}` };
      }
    }
  }

  const lower = String(model || "").trim().toLowerCase();
  if (lower.length >= 3) {
    let best = null;
    for (const [key, hit] of catalog.index) {
      if (key.includes(lower) || lower.includes(key)) {
        if (!best || key.length > best.key.length) best = { key, hit };
      }
    }
    if (best) {
      return { ...best.hit, note: `cost-meter: ${best.hit.provider}/${best.hit.model}（模糊匹配）` };
    }
  }

  return null;
}