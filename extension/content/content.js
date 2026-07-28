(function () {
  if (window.__noteflixMounted) return;

  const PANEL_ID = "noteflix-panel-root";
  let state = {
    videoId: null,
    record: null,
    collapsed: false,
    saveTimer: null,
    activeLineIndex: 0,
  };

  let panel;
  let liveClockTimer;
  let playerResizeObserver = null;
  let wired = false;

  function getVideoEl() {
    return (
      document.querySelector("video.html5-main-video") ||
      document.querySelector("#movie_player video") ||
      document.querySelector("video")
    );
  }

  function getPlayerEl() {
    return (
      document.querySelector("#player") ||
      document.querySelector("#player-container-inner") ||
      document.querySelector("ytd-watch-flexy #player")
    );
  }

  function getSecondaryEl() {
    return (
      document.querySelector("ytd-watch-flexy #secondary-inner") ||
      document.querySelector("ytd-watch-flexy #secondary") ||
      document.querySelector("#secondary")
    );
  }

  function getCurrentTime() {
    const v = getVideoEl();
    return v && Number.isFinite(v.currentTime) ? v.currentTime : 0;
  }

  function seekTo(sec) {
    const v = getVideoEl();
    if (v) {
      v.currentTime = Math.max(0, sec);
      v.play().catch(() => {});
    }
  }

  function scrapeMeta() {
    const titleEl =
      document.querySelector("h1.ytd-watch-metadata yt-formatted-string") ||
      document.querySelector("#title h1") ||
      document.querySelector("h1 yt-formatted-string");
    const channelEl =
      document.querySelector("#channel-name a") ||
      document.querySelector("ytd-channel-name a");
    const title = titleEl?.textContent?.trim() || document.title.replace(" - YouTube", "");
    const channel = channelEl?.textContent?.trim() || "";
    const vid = new URL(location.href).searchParams.get("v");
    const thumbnail = vid ? `https://i.ytimg.com/vi/${vid}/mqdefault.jpg` : "";
    return { title, channel, thumbnail };
  }

  function emptyRecord(videoId, meta = scrapeMeta()) {
    return {
      videoId,
      title: meta.title,
      channel: meta.channel,
      thumbnail: meta.thumbnail,
      lines: [{ id: nfUuid(), text: "", timestampSec: null }],
      updatedAt: Date.now(),
    };
  }

  function scheduleSave() {
    clearTimeout(state.saveTimer);
    const record = state.record;
    const videoId = state.videoId;
    state.saveTimer = setTimeout(() => {
      // YouTube navigation is asynchronous. Never let a delayed save from a
      // previous video overwrite the metadata for the video now on screen.
      if (!record || state.record !== record || state.videoId !== videoId) return;
      const meta = scrapeMeta();
      record.title = meta.title;
      record.channel = meta.channel;
      record.thumbnail = meta.thumbnail;
      record.updatedAt = Date.now();
      nfSaveVideo(record).catch((error) => {
        showStorageFailure(error, "saved");
      });
    }, 350);
  }

  function applyTextChange(index, newText, { forceStamp = false } = {}) {
    const lines = state.record.lines;
    let line = lines[index];
    if (!line) return;

    const wasEmpty = line.text.length === 0;
    const nowEmpty = newText.length === 0;

    if (nowEmpty) {
      line.text = newText;
      line.timestampSec = null;
    } else if (wasEmpty) {
      line.text = newText;
      line.timestampSec = getCurrentTime();
    } else {
      line.text = newText;
    }

    if (forceStamp) {
      line.timestampSec = getCurrentTime();
    }

    updateRowTimestamp(index);
    scheduleSave();
  }

  function tsLabel(line) {
    const hasTs = line.timestampSec != null && Number.isFinite(line.timestampSec);
    return {
      hasTs,
      label: hasTs ? nfFormatTimestamp(line.timestampSec) : "—",
      sec: hasTs ? line.timestampSec : null,
    };
  }

  function updateRowTimestamp(index) {
    const row = panel.querySelector(`.nf-row[data-index="${index}"]`);
    if (!row) return;
    const line = state.record.lines[index];
    const btn = row.querySelector(".nf-ts");
    const { hasTs, label, sec } = tsLabel(line);
    btn.textContent = label;
    btn.dataset.empty = hasTs ? "0" : "1";
    btn.dataset.sec = sec != null ? String(sec) : "";
    btn.title = hasTs ? `Jump to ${label}` : "Not stamped yet";
    btn.classList.toggle("nf-ts-empty", !hasTs);
  }

  function autoResizeField(field) {
    field.style.height = "0";
    field.style.height = `${Math.max(22, field.scrollHeight)}px`;
  }

  function insertLineAfter(index) {
    const lines = state.record.lines;
    const newLine = { id: nfUuid(), text: "", timestampSec: null };
    lines.splice(index + 1, 0, newLine);
    scheduleSave();

    const container = panel.querySelector(".nf-lines");
    const currentRow = container?.querySelector(`.nf-row[data-index="${index}"]`);

    // In the usual case (adding at the end), keep existing textareas mounted.
    // Rebuilding them here briefly hides their content in some YouTube layouts.
    if (container && currentRow && index === lines.length - 2) {
      const newRow = buildRow(index + 1, newLine);
      currentRow.after(newRow);
      const field = newRow.querySelector(".nf-line-field");
      autoResizeField(field);
      field.focus();
      return;
    }

    // Inserting between existing rows still needs their displayed indices refreshed.
    renderLines(index + 1);
  }

  function removeLine(index) {
    if (state.record.lines.length <= 1) {
      state.record.lines[0] = { id: nfUuid(), text: "", timestampSec: null };
      renderLines(0);
      return;
    }
    state.record.lines.splice(index, 1);
    const focus = Math.max(0, index - 1);
    renderLines(focus);
  }

  function buildRow(index, line) {
    const row = document.createElement("div");
    row.className = "nf-row";
    row.dataset.index = String(index);
    row.dataset.lineId = line.id;

    const { hasTs, label, sec } = tsLabel(line);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = hasTs ? "nf-ts" : "nf-ts nf-ts-empty";
    btn.textContent = label;
    btn.dataset.empty = hasTs ? "0" : "1";
    btn.dataset.sec = sec != null ? String(sec) : "";
    btn.title = hasTs ? `Jump to ${label}` : "Not stamped yet";
    btn.addEventListener("click", () => {
      if (btn.dataset.empty === "1") return;
      seekTo(Number(btn.dataset.sec));
    });

    const field = document.createElement("textarea");
    field.className = "nf-line-field";
    field.rows = 1;
    field.spellcheck = true;
    field.value = line.text;
    field.placeholder = index === 0 ? "Start typing — each line gets its own timestamp…" : "";

    field.addEventListener("input", () => {
      state.activeLineIndex = index;
      applyTextChange(index, field.value);
      autoResizeField(field);
      syncNotesAreaLayout();
    });

    field.addEventListener("focus", () => {
      state.activeLineIndex = index;
    });

    field.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        applyTextChange(index, field.value);
        insertLineAfter(index);
        return;
      }
      if (e.key === "Backspace" && field.selectionStart === 0 && field.selectionEnd === 0) {
        if (field.value.length === 0 && index > 0) {
          e.preventDefault();
          removeLine(index);
        }
      }
    });

    row.appendChild(btn);
    row.appendChild(field);
    return row;
  }

  function renderLines(focusIndex = null) {
    const container = panel.querySelector(".nf-lines");
    if (!container || !state.record) return;

    container.innerHTML = "";
    state.record.lines.forEach((line, i) => {
      container.appendChild(buildRow(i, line));
    });
    container.querySelectorAll(".nf-line-field").forEach(autoResizeField);

    syncNotesAreaLayout();

    const idx = focusIndex != null ? focusIndex : state.activeLineIndex;
    const row = container.querySelector(`.nf-row[data-index="${idx}"]`);
    const field = row?.querySelector(".nf-line-field");
    if (field) {
      field.focus();
      const len = field.value.length;
      field.setSelectionRange(len, len);
    }
  }

  function syncPanelHeight() {
    const player = getPlayerEl();
    const shell = panel?.querySelector(".nf-shell");
    if (!player || !shell || state.collapsed || panel.dataset.floating === "true") return;
    const h = player.getBoundingClientRect().height;
    if (h > 120) {
      shell.style.minHeight = `${Math.round(h)}px`;
      shell.style.height = "auto";
    }
  }

  function syncNotesAreaLayout() {
    syncPanelHeight();
    const scroll = panel?.querySelector(".nf-lines-scroll");
    if (scroll) {
      scroll.style.maxHeight = "none";
      scroll.style.overflowY = "visible";
    }
  }

  function attachToSidebar() {
    const secondary = getSecondaryEl();
    if (!panel) return false;
    if (!secondary) {
      if (panel.parentElement !== document.body) document.body.appendChild(panel);
      panel.dataset.floating = "true";
      return false;
    }
    if (panel.parentElement !== secondary) {
      secondary.insertBefore(panel, secondary.firstChild);
    }
    delete panel.dataset.floating;
    syncPanelHeight();
    return true;
  }

  function watchPlayerSize() {
    const player = getPlayerEl();
    if (!player || playerResizeObserver) return;
    playerResizeObserver = new ResizeObserver(() => syncPanelHeight());
    playerResizeObserver.observe(player);
  }

  function buildPanel() {
    const root = document.createElement("div");
    root.id = PANEL_ID;
    root.innerHTML = `
      <div class="nf-shell" data-collapsed="false">
        <header class="nf-header">
          <button type="button" class="nf-brand" aria-label="Toggle NoteFlix">
            <span class="nf-logo">N</span>
            <span class="nf-title">NoteFlix</span>
          </button>
          <div class="nf-header-meta">
            <span class="nf-live-time" title="Current playback">▶ 0:00</span>
          </div>
          <div class="nf-header-actions">
            <button type="button" class="nf-btn nf-btn-ghost nf-stamp" title="Stamp current line">⏱ Stamp</button>
            <button type="button" class="nf-btn nf-btn-ghost nf-export" title="Copy markdown">Export</button>
            <button type="button" class="nf-btn nf-btn-icon nf-popout" title="Open library in a new tab">↗</button>
            <button type="button" class="nf-btn nf-btn-icon nf-toggle" title="Collapse">−</button>
          </div>
        </header>
        <div class="nf-body">
          <p class="nf-video-label"></p>
          <div class="nf-lines-scroll">
            <div class="nf-lines"></div>
          </div>
          <p class="nf-hint"><kbd>Enter</kbd> new line · type to stamp · <kbd>Shift+Enter</kbd> wrap · <kbd>Stamp</kbd> override</p>
        </div>
      </div>
    `;
    return root;
  }

  function setCollapsed(collapsed) {
    state.collapsed = collapsed;
    const shell = panel.querySelector(".nf-shell");
    shell.dataset.collapsed = collapsed ? "true" : "false";
    panel.querySelector(".nf-toggle").textContent = collapsed ? "+" : "−";
    if (collapsed) {
      shell.style.minHeight = "";
      shell.style.height = "";
    } else {
      syncPanelHeight();
    }
  }

  function wirePanel() {
    const shell = panel.querySelector(".nf-shell");
    const label = panel.querySelector(".nf-video-label");
    const live = panel.querySelector(".nf-live-time");

    panel.querySelector(".nf-brand").addEventListener("click", () => setCollapsed(!state.collapsed));
    panel.querySelector(".nf-toggle").addEventListener("click", () => setCollapsed(!state.collapsed));
    panel.querySelector(".nf-popout").addEventListener("click", async () => {
      try {
        const response = await chrome.runtime.sendMessage({ type: "noteflix:open-library-tab" });
        if (!response?.ok) toast("Could not open the NoteFlix tab");
      } catch {
        toast("Could not open the NoteFlix tab");
      }
    });

    panel.querySelector(".nf-stamp").addEventListener("click", () => {
      const idx = state.activeLineIndex;
      const field = panel.querySelector(`.nf-row[data-index="${idx}"] .nf-line-field`);
      if (field) {
        applyTextChange(idx, field.value, { forceStamp: true });
        flashStamp(idx);
      }
    });

    panel.querySelector(".nf-export").addEventListener("click", async () => {
      const md = nfExportMarkdown(state.record);
      try {
        await navigator.clipboard.writeText(md);
        toast("Markdown copied");
      } catch {
        toast("Copy failed — check permissions");
      }
    });

    liveClockTimer = setInterval(() => {
      live.textContent = `▶ ${nfFormatTimestamp(getCurrentTime())}`;
    }, 500);

    return { label };
  }

  function flashStamp(lineIndex) {
    const btn = panel.querySelector(`.nf-row[data-index="${lineIndex}"] .nf-ts`);
    if (btn) {
      btn.classList.add("nf-ts-flash");
      setTimeout(() => btn.classList.remove("nf-ts-flash"), 600);
    }
  }

  function toast(msg) {
    let t = panel.querySelector(".nf-toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "nf-toast";
      panel.querySelector(".nf-shell").appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("nf-toast-show");
    setTimeout(() => t.classList.remove("nf-toast-show"), 2000);
  }

  function showStorageFailure(error, action) {
    if (error?.message?.includes("Extension context invalidated")) {
      toast("NoteFlix was updated — refresh this YouTube page");
      return;
    }
    toast(`Notes could not be ${action}`);
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function waitForCurrentMetadata(videoId, previousTitle) {
    let meta = scrapeMeta();
    // On single-page YouTube navigation, the URL changes before the heading.
    // Prefer a title that differs from the previous watch page, while retaining
    // a short fallback for the rare case two videos have the same title.
    for (let attempt = 0; attempt < 12; attempt += 1) {
      if (getVideoIdFromUrl() !== videoId) return null;
      meta = scrapeMeta();
      if (meta.title && (meta.title !== previousTitle || attempt >= 3)) return meta;
      await wait(150);
    }
    return meta;
  }

  async function loadVideo(videoId, navigationId) {
    const previousTitle = state.record?.title || "";
    state.videoId = videoId;
    let record = await nfGetVideo(videoId);
    if (navigationId !== navigationEpoch || getVideoIdFromUrl() !== videoId) return;

    const meta = await waitForCurrentMetadata(videoId, previousTitle);
    if (!meta || navigationId !== navigationEpoch || getVideoIdFromUrl() !== videoId) return;

    if (!record || !record.lines?.length) {
      record = emptyRecord(videoId, meta);
    } else {
      record.title = meta.title;
      record.channel = meta.channel;
      record.thumbnail = meta.thumbnail;
      await nfSaveVideo(record);
    }
    if (navigationId !== navigationEpoch || getVideoIdFromUrl() !== videoId) return;

    state.record = record;
    state.activeLineIndex = 0;

    if (!wired) {
      wirePanel();
      wired = true;
    }

    const label = panel.querySelector(".nf-video-label");
    label.textContent = record.title;
    renderLines(0);
    attachToSidebar();
    watchPlayerSize();
    syncNotesAreaLayout();
  }

  function mount() {
    if (!document.getElementById(PANEL_ID)) {
      panel = buildPanel();
      wired = false;
    } else {
      panel = document.getElementById(PANEL_ID);
    }
    attachToSidebar();
    window.__noteflixMounted = true;
  }

  function getVideoIdFromUrl() {
    return new URL(location.href).searchParams.get("v");
  }

  let lastId = null;
  let navigationEpoch = 0;

  async function onNavigate() {
    const id = getVideoIdFromUrl();
    if (!id) return;
    if (id === lastId && state.videoId === id) {
      attachToSidebar();
      syncPanelHeight();
      return;
    }
    lastId = id;
    const navigationId = ++navigationEpoch;
    clearTimeout(state.saveTimer);
    mount();
    try {
      await loadVideo(id, navigationId);
    } catch (error) {
      showStorageFailure(error, "loaded");
    }
  }

  const mo = new MutationObserver(() => {
    onNavigate();
    attachToSidebar();
  });
  mo.observe(document.documentElement, { subtree: true, childList: true });

  window.addEventListener("yt-navigate-finish", onNavigate);
  window.addEventListener("popstate", onNavigate);
  window.addEventListener("resize", syncPanelHeight);

  onNavigate();
})();
