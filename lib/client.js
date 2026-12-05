window.__ModuleLoader__.load({
  id: "dsh-model-division",
  factory(require) {
    "use strict";
    const { createElement: h, useState, useEffect } = require("react");
    const ID = "dsh-model-division";
    const API = `./api/${ID}/`;
    const TABS = [
      ["mode", "模式"],
      ["tiers", "档位"],
      ["roles", "角色"],
      ["policy", "策略"],
      ["report", "报表"]
    ];

    const css = `
      .dmd-trigger{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:8px;background:var(--dsw-alias-bg-layer-1,transparent);padding:4px 10px;min-height:30px;cursor:pointer}
      .dmd-panel{display:grid;gap:8px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:10px;background:var(--dsw-alias-bg-layer-1,transparent);font-size:13px;max-height:62vh;overflow:auto}
      .dmd-head,.dmd-foot,.dmd-tabs,.dmd-row,.dmd-note{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .dmd-head>b,.dmd-msg{margin-inline-end:auto}
      .dmd-msg{color:var(--dsw-alias-label-secondary,inherit);font-size:12px}
      .dmd-tabs{border-bottom:1px solid var(--dsw-alias-border-l2,#8884);padding-bottom:6px}
      .dmd-tab{font:inherit;color:inherit;border:1px solid transparent;border-radius:6px;background:transparent;padding:3px 8px;cursor:pointer}
      .dmd-tab[aria-selected=true]{border-color:var(--dsw-alias-border-l2,#8884);font-weight:600}
      .dmd-grid{display:grid;gap:6px}
      .dmd-row{justify-content:flex-start}
      .dmd-label{min-width:56px;font-weight:600}
      .dmd-row select,.dmd-row input{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:8px;background:var(--dsw-alias-bg-layer-1,transparent);padding:3px 7px;min-height:28px;max-width:180px}
      .dmd-num{width:84px}
      .dmd-note{font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-kv{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:12px}
      .dmd-kv b{font-weight:600}
    `;

    async function api(route, body, signal) {
      const res = await fetch(API + route, {
        credentials: "same-origin",
        signal,
        cache: "no-store",
        ...(body === undefined ? {} : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
      return data;
    }

    function numOr(value, fallback) {
      const n = Number(value);
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    }

    function Panel() {
      const [open, setOpen] = useState(false);
      const [tab, setTab] = useState("mode");
      const [config, setConfig] = useState(null);
      const [models, setModels] = useState([]);
      const [report, setReport] = useState(null);
      const [busy, setBusy] = useState(false);
      const [message, setMessage] = useState("");

      useEffect(() => {
        let alive = true;
        (async () => {
          try {
            const [m, c, r] = await Promise.all([api("models"), api("config"), api("report")]);
            if (!alive) return;
            setModels(Array.isArray(m.providers) ? m.providers : []);
            setConfig(c.settings);
            setReport(r.summary);
          } catch (error) {
            if (alive) setMessage(`加载失败：${error.message}`);
          }
        })();
        return () => { alive = false; };
      }, []);

      async function refreshReport() {
        try {
          const r = await api("report");
          setReport(r.summary);
        } catch (error) {
          setMessage(`报表刷新失败：${error.message}`);
        }
      }

      async function save(patch) {
        setBusy(true);
        setMessage("");
        try {
          const res = await api("config", { settings: patch });
          setConfig(res.settings);
          setMessage("已保存");
          await refreshReport();
        } catch (error) {
          setMessage(`保存失败：${error.message}`);
        } finally {
          setBusy(false);
        }
      }

      function saveEdits() {
        save({
          tiers: config.tiers,
          roles: config.roles,
          policy: config.policy,
          riskFiles: config.riskFiles
        });
      }

      function modelsOf(pid) {
        const found = models.find((p) => p.id === pid);
        return found ? found.models : [];
      }

      function patchTier(key, patch) {
        setConfig((c) => ({ ...c, tiers: { ...c.tiers, [key]: { ...c.tiers[key], ...patch } } }));
      }

      function patchRole(index, patch) {
        setConfig((c) => ({ ...c, roles: c.roles.map((r, i) => (i === index ? { ...r, ...patch } : r)) }));
      }

      function patchPolicy(patch) {
        setConfig((c) => ({ ...c, policy: { ...c.policy, ...patch } }));
      }

      function patchNested(group, patch) {
        setConfig((c) => ({ ...c, policy: { ...c.policy, [group]: { ...c.policy[group], ...patch } } }));
      }

      if (!open) {
        return h("button", {
          type: "button",
          className: "dmd-trigger",
          title: "模型分工",
          onClick: () => setOpen(true)
        }, `模型分工${config ? ` · ${config.mode}` : ""}`);
      }

      const head = () => h("div", { className: "dmd-head" },
        h("b", null, "模型分工"),
        h("span", { className: "dmd-msg" }, models.length ? "" : "未发现可用模型，请先到「设置 → 模型」添加"),
        h("button", { type: "button", onClick: () => setOpen(false) }, "收起")
      );

      const tabs = h("div", { className: "dmd-tabs" },
        TABS.map(([id, label]) => h("button", {
          key: id,
          type: "button",
          className: "dmd-tab",
          "aria-selected": tab === id,
          onClick: () => setTab(id)
        }, label))
      );

      if (!config) {
        return h("div", { className: "dmd-panel" }, head(), message || "加载中…");
      }

      let body;
      if (tab === "mode") {
        body = h("div", { className: "dmd-grid" },
          h("div", { className: "dmd-note" }, "切换模式会重置角色的档位与升级上限；价格、角色工具等仍可手动改。"),
          h("div", { className: "dmd-row" },
            [["frugal", "省钱"], ["balanced", "平衡"], ["quality", "质量优先"]].map(([id, label]) =>
              h("button", {
                key: id,
                type: "button",
                "aria-selected": config.mode === id,
                onClick: () => save({ mode: id })
              }, label)
            )
          )
        );
      } else if (tab === "tiers") {
        body = h("div", { className: "dmd-grid" },
          h("div", { className: "dmd-note" }, "单价按「每百万 token」计。价格没填时报表会标记为未定价。"),
          ["cheap", "premium"].map((key) =>
            h("div", { className: "dmd-row", key },
              h("span", { className: "dmd-label" }, key === "cheap" ? "便宜" : "贵"),
              h("select", {
                value: config.tiers[key].provider,
                onChange: (e) => {
                  const pid = e.currentTarget.value;
                  const first = modelsOf(pid)[0];
                  patchTier(key, { provider: pid, model: first ? first.id : "" });
                }
              },
                h("option", { value: "" }, "— 来源 —"),
                models.map((p) => h("option", { key: p.id, value: p.id }, p.name))
              ),
              h("select", {
                value: config.tiers[key].model,
                onChange: (e) => patchTier(key, { model: e.currentTarget.value })
              },
                h("option", { value: "" }, "— 模型 —"),
                modelsOf(config.tiers[key].provider).map((m) => h("option", { key: m.id, value: m.id }, m.name))
              ),
              h("input", {
                className: "dmd-num",
                type: "number",
                min: "0",
                step: "0.01",
                value: config.tiers[key].priceIn,
                onChange: (e) => patchTier(key, { priceIn: numOr(e.currentTarget.value, 0) }),
                placeholder: "入价/1M"
              }),
              h("input", {
                className: "dmd-num",
                type: "number",
                min: "0",
                step: "0.01",
                value: config.tiers[key].priceOut,
                onChange: (e) => patchTier(key, { priceOut: numOr(e.currentTarget.value, 0) }),
                placeholder: "出价/1M"
              })
            )
          )
        );
      } else if (tab === "roles") {
        body = h("div", { className: "dmd-grid" },
          config.roles.map((role, index) =>
            h("div", { className: "dmd-row", key: role.id },
              h("span", { className: "dmd-label" }, role.label || role.id),
              h("select", {
                value: role.tier,
                onChange: (e) => patchRole(index, { tier: e.currentTarget.value })
              },
                h("option", { value: "cheap" }, "cheap"),
                h("option", { value: "premium" }, "premium")
              ),
              h("label", { className: "dmd-note" },
                h("input", {
                  type: "checkbox",
                  checked: role.enabled,
                  onChange: (e) => patchRole(index, { enabled: e.currentTarget.checked })
                }),
                " 启用"
              ),
              h("input", {
                className: "dmd-num",
                type: "number",
                min: "256",
                step: "1000",
                value: role.maxTokens,
                onChange: (e) => patchRole(index, { maxTokens: numOr(e.currentTarget.value, 20000) }),
                placeholder: "maxTokens"
              })
            )
          )
        );
      } else if (tab === "policy") {
        const review = config.policy.review;
        const escalation = config.policy.escalation;
        const budget = config.policy.budget;
        body = h("div", { className: "dmd-grid" },
          h("label", { className: "dmd-note" },
            h("input", {
              type: "checkbox",
              checked: config.policy.preferSingleAgent,
              onChange: (e) => patchPolicy({ preferSingleAgent: e.currentTarget.checked })
            }),
            " 单干优先（能一个模型做完就不分工）"
          ),
          h("label", { className: "dmd-note" },
            h("input", {
              type: "checkbox",
              checked: config.policy.summaryOnlyHandoff,
              onChange: (e) => patchPolicy({ summaryOnlyHandoff: e.currentTarget.checked })
            }),
            " 步骤间只传摘要"
          ),
          h("label", { className: "dmd-note" },
            h("input", {
              type: "checkbox",
              checked: review.deterministic,
              onChange: (e) => patchNested("review", { deterministic: e.currentTarget.checked })
            }),
            " 确定性验证（测试/类型/lint）"
          ),
          h("label", { className: "dmd-note" },
            h("input", {
              type: "checkbox",
              checked: review.cheap,
              onChange: (e) => patchNested("review", { cheap: e.currentTarget.checked })
            }),
            " 便宜模型先审"
          ),
          h("div", { className: "dmd-row" },
            h("span", { className: "dmd-label" }, "升级"),
            h("span", { className: "dmd-note" }, "上限"),
            h("input", {
              className: "dmd-num",
              type: "number",
              min: "0",
              value: escalation.maxPerTask,
              onChange: (e) => patchNested("escalation", { maxPerTask: numOr(e.currentTarget.value, 1) })
            }),
            h("span", { className: "dmd-note" }, "次")
          ),
          h("div", { className: "dmd-row" },
            h("span", { className: "dmd-label" }, "大改动"),
            h("input", {
              className: "dmd-num",
              type: "number",
              min: "1",
              value: review.largeDiffLines,
              onChange: (e) => patchNested("review", { largeDiffLines: numOr(e.currentTarget.value, 300) })
            }),
            h("span", { className: "dmd-note" }, "行以上请贵模型审")
          ),
          h("div", { className: "dmd-row" },
            h("span", { className: "dmd-label" }, "预算"),
            h("input", {
              className: "dmd-num",
              type: "number",
              min: "0",
              value: budget.taskTokens,
              onChange: (e) => patchNested("budget", { taskTokens: numOr(e.currentTarget.value, 60000) })
            }),
            h("span", { className: "dmd-note" }, "token / 任务"),
            h("input", {
              className: "dmd-num",
              type: "number",
              min: "0",
              step: "0.01",
              value: budget.taskMoney,
              onChange: (e) => patchNested("budget", { taskMoney: numOr(e.currentTarget.value, 0.05) })
            }),
            h("span", { className: "dmd-note" }, "¥ / 任务")
          )
        );
      } else {
        const s = report || {};
        body = h("div", { className: "dmd-grid" },
          h("div", { className: "dmd-note" }, s.priced ? "" : "未填价格，金额按 0 计；请到「档位」填单价。"),
          h("div", { className: "dmd-kv" },
            h("b", null, "调用"), h("span", null, String(s.calls ?? 0)),
            h("b", null, "token"), h("span", null, String(s.tokens ?? 0)),
            h("b", null, "本次成本"), h("span", null, `¥${Number(s.cost ?? 0).toFixed(4)}`),
            h("b", null, "全用贵模型"), h("span", null, `¥${Number(s.baseline ?? 0).toFixed(4)}`),
            h("b", null, "节省"), h("span", null, `${Math.round(Number(s.savings ?? 0) * 100)}%`),
            h("b", null, "升级次数"), h("span", null, String(s.escalations ?? 0))
          ),
          h("div", { className: "dmd-row" },
            h("button", { type: "button", onClick: refreshReport }, "刷新报表")
          )
        );
      }

      return h("div", { className: "dmd-panel" },
        head(),
        tabs,
        body,
        h("div", { className: "dmd-foot" },
          h("span", { className: "dmd-msg" }, message),
          h("button", { type: "button", disabled: busy, onClick: saveEdits }, busy ? "保存中…" : "保存")
        )
      );
    }

    function apply(ctx) {
      ctx.effect(() => {
        const style = document.createElement("style");
        style.textContent = css;
        document.head.appendChild(style);
        return () => style.remove();
      }, `${ID}: style`);
      const register = (slotName, identity, component) => ctx.slots.inject(slotName,
        () => ctx.slots.register({ name: slotName, ...identity }, component));
      register("conversation.input.dock", { id: ID, order: 50 }, Panel);
    }

    return { name: ID, inject: ["slots", "locale"], apply };
  }
});
