(() => {
  "use strict";

  const apostilas = Array.isArray(window.APOSTILAS) ? window.APOSTILAS : [];
  const desktop = document.getElementById("desktop");
  const empty = document.getElementById("empty");
  const taskbarApps = document.getElementById("taskbar-apps");
  const search = document.getElementById("search");
  const clock = document.getElementById("clock");

  const windows = new Map(); // id -> { win, task }
  let zTop = 10;
  let cascade = 0;

  // Cria elementos com segurança (textContent, nunca innerHTML)
  function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    for (const child of children) if (child) node.append(child);
    return node;
  }

  function formatDate(iso) {
    if (!iso) return "";
    const [y, m, d] = iso.split("-");
    return y && m && d ? `${d}/${m}/${y}` : iso;
  }

  // Só permite caminhos relativos ou http(s) nos links
  function safeUrl(url) {
    if (!url) return "";
    return /^(https?:\/\/|[\w./-])/i.test(url) && !/^javascript:/i.test(url) ? url : "";
  }

  // Converte links do Google Docs/Slides/Sheets/Drive no endereço de pré-visualização.
  // Só aceita esses domínios; qualquer outro link não vira iframe.
  function googleEmbed(link) {
    if (!link) return "";
    const doc = link.match(/^https:\/\/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([\w-]+)/);
    if (doc) return `https://docs.google.com/${doc[1]}/d/${doc[2]}/preview`;
    const file = link.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/);
    if (file) return `https://drive.google.com/file/d/${file[1]}/preview`;
    return "";
  }

  /* ---------- Ícones ---------- */
  const icons = apostilas.map((a) => {
    const btn = h(
      "button",
      { class: "icon", type: "button", title: a.titulo, "data-id": a.id, onclick: () => openWindow(a) },
      h("span", { class: "glyph", text: a.icone || "📄", "aria-hidden": "true" }),
      h("span", { class: "label", text: a.titulo })
    );
    btn._haystack = [a.titulo, a.categoria, a.descricao, ...(a.tags || [])]
      .join(" ")
      .toLowerCase();
    desktop.insertBefore(btn, empty);
    return btn;
  });

  function applyFilter() {
    const q = search.value.trim().toLowerCase();
    let visible = 0;
    for (const btn of icons) {
      const match = !q || btn._haystack.includes(q);
      btn.classList.toggle("hidden", !match);
      if (match) visible++;
    }
    empty.hidden = visible > 0;
  }
  search.addEventListener("input", applyFilter);
  applyFilter();

  /* ---------- Janelas ---------- */
  function focusWindow(id) {
    for (const [key, entry] of windows) {
      const active = key === id;
      entry.win.classList.toggle("active", active);
      entry.task.classList.toggle("active", active && !entry.win.classList.contains("minimized"));
    }
    const entry = windows.get(id);
    if (entry) entry.win.style.zIndex = ++zTop;
  }

  function closeWindow(id) {
    const entry = windows.get(id);
    if (!entry) return;
    entry.win.remove();
    entry.task.remove();
    windows.delete(id);
  }

  function toggleMinimize(id, force) {
    const entry = windows.get(id);
    if (!entry) return;
    const minimize = force ?? !entry.win.classList.contains("minimized");
    entry.win.classList.toggle("minimized", minimize);
    if (minimize) entry.task.classList.remove("active");
    else focusWindow(id);
  }

  function makeDraggable(win, handle) {
    let startX, startY, originX, originY;
    handle.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      handle.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      originX = win.offsetLeft;
      originY = win.offsetTop;
      const move = (ev) => {
        const maxX = window.innerWidth - 80;
        const maxY = window.innerHeight - 48 - 40;
        win.style.left = Math.min(Math.max(originX + ev.clientX - startX, -win.offsetWidth + 80), maxX) + "px";
        win.style.top = Math.min(Math.max(originY + ev.clientY - startY, 0), maxY) + "px";
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
    });
  }

  function openWindow(a) {
    const existing = windows.get(a.id);
    if (existing) {
      toggleMinimize(a.id, false);
      return;
    }

    const url = safeUrl(a.arquivo);
    const original = safeUrl(a.original);
    const link = safeUrl(a.link);
    const embed = googleEmbed(a.link);
    const isPdf = /\.pdf($|\?)/i.test(url);

    const tags = (a.tags || []).length
      ? h("div", { class: "tags" }, ...a.tags.map((t) => h("span", { class: "tag", text: t })))
      : null;

    const buttons = [];
    if (url) {
      buttons.push(h("a", { class: "btn", href: url, target: "_blank", rel: "noopener", text: "Abrir arquivo" }));
      if (!original) buttons.push(h("a", { class: "btn ghost", href: url, download: "", text: "Baixar" }));
    }
    if (original) {
      const ext = (original.match(/\.(\w+)$/) || [, "original"])[1].toUpperCase();
      buttons.push(h("a", { class: "btn ghost", href: original, download: "", text: `Baixar original (${ext})` }));
    }
    if (link) {
      buttons.push(h("a", { class: "btn", href: link, target: "_blank", rel: "noopener", text: "Abrir no Google Docs" }));
    }
    const actions = buttons.length
      ? h("div", { class: "actions" }, ...buttons)
      : h("p", { class: "meta", text: "Nenhum arquivo vinculado a esta apostila." });

    const previewSrc = embed || (isPdf ? url : "");
    const preview = previewSrc
      ? h("iframe", { class: "preview", src: previewSrc, title: `Pré-visualização: ${a.titulo}` })
      : null;

    const metaParts = [a.categoria, a.atualizado ? `atualizado em ${formatDate(a.atualizado)}` : ""].filter(Boolean);

    const closeBtn = h("button", { class: "close", type: "button", "aria-label": "Fechar", text: "✕", onclick: () => closeWindow(a.id) });
    const minBtn = h("button", { type: "button", "aria-label": "Minimizar", text: "–", onclick: () => toggleMinimize(a.id, true) });
    const titlebar = h("div", { class: "titlebar" }, h("span", { class: "title", text: a.titulo }), minBtn, closeBtn);

    const body = h(
      "div",
      { class: "win-body" },
      h(
        "div",
        { class: "win-head" },
        h("span", { class: "glyph", text: a.icone || "📄", "aria-hidden": "true" }),
        h("div", {}, h("h2", { text: a.titulo }), h("p", { class: "meta", text: metaParts.join(" · ") }))
      ),
      a.descricao ? h("p", { class: "desc", text: a.descricao }) : null,
      tags,
      actions,
      preview
    );

    const win = h("section", { class: "win", role: "dialog", "aria-label": a.titulo }, titlebar, body);
    const offset = (cascade++ % 6) * 28;
    // abre à direita da última coluna de ícones, para não cobrir as outras apostilas
    const edge = icons.reduce((m, b) => Math.max(m, b.offsetLeft + b.offsetWidth), 0);
    win.style.left = edge + 20 + offset + "px";
    win.style.top = 36 + offset + "px";
    win.addEventListener("pointerdown", () => focusWindow(a.id));

    const task = h("button", { class: "task", type: "button", text: a.titulo, onclick: () => {
      const entry = windows.get(a.id);
      const hidden = entry.win.classList.contains("minimized");
      const isActive = entry.win.classList.contains("active");
      if (hidden || !isActive) toggleMinimize(a.id, false);
      else toggleMinimize(a.id, true);
    } });

    desktop.append(win);
    taskbarApps.append(task);
    windows.set(a.id, { win, task });
    makeDraggable(win, titlebar);
    focusWindow(a.id);
  }

  // Esc fecha a janela ativa
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    for (const [id, entry] of windows) {
      if (entry.win.classList.contains("active")) {
        closeWindow(id);
        break;
      }
    }
  });

  /* ---------- Relógio ---------- */
  function tick() {
    const now = new Date();
    clock.textContent = now.toLocaleString("pt-BR", {
      weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
    });
    clock.dateTime = now.toISOString();
  }
  tick();
  setInterval(tick, 30000);
})();
