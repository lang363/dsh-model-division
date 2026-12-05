import { DEFAULT_SETTINGS, readSettings, updateSettings } from "./settings.js";

export const name = "dsh-model-division";
const ROOT = "/api/dsh-model-division/";
const BODY_LIMIT = 256 * 1024;

function send(response, status, payload) {
  response.statusCode = status;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.setHeader("cache-control", "no-store");
  response.setHeader("x-content-type-options", "nosniff");
  response.end(JSON.stringify(payload));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      total += chunk.length;
      if (total > BODY_LIMIT) {
        reject(Object.assign(new Error("请求体超过大小限制"), { status: 413 }));
        request.destroy();
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    request.on("end", () => {
      try {
        const raw = chunks.length ? Buffer.concat(chunks).toString("utf8") : "{}";
        const obj = JSON.parse(raw);
        resolve(obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {});
      } catch {
        reject(Object.assign(new Error("请求体必须为有效 JSON 对象"), { status: 400 }));
      }
    });
    request.on("error", (error) => reject(error));
  });
}

async function listProviders(llm) {
  if (!llm) return [];
  let providers = [];
  try {
    providers = await llm.listProviders();
  } catch {
    providers = [];
  }
  const out = [];
  for (const p of Array.isArray(providers) ? providers : []) {
    let models = [];
    try {
      models = await llm.listModels(p.id);
    } catch {
      models = [];
    }
    out.push({
      id: p.id,
      name: p.name || p.id,
      models: (Array.isArray(models) ? models : []).map((m) => ({ id: m.id, name: m.name || m.id }))
    });
  }
  return out;
}

function isOwner(peer) {
  return peer?.principal?.kind === "owner";
}

export function apply(ctx) {
  ctx.inject(["webServer"], (scope) => {
    scope.effect(() => scope.webServer.register({
      kind: "exact",
      path: ROOT + "models",
      auth: "required",
      async handler(_request, response, peer) {
        if (!isOwner(peer)) return send(response, 403, { ok: false, error: "仅限所有者" });
        try {
          const llm = typeof scope.get === "function" ? scope.get("llm") : undefined;
          const providers = await listProviders(llm);
          send(response, 200, { ok: true, providers });
        } catch (error) {
          send(response, 500, { ok: false, error: String(error) });
        }
      }
    }), `${name}: models`);

    scope.effect(() => scope.webServer.register({
      kind: "exact",
      path: ROOT + "roles",
      auth: "required",
      async handler(request, response, peer) {
        if (!isOwner(peer)) return send(response, 403, { ok: false, error: "仅限所有者" });
        try {
          if (request.method === "POST") {
            const body = await readJson(request);
            const patch = body.settings && typeof body.settings === "object" ? body.settings : body;
            const settings = await updateSettings(patch);
            send(response, 200, { ok: true, settings, defaults: DEFAULT_SETTINGS });
          } else {
            send(response, 200, { ok: true, settings: await readSettings(), defaults: DEFAULT_SETTINGS });
          }
        } catch (error) {
          send(response, error?.status ?? 500, { ok: false, error: error?.message ?? String(error) });
        }
      }
    }), `${name}: roles`);
  });

  ctx.inject(["tools"], (scope) => {
    scope.effect(() => scope.tools.register({
      name: "model_roles",
      description: "读取“模型分工”插件里用户配置的角色→模型映射与流水线。准备按角色分工执行任务前先调用它，再按角色用 subagent 的 provider/model 指派模型。",
      parameters: { type: "object", properties: {} },
      async execute() {
        const settings = await readSettings();
        return { content: [{ type: "text", text: JSON.stringify(settings, null, 2) }] };
      }
    }), `${name}: tool`);
  });
}
