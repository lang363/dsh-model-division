window.__ModuleLoader__.load({
  id: "dsh-model-division",
  factory(require) {
    "use strict";
    const { createElement: h, useState, useEffect } = require("react");
    const ID = "dsh-model-division";
    const API = `./api/${ID}/`;

    const css = `
      .dmd-trigger{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:8px;background:var(--dsw-alias-bg-layer-1,transparent);padding:4px 10px;min-height:30px;cursor:pointer}
      .dmd-panel{display:grid;gap:8px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:10px;background:var(--dsw-alias-bg-layer-1,transparent);font-size:13px}
      .dmd-head,.dmd-foot,.dmd-actions{display:flex;align-items:center;gap:8px}
      .dmd-head>b{margin-inline-end:auto}
      .dmd-rows{display:grid;gap:6px}
      .dmd-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .dmd-label{min-width:64px;font-weight:600}
      .dmd-row select{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2,#8884);border-radius:8px;background:var(--dsw-alias-bg-layer-1,transparent);padding:4px 8px;min-height:30px;max-width:220px}
      .dmd-msg{color:var(--dsw-alias-label-secondary,inherit);margin-inline-end:auto}
      .dmd-foot button,.dmd-head button{cursor:pointer}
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

    function Panel() {
      const [open, setOpen] = useState(false);
      const [models, setModels] = useState([]);
      const [settings, setSettings] = useState(null);
      const [busy, setBusy] = useState(false);
      const [message, setMessage] = useState("");

      useEffect(() => {
        let alive = true;
        (async () => {
          try {
            const [m, s] = await Promise.all([api("models"), api("roles")]);
            if (!alive) return;
            setModels(Array.isArray(m.providers) ? m.providers : []);
            setSettings(s.settings);
          } catch (error) {
            if (alive) setMessage(`加载失败：${error.message}`);
          }
        })();
        return () => { alive = false; };
      }, []);

      if (!open) {
        return h("button", {
          type: "button",
          className: "dmd-trigger",
          title: "模型分工",
          onClick: () => setOpen(true)
        }, `模型分工${settings ? ` · ${settings.roles.length}` : ""}`);
      }
      if (!settings) {
        return h("div", { className: "dmd-panel" }, message || "加载中…");
      }

      const modelsOf = (pid) => {
        const found = models.find((p) => p.id === pid);
        return found ? found.models : [];
      };
      const patchRole = (index, patch) => setSettings((s) => ({
        ...s,
        roles: s.roles.map((r, i) => (i === index ? { ...r, ...patch } : r))
      }));
      const save = async () => {
        setBusy(true);
        setMessage("");
        try {
          const r = await api("roles", { settings });
          setSettings(r.settings);
          setMessage("已保存");
        } catch (error) {
          setMessage(`保存失败：${error.message}`);
        } finally {
          setBusy(false);
        }
      };

      const rows = settings.roles.map((role, index) =>
        h("div", { className: "dmd-row", key: role.id },
          h("span", { className: "dmd-label" }, role.label || role.id),
          h("select", {
            value: role.provider,
            onChange: (e) => {
              const pid = e.currentTarget.value;
              const first = modelsOf(pid)[0];
              patchRole(index, { provider: pid, model: first ? first.id : "" });
            }
          },
            h("option", { value: "" }, "— 选择模型来源 —"),
            models.map((p) => h("option", { key: p.id, value: p.id }, p.name))
          ),
          h("select", {
            value: role.model,
            onChange: (e) => patchRole(index, { model: e.currentTarget.value })
          },
            h("option", { value: "" }, "—"),
            modelsOf(role.provider).map((m) => h("option", { key: m.id, value: m.id }, m.name))
          )
        )
      );

      return h("div", { className: "dmd-panel" },
        h("div", { className: "dmd-head" },
          h("b", null, "模型分工"),
          h("span", { className: "dmd-msg" }, models.length ? "" : "未发现可用模型，请先到「设置 → 模型」添加"),
          h("button", { type: "button", onClick: () => setOpen(false) }, "收起")
        ),
        h("div", { className: "dmd-rows" }, rows),
        h("div", { className: "dmd-foot" },
          h("span", { className: "dmd-msg" }, message),
          h("button", { type: "button", disabled: busy, onClick: save }, busy ? "保存中…" : "保存")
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
