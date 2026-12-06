window.__ModuleLoader__.load({
  id: "dsh-model-division",
  factory(require) {
    "use strict";
    const { createElement: h, useState, useEffect, useSyncExternalStore } = require("react");
    const ID = "dsh-model-division";
    const API = `./api/${ID}/`;
    const MODES = [
      ["frugal", "省钱", "贵模型只兜底，几乎全用便宜模型"],
      ["balanced", "平衡", "贵模型定标准，便宜模型执行（推荐）"],
      ["quality", "质量优先", "贵模型全程把关，可能比单模型还贵"]
    ];
    const TABS = [["mode", "模式"], ["tiers", "档位"], ["roles", "角色"], ["policy", "策略"], ["report", "报表"]];

    const css = `
      .dmd-icon{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer}
      .dmd-icon:hover{background:var(--dsw-alias-bg-layer-2,#8882);color:var(--dsw-alias-label-primary,inherit)}
      .dmd-mask{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.34);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
      .dmd-dialog{width:min(620px,calc(100vw - 32px));max-height:min(84vh,780px);overflow:auto;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:16px;background:var(--dsw-alias-bg-layer-1,#1b1b1b);color:var(--dsw-alias-label-primary,inherit);box-shadow:0 18px 60px rgba(0,0,0,.36);padding:16px;display:grid;gap:12px;font-size:13px;line-height:1.5}
      .dmd-top{display:flex;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l2,#8884)}
      .dmd-title{font-weight:650;font-size:15px}
      .dmd-badge{font-size:11px;padding:2px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#8882);border:1px solid var(--dsw-alias-border-l2,#8884);font-weight:600;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-x{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer}
      .dmd-x:hover{background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-toggle{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:4px 10px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:999px;cursor:pointer;user-select:none}
      .dmd-toggle input{width:15px;height:15px;margin:0;accent-color:currentColor}
      .dmd-toggle[data-disabled=true]{opacity:.5}
      .dmd-seg{display:flex;gap:2px;padding:3px;border-radius:10px;background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-seg button{flex:1;border:0;background:transparent;color:inherit;font:inherit;padding:6px 8px;border-radius:7px;cursor:pointer;white-space:nowrap}
      .dmd-seg button[aria-selected=true]{background:var(--dsw-alias-bg-layer-1,#1b1b1b);box-shadow:0 1px 2px rgba(0,0,0,.22);font-weight:600}
      .dmd-body{display:grid;gap:10px}
      .dmd-field{display:grid;gap:4px;min-width:0;flex:1}
      .dmd-field>span{font-size:11px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .dmd-3{display:grid;grid-template-columns:1.2fr .8fr .8fr;gap:10px}
      .dmd-input{width:100%;box-sizing:border-box;font:inherit;color:inherit;background:var(--dsw-alias-bg-layer-2,#8882);border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:9px;padding:6px 9px;min-height:32px}
      .dmd-card{padding:10px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:12px;display:grid;gap:8px}
      .dmd-cardHead{display:flex;align-items:center;gap:8px;font-weight:600}
      .dmd-srcLine{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .dmd-src{font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,#8884)}
      .dmd-role{display:grid;grid-template-columns:1fr auto auto;gap:10px;align-items:end;padding:10px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:12px}
      .dmd-role:hover{background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-switch{display:flex;align-items:center;gap:7px;min-height:32px;cursor:pointer;font-size:12px;padding:0 9px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:9px;background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-modeBtn{display:grid;gap:2px;text-align:start;padding:11px 12px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:12px;background:transparent;color:inherit;font:inherit;cursor:pointer}
      .dmd-modeBtn b{font-size:13px}
      .dmd-modeBtn span{font-size:11px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-modeBtn[aria-selected=true]{border-color:var(--dsw-alias-label-primary,currentColor);box-shadow:inset 0 0 0 1px currentColor}
      .dmd-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
      .dmd-stat{padding:10px 12px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:12px;background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-stat:first-child{background:var(--dsw-alias-bg-layer-1,#1b1b1b);border-color:var(--dsw-alias-label-secondary,currentColor)}
      .dmd-stat b{display:block;font-size:18px;line-height:1.3;font-variant-numeric:tabular-nums}
      .dmd-stat span{font-size:11px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-kv{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-kv b{color:var(--dsw-alias-label-primary,inherit);font-weight:600;font-variant-numeric:tabular-nums}
      .dmd-foot{display:flex;align-items:center;gap:10px;padding-top:2px}
      .dmd-msg{margin-inline-end:auto;font-size:12px;color:var(--dsw-alias-label-secondary,inherit);overflow-wrap:anywhere}
      .dmd-act{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2,#8884);background:var(--dsw-alias-bg-layer-2,#8882);border-radius:9px;padding:6px 14px;min-height:32px;cursor:pointer}
      .dmd-act:disabled{opacity:.5;cursor:default}
      .dmd-act.dmd-primary{font-weight:600;background:var(--dsw-alias-label-primary,currentColor);color:var(--dsw-alias-bg-layer-1,#1b1b1b);border-color:transparent}
      .dmd-pop{width:min(320px,calc(100vw - 24px));max-height:min(56vh,520px);overflow:auto;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:14px;background:var(--dsw-alias-bg-layer-1,#1b1b1b);color:var(--dsw-alias-label-primary,inherit);box-shadow:0 16px 50px rgba(0,0,0,.36);padding:12px;display:grid;gap:10px;font-size:12px}
      .dmd-pop-head{display:flex;align-items:center;gap:8px}
      .dmd-pop-head b{margin-inline-end:auto}
      .dmd-live{font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,#8884);color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-pop-kv{display:flex;gap:8px;justify-content:space-between;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-pop-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
      .dmd-pop-stats>div{padding:8px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:10px;display:grid;gap:2px}
      .dmd-pop-stats b{font-size:15px;font-variant-numeric:tabular-nums}
      .dmd-pop-stats span{font-size:11px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-pop-list{display:grid;gap:4px}
      .dmd-pop-row{display:grid;grid-template-columns:auto 1fr auto auto;gap:8px;align-items:center;padding:6px 8px;border-radius:8px}
      .dmd-pop-row:nth-child(odd){background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-pop-role{font-weight:600}
      .dmd-pop-model{color:var(--dsw-alias-label-secondary,inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .dmd-pop-tok,.dmd-pop-cost{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-pop-foot{display:flex;gap:8px;justify-content:flex-end}
      .dmd-pop-fixed{position:fixed;top:56px;right:12px;z-index:1500}
      @media (max-width:560px){.dmd-2,.dmd-3,.dmd-stats{grid-template-columns:1fr}.dmd-role{grid-template-columns:1fr auto}}
    `;

    function createStore(initial) {
      let value = initial;
      const listeners = new Set();
      return {
        getSnapshot: () => value,
        subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        set(next) { value = next; for (const fn of listeners) fn(); }
      };
    }
    const openStore = createStore(false);
    const sessionStore = createStore("");
    const meterStore = createStore(false);
    const setOpen = (next) => openStore.set(next);
    const useOpen = () => useSyncExternalStore(openStore.subscribe, openStore.getSnapshot, openStore.getSnapshot);
    const useSessionId = () => useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot, sessionStore.getSnapshot);
    const withSessionParams = (route, sid) => sid ? `${route}${route.includes("?") ? "&" : "?"}session=${encodeURIComponent(sid)}` : route;

    function Icon({ size = 17 } = {}) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
        h("circle", { cx: 6, cy: 6, r: 2.1 }),
        h("circle", { cx: 18, cy: 6, r: 2.1 }),
        h("circle", { cx: 12, cy: 18, r: 2.1 }),
        h("path", { d: "M7.5 7.7 10.9 16" }),
        h("path", { d: "M16.5 7.7 13.1 16" })
      );
    }
    function CloseIcon({ size = 14 } = {}) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", "aria-hidden": "true" }, h("path", { d: "M6 6l12 12M18 6L6 18" }));
    }

    function api(route, body, signal) {
      return fetch(API + route, {
        credentials: "same-origin",
        signal,
        cache: "no-store",
        ...(body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      }).then((res) => res.json().catch(() => null).then((data) => {
        if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
        return data;
      }));
    }

    function Trigger(props) {
      const sid = props && typeof props.sessionId === "string"
        ? props.sessionId
        : props && props.session && typeof props.session.id === "string" ? props.session.id : "";
      if (sid && sid !== sessionStore.getSnapshot()) sessionStore.set(sid);
      return h("button", { type: "button", className: "dmd-icon", title: "模型分工", "aria-label": "模型分工", onClick: () => setOpen(true) }, h(Icon));
    }

    function MeterButton(props) {
      const sid = props && typeof props.sessionId === "string"
        ? props.sessionId
        : props && props.session && typeof props.session.id === "string" ? props.session.id : "";
      if (sid && sid !== sessionStore.getSnapshot()) sessionStore.set(sid);
      return h("button", { type: "button", className: "dmd-icon", title: "模型用量", "aria-label": "模型用量", onClick: () => meterStore.set(true) },
        h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", "aria-hidden": "true" },
          h("path", { d: "M4 20V10M10 20V4M16 20v-6" }),
          h("path", { d: "M3 20h18" })
        )
      );
    }

    function MeterPopover() {
      const open = useSyncExternalStore(meterStore.subscribe, meterStore.getSnapshot, meterStore.getSnapshot);
      const sessionId = useSessionId();
      const [live, setLive] = useState(true);
      const [summary, setSummary] = useState(null);
      const [info, setInfo] = useState(null);

      useEffect(() => {
        if (!open || !sessionId) return;
        let alive = true;
        async function load() {
          try {
            const [r, s] = await Promise.all([
              api(withSessionParams("report", sessionId)),
              api(withSessionParams("session-state", sessionId))
            ]);
            if (!alive) return;
            setSummary(r.summary);
            setInfo(s);
          } catch {}
        }
        load();
        if (!live) return () => { alive = false; };
        const timer = setInterval(load, 2500);
        return () => { alive = false; clearInterval(timer); };
      }, [open, sessionId, live]);

      if (!open) return null;
      const tokens = summary ? summary.tokens || 0 : 0;
      const cost = summary ? Number(summary.cost || 0) : 0;
      const savings = summary ? Math.round(Number(summary.savings || 0) * 100) : 0;
      const roles = summary && summary.byRole ? Object.entries(summary.byRole) : [];

      return h("div", { className: "dmd-pop-fixed" },
        h("div", { className: "dmd-pop" },
          h("div", { className: "dmd-pop-head" },
            h("b", null, "模型用量"),
            h("span", { className: "dmd-live" }, live ? "实时" : "已暂停"),
            h("button", { type: "button", className: "dmd-x", "aria-label": "关闭", onClick: () => meterStore.set(false) }, h(CloseIcon))
          ),
          h("div", { className: "dmd-pop-kv" },
            h("span", null, "当前模型"),
            h("b", null, info && info.model ? `${info.provider ? info.provider + " / " : ""}${info.model}` : "未知")
          ),
          h("div", { className: "dmd-pop-stats" },
            h("div", null, h("b", null, String(tokens)), h("span", null, "tokens")),
            h("div", null, h("b", null, `$${cost.toFixed(4)}`), h("span", null, "成本")),
            h("div", null, h("b", null, `${savings}%`), h("span", null, "节省"))
          ),
          h("div", { className: "dmd-pop-list" },
            roles.length
              ? roles.map(([role, row]) =>
                  h("div", { className: "dmd-pop-row", key: role },
                    h("span", { className: "dmd-pop-role" }, role),
                    h("span", { className: "dmd-pop-model" }, row.model || ""),
                    h("span", { className: "dmd-pop-tok" }, String(row.tokens || 0)),
                    h("span", { className: "dmd-pop-cost" }, `$${Number(row.cost || 0).toFixed(4)}`)
                  ))
              : h("div", { className: "dmd-msg" }, sessionId ? "本对话暂无用量" : "未识别会话")
          ),
          h("div", { className: "dmd-pop-foot" },
            h("button", { type: "button", className: "dmd-act", onClick: () => setLive((v) => !v) }, live ? "暂停" : "继续"),
            h("button", { type: "button", className: "dmd-act", onClick: () => meterStore.set(false) }, "关闭")
          )
        )
      );
    }

    function sourceLabel(source) {
      if (source === "cost-meter") return "成本插件目录";
      if (source === "auto") return "本地规则";
      if (source === "manual") return "手动";
      return "未识别";
    }

    function Panel() {
      const open = useOpen();
      const sessionId = useSessionId();
      const [tab, setTab] = useState("mode");
      const [config, setConfig] = useState(null);
      const [models, setModels] = useState([]);
      const [report, setReport] = useState(null);
      const [enabled, setEnabled] = useState(true);
      const [live, setLive] = useState(true);
      const [busy, setBusy] = useState(false);
      const [message, setMessage] = useState("");

      async function loadAll() {
        const [m, c, r, s] = await Promise.all([
          api("models"),
          api("config"),
          api(withSessionParams("report", sessionId)),
          sessionId ? api(withSessionParams("session-state", sessionId)) : Promise.resolve({ enabled: true })
        ]);
        setModels(Array.isArray(m.providers) ? m.providers : []);
        setConfig(c.settings);
        setReport(r.summary);
        setEnabled(s.enabled !== false);
      }

      useEffect(() => {
        if (!open) return;
        let alive = true;
        loadAll().catch((error) => { if (alive) setMessage(`加载失败：${error.message}`); });
        return () => { alive = false; };
      }, [open, sessionId]);

      useEffect(() => {
        if (!open || !live) return;
        const timer = setInterval(() => { api(withSessionParams("report", sessionId)).then((r) => setReport(r.summary)).catch(() => {}); }, 3000);
        return () => clearInterval(timer);
      }, [open, live, sessionId]);

      useEffect(() => {
        if (!open) return;
        const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
      }, [open]);

      async function refreshReport() {
        try {
          const r = await api(withSessionParams("report", sessionId));
          setReport(r.summary);
        } catch (error) {
          setMessage(`报表刷新失败：${error.message}`);
        }
      }

      async function toggleEnabled(next) {
        if (!sessionId) { setMessage("未识别当前会话"); return; }
        setBusy(true);
        try {
          const r = await api("session-toggle", { sessionId, enabled: next });
          setEnabled(r.enabled !== false);
          setMessage(next ? "本对话已启用分工" : "本对话已关闭分工");
        } catch (error) {
          setMessage(`切换失败：${error.message}`);
        } finally {
          setBusy(false);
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
        save({ tiers: config.tiers, roles: config.roles, policy: config.policy, riskFiles: config.riskFiles, pricing: config.pricing });
      }

      function modelsOf(pid) {
        const found = models.find((p) => p.id === pid);
        return found ? found.models : [];
      }
      const patchTier = (key, patch) => setConfig((c) => ({ ...c, tiers: { ...c.tiers, [key]: { ...c.tiers[key], ...patch } } }));
      const patchRole = (index, patch) => setConfig((c) => ({ ...c, roles: c.roles.map((r, i) => (i === index ? { ...r, ...patch } : r)) }));
      const patchPolicy = (patch) => setConfig((c) => ({ ...c, policy: { ...c.policy, ...patch } }));
      const patchNested = (group, patch) => setConfig((c) => ({ ...c, policy: { ...c.policy, [group]: { ...c.policy[group], ...patch } } }));
      const patchPricing = (patch) => setConfig((c) => ({ ...c, pricing: { ...(c.pricing || { mode: "auto", rules: [] }), ...patch } }));

      async function autoPrice(key, provider, model) {
        if (!provider && !model) return;
        try {
          const r = await api(`prices/lookup?provider=${encodeURIComponent(provider || "")}&model=${encodeURIComponent(model || "")}`);
          if (r.source === "cost-meter" || r.source === "auto") {
            patchTier(key, { priceIn: r.priceIn, priceOut: r.priceOut, currency: r.currency || undefined, priceSource: r.source });
            setMessage(r.note ? `价格已识别：${r.note}` : "价格已识别");
          } else {
            patchTier(key, { priceSource: "unknown" });
            setMessage("未识别到价格，请手动填");
          }
        } catch (error) {
          setMessage(`价格识别失败：${error.message}`);
        }
      }

      if (!open) return null;

      const field = (label, control) => h("label", { className: "dmd-field" }, h("span", null, label), control);
      const pricing = config ? (config.pricing || { mode: "auto", rules: [] }) : { mode: "auto", rules: [] };
      const autoMode = pricing.mode !== "manual";
      const modeLabel = config ? (MODES.find((m) => m[0] === config.mode) || MODES[1])[1] : "";

      const top = h("div", { className: "dmd-top" },
        h(Icon, { size: 18 }),
        h("span", { className: "dmd-title" }, "模型分工"),
        modeLabel && h("span", { className: "dmd-badge" }, modeLabel),
        h("label", { className: "dmd-toggle", "data-disabled": busy || !sessionId ? "true" : "false", title: "本对话是否启用分工" },
          h("input", { type: "checkbox", checked: enabled, disabled: busy || !sessionId, onChange: (e) => toggleEnabled(e.currentTarget.checked) }),
          h("span", null, enabled ? "本对话启用" : "本对话关闭")
        ),
        h("button", { type: "button", className: "dmd-x", "aria-label": "关闭", onClick: () => setOpen(false) }, h(CloseIcon, { size: 16 }))
      );

      const tabs = h("div", { className: "dmd-seg" },
        TABS.map(([id, label]) => h("button", { key: id, type: "button", "aria-selected": tab === id, onClick: () => setTab(id) }, label))
      );

      let body;
      if (!config) {
        body = h("div", { className: "dmd-body" }, h("div", { className: "dmd-msg" }, message || "加载中…"));
      } else if (tab === "mode") {
        body = h("div", { className: "dmd-body" },
          h("div", { className: "dmd-msg" }, "切换模式会重置角色档位与升级上限。"),
          MODES.map(([id, label, desc]) => h("button", { key: id, type: "button", className: "dmd-modeBtn", "aria-selected": config.mode === id, onClick: () => save({ mode: id }) },
            h("b", null, label), h("span", null, desc)
          ))
        );
      } else if (tab === "tiers") {
        body = h("div", { className: "dmd-body" },
          h("div", { className: "dmd-srcLine" },
            h("label", { className: "dmd-switch" },
              h("input", { type: "checkbox", checked: autoMode, onChange: (e) => patchPricing({ mode: e.currentTarget.checked ? "auto" : "manual" }) }),
              "自动识别价格"
            ),
            h("span", { className: "dmd-msg" }, autoMode ? "先读 dsh-cost-meter 目录，再退回本地规则。" : "全部手动填写。")
          ),
          ["cheap", "premium"].map((key) => {
            const tier = config.tiers[key];
            return h("div", { className: "dmd-card", key },
              h("div", { className: "dmd-cardHead" }, key === "cheap" ? "便宜档" : "贵档", h("span", null, key)),
              h("div", { className: "dmd-2" },
                field("来源", h("select", { className: "dmd-input", value: tier.provider, onChange: (e) => {
                  const pid = e.currentTarget.value;
                  const first = modelsOf(pid)[0];
                  patchTier(key, { provider: pid, model: first ? first.id : "", priceSource: autoMode ? "auto" : "manual" });
                  if (autoMode && first) autoPrice(key, pid, first.id);
                } },
                  h("option", { value: "" }, "— 选择来源 —"),
                  models.map((p) => h("option", { key: p.id, value: p.id }, p.name))
                )),
                field("模型", h("select", { className: "dmd-input", value: tier.model, onChange: (e) => {
                  const mid = e.currentTarget.value;
                  patchTier(key, { model: mid, priceSource: autoMode ? "auto" : "manual" });
                  if (autoMode) autoPrice(key, tier.provider, mid);
                } },
                  h("option", { value: "" }, "— 选择模型 —"),
                  modelsOf(tier.provider).map((m) => h("option", { key: m.id, value: m.id }, m.name))
                ))
              ),
              h("div", { className: "dmd-2" },
                field("输入价 / 1M", h("input", { className: "dmd-input", type: "number", min: "0", step: "0.01", value: tier.priceIn, onChange: (e) => patchTier(key, { priceIn: Number(e.currentTarget.value) || 0, priceSource: "manual" }) })),
                field("输出价 / 1M", h("input", { className: "dmd-input", type: "number", min: "0", step: "0.01", value: tier.priceOut, onChange: (e) => patchTier(key, { priceOut: Number(e.currentTarget.value) || 0, priceSource: "manual" }) }))
              ),
              h("div", { className: "dmd-srcLine" },
                h("span", { className: `dmd-src ${tier.priceSource === "auto" || tier.priceSource === "cost-meter" ? "dmd-auto" : tier.priceSource === "unknown" ? "dmd-unknown" : ""}` }, sourceLabel(tier.priceSource)),
                h("span", { className: "dmd-msg" }, tier.priceSource === "cost-meter" ? "来自 dsh-cost-meter 目录" : tier.priceSource === "auto" ? "由本地规则回填" : tier.priceSource === "manual" ? "已手动覆盖" : "请手动填写"),
                tier.currency && h("span", { className: "dmd-msg" }, tier.currency),
                autoMode && h("button", { type: "button", className: "dmd-act", onClick: () => autoPrice(key, tier.provider, tier.model) }, "重新识别")
              )
            );
          })
        );
      } else if (tab === "roles") {
        body = h("div", { className: "dmd-body" },
          h("div", { className: "dmd-msg" }, "贵模型做规划/审查，便宜模型做执行。"),
          config.roles.map((role, index) => h("div", { className: "dmd-role", key: role.id },
            h("div", { className: "dmd-field" },
              h("span", null, role.label || role.id),
              h("select", { className: "dmd-input", value: role.tier, onChange: (e) => patchRole(index, { tier: e.currentTarget.value }) },
                h("option", { value: "cheap" }, "cheap · 便宜"),
                h("option", { value: "premium" }, "premium · 贵")
              )
            ),
            h("label", { className: "dmd-switch" },
              h("input", { type: "checkbox", checked: role.enabled, onChange: (e) => patchRole(index, { enabled: e.currentTarget.checked }) }),
              "启用"
            ),
            field("maxTokens", h("input", { className: "dmd-input", type: "number", min: "256", step: "1000", value: role.maxTokens, onChange: (e) => patchRole(index, { maxTokens: Number(e.currentTarget.value) || 20000 }) }))
          ))
        );
      } else if (tab === "policy") {
        const review = config.policy.review;
        const escalation = config.policy.escalation;
        const budget = config.policy.budget;
        body = h("div", { className: "dmd-body" },
          h("div", { className: "dmd-2" },
            h("label", { className: "dmd-switch" }, h("input", { type: "checkbox", checked: config.policy.preferSingleAgent, onChange: (e) => patchPolicy({ preferSingleAgent: e.currentTarget.checked }) }), "单干优先"),
            h("label", { className: "dmd-switch" }, h("input", { type: "checkbox", checked: config.policy.summaryOnlyHandoff, onChange: (e) => patchPolicy({ summaryOnlyHandoff: e.currentTarget.checked }) }), "只传摘要"),
            h("label", { className: "dmd-switch" }, h("input", { type: "checkbox", checked: review.deterministic, onChange: (e) => patchNested("review", { deterministic: e.currentTarget.checked }) }), "确定性验证"),
            h("label", { className: "dmd-switch" }, h("input", { type: "checkbox", checked: review.cheap, onChange: (e) => patchNested("review", { cheap: e.currentTarget.checked }) }), "便宜模型先审")
          ),
          h("div", { className: "dmd-3" },
            field("升级上限（次）", h("input", { className: "dmd-input", type: "number", min: "0", value: escalation.maxPerTask, onChange: (e) => patchNested("escalation", { maxPerTask: Number(e.currentTarget.value) || 0 }) })),
            field("大改动阈值（行）", h("input", { className: "dmd-input", type: "number", min: "1", value: review.largeDiffLines, onChange: (e) => patchNested("review", { largeDiffLines: Number(e.currentTarget.value) || 300 }) })),
            field("单任务预算（token）", h("input", { className: "dmd-input", type: "number", min: "0", value: budget.taskTokens, onChange: (e) => patchNested("budget", { taskTokens: Number(e.currentTarget.value) || 60000 }) }))
          ),
          h("div", { className: "dmd-2" },
            field("单任务预算（金额）", h("input", { className: "dmd-input", type: "number", min: "0", step: "0.01", value: budget.taskMoney, onChange: (e) => patchNested("budget", { taskMoney: Number(e.currentTarget.value) || 0 }) })),
            h("div", { className: "dmd-field" }, h("span", null, "说明"), h("div", { className: "dmd-msg" }, "超预算只提示，不中断。"))
          )
        );
      } else {
        const s = report || {};
        const sym = pricing.currency === "CNY" ? "¥" : "$";
        const roles = s.byRole ? Object.entries(s.byRole) : [];
        body = h("div", { className: "dmd-body" },
          h("div", { className: "dmd-kv" },
            h("span", null, sessionId ? "统计范围：本对话" : "统计范围：全部对话"),
            h("span", null, live ? "每 3 秒自动刷新" : "自动刷新已暂停")
          ),
          h("div", { className: "dmd-stats" },
            h("div", { className: "dmd-stat" }, h("b", null, `${sym}${Number(s.cost ?? 0).toFixed(4)}`), h("span", null, "本次成本")),
            h("div", { className: "dmd-stat" }, h("b", null, `${sym}${Number(s.baseline ?? 0).toFixed(4)}`), h("span", null, "全用贵模型")),
            h("div", { className: "dmd-stat" }, h("b", null, `${Math.round(Number(s.savings ?? 0) * 100)}%`), h("span", null, "节省"))
          ),
          h("div", { className: "dmd-kv" },
            h("span", null, "调用 ", h("b", null, String(s.calls ?? 0))),
            h("span", null, "token ", h("b", null, String(s.tokens ?? 0))),
            h("span", null, "来源 ", h("b", null, s.source || "ledger"))
          ),
          roles.length ? h("div", { className: "dmd-pop-list dmd-body" },
            roles.map(([role, row]) => h("div", { className: "dmd-pop-row", key: role },
              h("span", { className: "dmd-pop-role" }, role),
              h("span", { className: "dmd-pop-model" }, row.model || ""),
              h("span", { className: "dmd-pop-tok" }, String(row.tokens || 0)),
              h("span", { className: "dmd-pop-cost" }, `${sym}${Number(row.cost || 0).toFixed(4)}`)
            ))
          ) : null,
          s.priced ? null : h("div", { className: "dmd-msg" }, "未填写价格，金额按 0 计。请到「档位」填单价。"),
          h("div", { className: "dmd-foot" },
            h("button", { className: "dmd-act", type: "button", onClick: () => setLive((v) => !v) }, live ? "暂停自动刷新" : "开启自动刷新"),
            h("button", { className: "dmd-act", type: "button", onClick: refreshReport }, "刷新报表")
          )
        );
      }

      return h("div", { className: "dmd-mask", onClick: (e) => { if (e.target === e.currentTarget) setOpen(false); } },
        h("div", { className: "dmd-dialog" },
          top,
          tabs,
          body,
          h("div", { className: "dmd-foot" },
            h("span", { className: "dmd-msg" }, message),
            h("button", { className: "dmd-act dmd-primary", type: "button", disabled: busy, onClick: saveEdits }, busy ? "保存中…" : "保存")
          )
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
      register("conversation.input.left", { id: ID, order: 40 }, Trigger);
      register("shell.overlay", { id: ID, order: 60 }, Panel);
      register("conversation.session.header.utilities", { id: ID + "-meter", order: 20 }, MeterButton);
      register("shell.overlay", { id: ID + "-meterpop", order: 25 }, MeterPopover);
    }

    return { name: ID, inject: ["slots", "locale"], apply };
  }
});
