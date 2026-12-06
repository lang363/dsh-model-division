window.__ModuleLoader__.load({
  id: "dsh-model-division",
  factory(require) {
    "use strict";
    const { createElement: h, useState, useEffect, useSyncExternalStore } = require("react");
    const ID = "dsh-model-division";
    const API = `./api/${ID}/`;
    const MODES = [
      ["frugal", "省钱", "几乎全用便宜模型"],
      ["balanced", "平衡", "贵规划 + 便宜执行（推荐）"],
      ["quality", "质量优先", "贵模型全程把关"]
    ];
    const TIERS = ["cheap", "premium"];

    const css = `
      .dmd-icon{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer}
      .dmd-icon:hover{background:var(--dsw-alias-bg-layer-2,#8882);color:var(--dsw-alias-label-primary,inherit)}
      .dmd-mask{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.34);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
      .dmd-dialog{width:min(560px,calc(100vw - 32px));max-height:min(84vh,780px);overflow:auto;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:16px;background:var(--dsw-alias-bg-layer-1,#1b1b1b);color:var(--dsw-alias-label-primary,inherit);box-shadow:0 18px 60px rgba(0,0,0,.36);padding:16px;display:grid;gap:12px;font-size:13px}
      .dmd-top{display:flex;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--dsw-alias-border-l2,#8884)}
      .dmd-title{font-weight:650;font-size:15px}
      .dmd-x{margin-inline-start:auto;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary,inherit);cursor:pointer}
      .dmd-x:hover{background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-toggle{display:inline-flex;align-items:center;gap:6px;font-size:12px;padding:4px 10px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:999px;cursor:pointer;user-select:none}
      .dmd-toggle input{width:15px;height:15px;margin:0;accent-color:currentColor}
      .dmd-toggle[data-disabled=true]{opacity:.5}
      .dmd-seg{display:flex;gap:2px;padding:3px;border-radius:10px;background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-seg button{flex:1;border:0;background:transparent;color:inherit;font:inherit;padding:6px 8px;border-radius:7px;cursor:pointer}
      .dmd-seg button[aria-selected=true]{background:var(--dsw-alias-bg-layer-1,#1b1b1b);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.22)}
      .dmd-body{display:grid;gap:10px}
      .dmd-sec{display:grid;gap:8px;padding:10px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:12px}
      .dmd-sec>h4{margin:0;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-row{display:grid;grid-template-columns:56px 1fr 1fr;gap:8px;align-items:center}
      .dmd-row.dmd-row2{grid-template-columns:56px 1fr}
      .dmd-row .dmd-name{font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-input{width:100%;box-sizing:border-box;font:inherit;color:inherit;background:var(--dsw-alias-bg-layer-2,#8882);border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:9px;padding:5px 8px;min-height:30px}
      .dmd-num{max-width:76px}
      .dmd-mode{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
      .dmd-mode button{display:grid;gap:2px;text-align:start;padding:8px 10px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:10px;background:transparent;color:inherit;font:inherit;cursor:pointer}
      .dmd-mode b{font-size:12px}
      .dmd-mode span{font-size:10px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-mode button[aria-selected=true]{border-color:var(--dsw-alias-label-secondary,currentColor);box-shadow:inset 0 0 0 1px currentColor}
      .dmd-adv summary{cursor:pointer;font-size:12px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-adv .dmd-body{padding-top:8px}
      .dmd-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
      .dmd-stat{padding:10px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:10px;background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-stat b{display:block;font-size:17px;font-variant-numeric:tabular-nums}
      .dmd-stat span{font-size:11px;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-list{display:grid;gap:4px}
      .dmd-line{display:grid;grid-template-columns:auto 1fr auto auto;gap:8px;align-items:center;padding:6px 8px;border-radius:8px;font-size:12px}
      .dmd-line:nth-child(odd){background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-line .dmd-model{color:var(--dsw-alias-label-secondary,inherit);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .dmd-line .dmd-num-col{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-foot{display:flex;align-items:center;gap:8px}
      .dmd-msg{margin-inline-end:auto;font-size:12px;color:var(--dsw-alias-label-secondary,inherit);overflow-wrap:anywhere}
      .dmd-act{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2,#8884);background:var(--dsw-alias-bg-layer-2,#8882);border-radius:9px;padding:6px 12px;min-height:30px;cursor:pointer}
      .dmd-act:disabled{opacity:.5}
      .dmd-act.dmd-primary{font-weight:600;background:var(--dsw-alias-label-primary,currentColor);color:var(--dsw-alias-bg-layer-1,#1b1b1b);border-color:transparent}
      .dmd-pop-fixed{position:fixed;top:56px;right:12px;z-index:1500}
      .dmd-pop{width:min(300px,calc(100vw - 24px));max-height:min(56vh,520px);overflow:auto;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:14px;background:var(--dsw-alias-bg-layer-1,#1b1b1b);color:var(--dsw-alias-label-primary,inherit);box-shadow:0 16px 50px rgba(0,0,0,.36);padding:12px;display:grid;gap:10px;font-size:12px}
      .dmd-pop-head{display:flex;align-items:center;gap:8px}
      .dmd-pop-head b{margin-inline-end:auto}
      .dmd-live{font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,#8884);color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-kv{display:flex;gap:10px;justify-content:space-between;color:var(--dsw-alias-label-secondary,inherit)}
      .dmd-turn{display:inline-flex;align-items:center;gap:4px;margin-top:4px;padding:2px 8px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary,inherit);font-size:11px;cursor:pointer}
      .dmd-turn:hover{background:var(--dsw-alias-bg-layer-2,#8882)}
      .dmd-turn-pop{position:fixed;z-index:1500;width:min(280px,calc(100vw - 24px));border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:12px;background:var(--dsw-alias-bg-layer-1,#1b1b1b);color:var(--dsw-alias-label-primary,inherit);box-shadow:0 10px 36px rgba(0,0,0,.32);padding:10px;display:grid;gap:6px;font-size:12px}
    `;

    function store(initial) {
      let v = initial;
      const s = new Set();
      return {
        getSnapshot: () => v,
        subscribe: (fn) => { s.add(fn); return () => s.delete(fn); },
        set: (n) => { v = n; for (const fn of s) fn(); }
      };
    }
    const openStore = store(false);
    const sessionStore = store("");
    const meterStore = store(false);
    const setOpen = (n) => openStore.set(n);
    const useOpen = () => useSyncExternalStore(openStore.subscribe, openStore.getSnapshot, openStore.getSnapshot);
    const useSessionId = () => useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot, sessionStore.getSnapshot);
    const withS = (route, sid) => sid ? `${route}${route.includes("?") ? "&" : "?"}session=${encodeURIComponent(sid)}` : route;

    function Icon({ size = 18 } = {}) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
        h("circle", { cx: 7, cy: 7, r: 2 }), h("circle", { cx: 18, cy: 7, r: 2 }), h("circle", { cx: 12, cy: 18, r: 2 }),
        h("path", { d: "M7.5 7.7 10.9 16" }), h("path", { d: "M16.5 7.7 13.1 16" })
      );
    }
    function CloseIcon({ size = 14 } = {}) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" }, h("path", { d: "M6 6l12 12M18 6L6 18" }));
    }
    function MeterIcon({ size = 16 } = {}) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" },
        h("path", { d: "M4 20V10M10 20V4M16 20v-6" }), h("path", { d: "M3 20h18" })
      );
    }

    function api(route, body, signal) {
      return fetch(API + route, {
        credentials: "same-origin", signal, cache: "no-store",
        ...(body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      }).then((res) => res.json().catch(() => null).then((data) => {
        if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
        return data;
      }));
    }

    function captureSession(props) {
      const sid = props && typeof props.sessionId === "string"
        ? props.sessionId
        : props && props.session && typeof props.session.id === "string" ? props.session.id : "";
      if (sid && sid !== sessionStore.getSnapshot()) sessionStore.set(sid);
    }

    function Trigger(props) {
      captureSession(props);
      const sid = useSessionId();
      const sub = useIsSubagent(sid);
      if (sub) return null;
      return h("button", { type: "button", className: "dmd-icon", title: "模型分工", "aria-label": "模型分工", onClick: () => setOpen(true) }, h(Icon));
    }
    function MeterButton(props) {
      captureSession(props);
      const sid = useSessionId();
      const sub = useIsSubagent(sid);
      if (sub) return null;
      return h("button", { type: "button", className: "dmd-icon", title: "模型用量", "aria-label": "模型用量", onClick: () => meterStore.set(true) }, h(MeterIcon));
    }

    function useIsSubagent(sessionId) {
      const [sub, setSub] = useState(false);
      useEffect(() => {
        if (!sessionId) return;
        let alive = true;
        api(withS("session-state", sessionId))
          .then((s) => { if (alive) setSub(s.isSubagent === true); })
          .catch(() => {});
        return () => { alive = false; };
      }, [sessionId]);
      return sub;
    }

    function useUsage(sessionId, active) {
      const [data, setData] = useState(null);
      useEffect(() => {
        if (!active || !sessionId) return;
        let alive = true;
        const load = () => Promise.all([
          api(withS("report", sessionId)),
          api(withS("session-state", sessionId))
        ]).then(([r, s]) => { if (alive) setData({ summary: r.summary, info: s }); }).catch(() => {});
        load();
        const t = setInterval(load, 2500);
        return () => { alive = false; clearInterval(t); };
      }, [active, sessionId]);
      return data;
    }

    function UsageView({ sessionId, summary, info, live, onToggleLive, sym }) {
      const mainRows = summary && summary.byRole ? Object.entries(summary.byRole) : [];
      const subRows = summary && summary.bySubagent ? Object.entries(summary.bySubagent) : [];
      const renderRow = (role, row, prefix) => h("div", { className: "dmd-line", key: prefix + role },
        h("span", null, role),
        h("span", { className: "dmd-model" }, row.model || ""),
        h("span", { className: "dmd-num-col" }, String(row.tokens || 0)),
        h("span", { className: "dmd-num-col" }, `${sym}${Number(row.cost || 0).toFixed(4)}`)
      );
      return h("div", { className: "dmd-body" },
        h("div", { className: "dmd-kv" },
          h("span", null, sessionId ? "本对话" : "全部对话"),
          h("span", null, info && info.model ? `${info.provider ? info.provider + " / " : ""}${info.model}` : "模型未知"),
          h("span", null, live ? "实时" : "已暂停")
        ),
        h("div", { className: "dmd-stats" },
          h("div", { className: "dmd-stat" }, h("b", null, `${sym}${Number((summary && summary.cost) || 0).toFixed(4)}`), h("span", null, "成本")),
          h("div", { className: "dmd-stat" }, h("b", null, String((summary && summary.tokens) || 0)), h("span", null, "tokens")),
          h("div", { className: "dmd-stat" }, h("b", null, `${Math.round(Number((summary && summary.savings) || 0) * 100)}%`), h("span", null, "节省"))
        ),
        mainRows.length
          ? h("div", { className: "dmd-list", key: "main" },
              [h("div", { className: "dmd-msg", key: "main-h" }, "主对话")].concat(
                mainRows.map(([role, row]) => renderRow(role, row, "main:"))
              ))
          : null,
        subRows.length
          ? h("div", { className: "dmd-list", key: "sub" },
              [h("div", { className: "dmd-msg", key: "sub-h" }, `子智能体 (${summary.subagentCount || subRows.length})`)].concat(
                subRows.map(([role, row]) => renderRow(role, row, "sub:"))
              ))
          : null,
        (!mainRows.length && !subRows.length) ? h("div", { className: "dmd-msg" }, sessionId ? "暂无用量" : "未识别会话") : null,
        h("div", { className: "dmd-foot" },
          h("button", { type: "button", className: "dmd-act", onClick: onToggleLive }, live ? "暂停" : "继续")
        )
      );
    }

    function MeterPopover() {
      const open = useSyncExternalStore(meterStore.subscribe, meterStore.getSnapshot, meterStore.getSnapshot);
      const sessionId = useSessionId();
      const data = useUsage(sessionId, open);
      if (!open) return null;
      return h("div", { className: "dmd-pop-fixed" },
        h("div", { className: "dmd-pop" },
          h("div", { className: "dmd-pop-head" },
            h("b", null, "模型用量"),
            h("button", { type: "button", className: "dmd-x", "aria-label": "关闭", onClick: () => meterStore.set(false) }, h(CloseIcon))
          ),
          h(UsageView, { sessionId, summary: data && data.summary, info: data && data.info, live: true, onToggleLive: () => {}, sym: "$" })
        )
      );
    }

    function TurnMeter(props) {
      const sessionId = useSessionId();
      const [data, setData] = useState(null);
      const [open, setOpen] = useState(false);
      const [pos, setPos] = useState({ top: 0, right: 0 });

      useEffect(() => {
        if (!sessionId) return;
        let alive = true;
        api(withS("turn-cost", sessionId))
          .then((r) => { if (alive) setData(r); })
          .catch(() => {});
        return () => { alive = false; };
      }, [sessionId]);

      if (!data || !Array.isArray(data.turns) || data.turns.length === 0) return null;
      const hinted = props && props.message && (props.message.turn !== undefined ? props.message.turn : props.message.seq);
      let row = null;
      if (hinted !== undefined && hinted !== null) row = data.turns.find((t) => t.turn === hinted) || null;
      if (!row) row = data.turns[data.turns.length - 1];
      const sym = data.currency === "CNY" ? "¥" : "$";
      const save = Math.round((row.savings || 0) * 100);

      return h("span", null,
        h("button", { type: "button", className: "dmd-turn", title: "本轮模型用量与省钱", onClick: (e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setPos({ top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right) });
          setOpen((v) => !v);
        } }, `省 ${save}%`),
        open && h("div", { className: "dmd-turn-pop", style: { top: `${pos.top}px`, right: `${pos.right}px` } },
          h("div", { style: { display: "flex", justifyContent: "space-between" } },
            h("b", null, `第 ${row.turn} 轮`),
            h("span", { style: { color: "var(--dsw-alias-label-secondary,inherit)" } }, data.model || "")
          ),
          row.subagents && row.subagents.length
            ? h("div", { className: "dmd-kv" },
                h("span", null, "子智能体"),
                h("span", null, row.subagents.map((s) => `${s.model || s.provider} ${s.tokens}t`).join(" / "))
              )
            : null,
          h("div", { className: "dmd-kv" }, h("span", null, "输入"), h("span", null, String(row.input || 0))),
          h("div", { className: "dmd-kv" }, h("span", null, "输出"), h("span", null, String(row.output || 0))),
          h("div", { className: "dmd-kv" }, h("span", null, "成本"), h("span", null, `${sym}${Number(row.cost || 0).toFixed(4)}`)),
          h("div", { className: "dmd-kv" }, h("span", null, "全用贵模型"), h("span", null, `${sym}${Number(row.baseline || 0).toFixed(4)}`)),
          h("div", { className: "dmd-kv" }, h("span", null, "节省"), h("b", null, `${sym}${Number((row.baseline || 0) - (row.cost || 0)).toFixed(4)}`))
        )
      );
    }

    function Panel() {
      const open = useOpen();
      const sessionId = useSessionId();
      const [tab, setTab] = useState("config");
      const [config, setConfig] = useState(null);
      const [models, setModels] = useState([]);
      const [enabled, setEnabled] = useState(true);
      const [live, setLive] = useState(true);
      const [busy, setBusy] = useState(false);
      const [message, setMessage] = useState("");
      const usage = useUsage(sessionId, open && tab === "usage");
      const sub = useIsSubagent(sessionId);

      async function loadAll() {
        const [m, c, s] = await Promise.all([
          api("models"),
          api("config"),
          sessionId ? api(withS("session-state", sessionId)) : Promise.resolve({ enabled: true })
        ]);
        setModels(Array.isArray(m.providers) ? m.providers : []);
        setConfig(c.settings);
        setEnabled(s.enabled !== false);
      }

      useEffect(() => {
        if (!open) return;
        loadAll().catch((e) => setMessage(`加载失败：${e.message}`));
      }, [open, sessionId]);

      useEffect(() => {
        if (!open) return;
        const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
      }, [open]);

      async function save(patch) {
        setBusy(true); setMessage("");
        try {
          const r = await api("config", { settings: patch });
          setConfig(r.settings); setMessage("已保存");
        } catch (e) { setMessage(`保存失败：${e.message}`); }
        finally { setBusy(false); }
      }
      async function toggle(next) {
        if (!sessionId) { setMessage("未识别当前会话"); return; }
        setBusy(true);
        try { const r = await api("session-toggle", { sessionId, enabled: next }); setEnabled(r.enabled !== false); }
        catch (e) { setMessage(`切换失败：${e.message}`); }
        finally { setBusy(false); }
      }

      if (!open) return null;
      if (sub) return null;
      if (!config) return h("div", { className: "dmd-mask" }, h("div", { className: "dmd-dialog" }, h("div", { className: "dmd-msg" }, message || "加载中…")));

      const modelsOf = (pid) => (models.find((p) => p.id === pid) || {}).models || [];
      const pricing = config.pricing || { mode: "auto", rules: [] };
      const autoMode = pricing.mode !== "manual";
      const sym = pricing.currency === "CNY" ? "¥" : "$";
      const patchTier = (key, p) => setConfig((c) => ({ ...c, tiers: { ...c.tiers, [key]: { ...c.tiers[key], ...p } } }));
      const patchRole = (i, p) => setConfig((c) => ({ ...c, roles: c.roles.map((r, x) => x === i ? { ...r, ...p } : r) }));
      const patchPolicy = (g, p) => setConfig((c) => ({ ...c, policy: g ? { ...c.policy, [g]: { ...c.policy[g], ...p } } : { ...c.policy, ...p } }));
      async function autoPrice(key, provider, model) {
        if (!autoMode) return;
        try {
          const r = await api(`prices/lookup?provider=${encodeURIComponent(provider || "")}&model=${encodeURIComponent(model || "")}`);
          if (r.source === "cost-meter" || r.source === "auto") patchTier(key, { priceIn: r.priceIn, priceOut: r.priceOut, currency: r.currency, priceSource: r.source });
        } catch {}
      }

      const top = h("div", { className: "dmd-top" },
        h(Icon, { size: 18 }),
        h("span", { className: "dmd-title" }, "模型分工"),
        h("label", { className: "dmd-toggle", "data-disabled": busy || !sessionId ? "true" : "false", title: "本对话是否启用分工" },
          h("input", { type: "checkbox", checked: enabled, disabled: busy || !sessionId, onChange: (e) => toggle(e.currentTarget.checked) }),
          h("span", null, enabled ? "本对话启用" : "本对话关闭")
        ),
        h("button", { type: "button", className: "dmd-x", "aria-label": "关闭", onClick: () => setOpen(false) }, h(CloseIcon, { size: 16 }))
      );

      const tabs = h("div", { className: "dmd-seg" },
        [["config", "配置"], ["usage", "用量"]].map(([id, label]) =>
          h("button", { key: id, type: "button", "aria-selected": tab === id, onClick: () => setTab(id) }, label))
      );

      let body;
      if (tab === "usage") {
        body = h(UsageView, { sessionId, summary: usage && usage.summary, info: usage && usage.info, live, onToggleLive: () => setLive((v) => !v), sym });
      } else {
        body = h("div", { className: "dmd-body" },
          h("div", { className: "dmd-sec" },
            h("h4", null, "模式"),
            h("div", { className: "dmd-mode" },
              MODES.map(([id, label, desc]) => h("button", { key: id, type: "button", "aria-selected": config.mode === id, onClick: () => save({ mode: id }) },
                h("b", null, label), h("span", null, desc)
              ))
            )
          ),
          h("div", { className: "dmd-sec" },
            h("h4", null, "档位与模型"),
            TIERS.map((key) => {
              const t = config.tiers[key];
              return h("div", { className: "dmd-row", key },
                h("span", { className: "dmd-name" }, key === "cheap" ? "便宜" : "贵"),
                h("select", { className: "dmd-input", value: t.provider, onChange: (e) => {
                  const pid = e.currentTarget.value;
                  const first = modelsOf(pid)[0];
                  patchTier(key, { provider: pid, model: first ? first.id : "", priceSource: autoMode ? "auto" : "manual" });
                  if (first) autoPrice(key, pid, first.id);
                } },
                  h("option", { value: "" }, "— 来源 —"),
                  models.map((p) => h("option", { key: p.id, value: p.id }, p.name))
                ),
                h("select", { className: "dmd-input", value: t.model, onChange: (e) => {
                  const mid = e.currentTarget.value;
                  patchTier(key, { model: mid, priceSource: autoMode ? "auto" : "manual" });
                  autoPrice(key, t.provider, mid);
                } },
                  h("option", { value: "" }, "— 模型 —"),
                  modelsOf(t.provider).map((m) => h("option", { key: m.id, value: m.id }, m.name))
                )
              );
            })
          ),
          h("div", { className: "dmd-sec" },
            h("h4", null, "角色"),
            config.roles.map((r, i) => h("div", { className: "dmd-row dmd-row2", key: r.id },
              h("span", { className: "dmd-name" }, r.label || r.id),
              h("select", { className: "dmd-input", value: r.tier, onChange: (e) => patchRole(i, { tier: e.currentTarget.value }) },
                h("option", { value: "cheap" }, "便宜"),
                h("option", { value: "premium" }, "贵")
              )
            ))
          ),
          h("details", { className: "dmd-adv dmd-sec" },
            h("summary", null, "高级"),
            h("div", { className: "dmd-body" },
              h("label", { className: "dmd-toggle" },
                h("input", { type: "checkbox", checked: config.policy.preferSingleAgent, onChange: (e) => patchPolicy(null, { preferSingleAgent: e.currentTarget.checked }) }),
                "单干优先"
              ),
              h("label", { className: "dmd-toggle" },
                h("input", { type: "checkbox", checked: config.policy.summaryOnlyHandoff, onChange: (e) => patchPolicy(null, { summaryOnlyHandoff: e.currentTarget.checked }) }),
                "只传摘要"
              ),
              h("div", { className: "dmd-row dmd-row2" },
                h("span", { className: "dmd-name" }, "升级上限"),
                h("input", { className: "dmd-input dmd-num", type: "number", min: "0", value: config.policy.escalation.maxPerTask, onChange: (e) => patchPolicy("escalation", { maxPerTask: Number(e.currentTarget.value) || 0 }) })
              )
            )
          )
        );
      }

      return h("div", { className: "dmd-mask", onClick: (e) => { if (e.target === e.currentTarget) setOpen(false); } },
        h("div", { className: "dmd-dialog" },
          top, tabs, body,
          tab === "config" && h("div", { className: "dmd-foot" },
            h("span", { className: "dmd-msg" }, message),
            h("button", { className: "dmd-act dmd-primary", type: "button", disabled: busy, onClick: () => save({ tiers: config.tiers, roles: config.roles, policy: config.policy }) }, busy ? "保存中…" : "保存")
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
      const register = (slot, id, comp) => ctx.slots.inject(slot, () => ctx.slots.register({ name: slot, ...id }, comp));
      register("conversation.input.left", { id: ID, order: 40 }, Trigger);
      register("shell.overlay", { id: ID, order: 60 }, Panel);
      register("conversation.session.header.utilities", { id: ID + "-meter", order: 20 }, MeterButton);
      register("conversation.chat.assistant-actions", { id: ID + "-turn", order: 40 }, TurnMeter);
      register("shell.overlay", { id: ID + "-meterpop", order: 25 }, MeterPopover);
    }

    return { name: ID, inject: ["slots", "locale"], apply };
  }
});
