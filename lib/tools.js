import { readSettings } from "./settings.js";
import { appendEntries, readEntries, summarize } from "./ledger.js";
import { resolveRoles } from "./policy.js";
import { measureSession } from "./meter.js";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function registerTools(scope, name) {
  const output = {
    schema: {
      type: "object",
      properties: { content: { type: "string" } },
      required: ["content"],
      additionalProperties: false
    },
    render: (_args, value) => [{ type: "text", text: String(value && value.content != null ? value.content : "") }]
  };

  scope.effect(() => scope.tools.register({
    name: "model_roles",
    description: "读取当前模型分工配置：模式、档位、价格来源、各角色应使用的 provider/model 与策略。按角色派活前先调用它。",
    parameters: { type: "object", properties: {}, additionalProperties: false },
    output,
    guidance: {
      section: "model-division",
      order: "TOOL_SUBAGENT",
      text: "模型分工插件已启用。处理用户任务前先调用 model_roles：若 enabledForSession 为 false，则本对话不分工、按单模型处理。判断任务：问答/单步/小改 → 直接单模型完成，不分工（省钱）；多步实现 → 用 planner(贵) 出方案、executor(便宜) 实现；高风险或执行失败 → 才升级或加 reviewer。按角色用 subagent 的 provider/model 派活（规划→planner、执行→executor、审查→reviewer），不要把全部工作都留给当前模型；未配置模型时照常单干。每次角色任务完成后调用 record_usage 记账。"
    },
    async execute(args, exec) {
      try {
        const settings = await readSettings();
        const conversationId = exec && exec.agent && exec.agent.id ? String(exec.agent.id) : "";
        const enabledForSession = !(conversationId && settings.sessions[conversationId] === false);
        return {
          content: JSON.stringify({ ...settings, roles: resolveRoles(settings), enabledForSession, conversationId }, null, 2)
        };
      } catch (error) {
        return { content: JSON.stringify({ error: String(error && error.message ? error.message : error) }) };
      }
    }
  }), `${name}: model_roles`);

  scope.effect(() => scope.tools.register({
    name: "cost_report",
    description: "返回成本账单：调用次数、token、金额、相对全程 premium 的节省比例与软预算状态。",
    parameters: {
      type: "object",
      properties: { scope: { type: "string", enum: ["today", "all"] } },
      additionalProperties: false
    },
    output,
    async execute(args) {
      try {
        const settings = await readSettings();
        const entries = await readEntries();
        const summary = summarize(entries, settings.tiers, {
          sinceTs: args && args.scope === "all" ? undefined : startOfToday()
        });
        const budget = settings.policy.budget;
        const overBudget = budget && budget.taskMoney > 0 ? summary.cost > budget.taskMoney : false;
        return { content: JSON.stringify({ ...summary, budget: { ...budget, overBudget, enforced: false } }, null, 2) };
      } catch (error) {
        return { content: JSON.stringify({ error: String(error && error.message ? error.message : error) }) };
      }
    }
  }), `${name}: cost_report`);

  scope.effect(() => scope.tools.register({
    name: "record_usage",
    description: "记录一次角色任务的用量。给了 sessionId 就读宿主 tokenMeter 的真实 usage；否则用入参并标注估算。",
    parameters: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        role: { type: "string" },
        provider: { type: "string" },
        model: { type: "string" },
        tier: { type: "string", enum: ["cheap", "premium"] },
        inputTokens: { type: "number" },
        outputTokens: { type: "number" },
        sessionId: { type: "string" }
      },
      required: ["role"],
      additionalProperties: false
    },
    output,
    async execute(args, exec) {
      try {
        const measured = args && args.sessionId ? measureSession(scope, args.sessionId) : null;
        const entry = {
          ts: Date.now(),
          taskId: args && args.taskId ? args.taskId : "",
          conversationId: exec && exec.agent && exec.agent.id ? String(exec.agent.id) : "",
          sessionId: args && args.sessionId ? args.sessionId : "",
          role: args ? args.role : "",
          tier: args && args.tier === "premium" ? "premium" : "cheap",
          provider: args && args.provider ? args.provider : "",
          model: args && args.model ? args.model : "",
          inputTokens: measured ? measured.inputTokens : Number(args && args.inputTokens) || 0,
          outputTokens: measured ? measured.outputTokens : Number(args && args.outputTokens) || 0,
          reasoningTokens: measured ? measured.reasoningTokens : 0,
          cacheReadTokens: measured ? measured.cacheReadTokens : 0,
          source: measured ? "provider" : "estimate"
        };
        const recorded = await appendEntries([entry]);
        return { content: JSON.stringify({ recorded, source: entry.source }) };
      } catch (error) {
        return { content: JSON.stringify({ error: String(error && error.message ? error.message : error) }) };
      }
    }
  }), `${name}: record_usage`);
}
