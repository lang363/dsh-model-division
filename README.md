# dsh-model-division · 模型分工

给“角色”绑定模型、编排成流水线，供 agent 按分工指派子智能体执行。
模型来源仍由「设置 → 模型」提供；本插件只管“谁干什么、用哪个模型”。

## 功能（MVP）

- 预置三个角色：规划 / 执行 / 审查（可改）。
- 每个角色绑定 provider + model（模型清单来自宿主 `ctx.llm`）。
- 配置落盘到 `$DSH_HOME/dsh-model-division/settings.json`。
- 注册 `model_roles` 工具：agent 读取当前分工，再用内置 `subagent` 的
  `provider` / `model` 按角色指派模型。
- 界面挂在聊天输入框旁（`conversation.input.dock` 插槽），点「模型分工」展开。

## 安装

纯 JS，无原生模块，可在鸿蒙端侧加载。

```bash
# 在宿主终端（PATH 已命中 pnpm 假壳）
pnpm add github.com/lang363/dsh-model-division
```

或在「设置 → 插件 → 安装插件」输入框填入包地址。安装后**重启 DSHM 应用**才会挂载生效。

## 依赖

- 宿主服务：`webServer`（提供 `/api/dsh-model-division/*`）、`tools`（注册 `model_roles`）、
  可选 `llm`（枚举模型；缺失时页面提示“未发现可用模型”）。
- 客户端：`slots`、`locale`。

## 已知限制

- 必须先在本机「设置 → 模型」里至少配置一个 provider/model，否则没有可绑定的模型。
- 设备内存较小，按分工并行跑子智能体建议 ≤3 且优先串行。
- 尚未在本会话内做过端到端挂载验证；如安装后界面或工具报错，把宿主日志贴回来即可修。
