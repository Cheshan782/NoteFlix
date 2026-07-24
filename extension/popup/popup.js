const listEl = document.getElementById("list");
const searchEl = document.getElementById("search");
let view = { mode: "list", videoId: null };
let noteSaveTimer;

function relTime(ts) {
  if (!ts) return "";
  const d = Date.now() - ts;
  const m = Math.floor(d / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function openVideoAt(videoId, sec) {
  chrome.tabs.create({ url: nfWatchUrl(videoId, sec) });
}

function renderEmpty(msg) {
  listEl.innerHTML = `<div class="pop-empty">${msg}</div>`;
}

async function renderList(query) {
  view = { mode: "list", videoId: null };
  const results = query ? await nfSearchNotes(query) : (await nfListVideos()).map((meta) => ({ meta, matches: [] }));

  if (!results.length) {
    renderEmpty(query ? "No matches." : "No notes yet. Open a YouTube video and start typing in NoteFlix.");
    return;
  }

  listEl.innerHTML = results
    .map(({ meta }) => {
      const count = meta.noteCount || 0;
      return `
        <article class="pop-card" data-id="${meta.videoId}">
          <img src="${meta.thumbnail || ""}" alt="" loading="lazy" />
          <div>
            <p class="pop-card-title">${escapeHtml(meta.title || "Untitled")}</p>
            <p class="pop-card-meta">${count} note${count === 1 ? "" : "s"} · ${relTime(meta.updatedAt)}</p>
          </div>
        </article>
      `;
    })
    .join("");

  listEl.querySelectorAll(".pop-card").forEach((card) => {
    card.addEventListener("click", () => showDetail(card.dataset.id));
  });
}

async function showDetail(videoId) {
  view = { mode: "detail", videoId };
  const video = await nfGetVideo(videoId);
  if (!video) {
    renderEmpty("Video not found.");
    return;
  }

  const lines = (video.lines || [])
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.text.trim() && line.timestampSec != null);
  listEl.innerHTML = `
    <button type="button" class="pop-back">← All videos</button>
    <div class="pop-detail">
      <div class="pop-detail-head">
        <img src="${video.thumbnail || ""}" alt="" />
        <div>
          <p class="pop-card-title">${escapeHtml(video.title || "Untitled")}</p>
          <p class="pop-card-meta">${escapeHtml(video.channel || "")}</p>
          <a class="pop-watch-link" href="${nfWatchUrl(video.videoId, 0)}" data-sec="0">Watch on YouTube ↗</a>
        </div>
      </div>
      <div class="pop-save-status" aria-live="polite"></div>
      ${lines.length ? lines.map(({ line, index }) => noteRow(video.videoId, line, index)).join("") : '<p class="pop-card-meta">No timestamped notes yet.</p>'}
    </div>
    <button type="button" class="pop-link pop-copy-md">Copy markdown</button>
    <button type="button" class="pop-link pop-delete" style="margin-left:12px;color:#f87171">Delete</button>
  `;

  listEl.querySelector(".pop-back").addEventListener("click", () => renderList(searchEl.value.trim()));
  listEl.querySelectorAll(".pop-video-link, .pop-watch-link").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      openVideoAt(videoId, Number(btn.dataset.sec));
    });
  });
  listEl.querySelectorAll(".pop-note-editor").forEach((field) => {
    field.addEventListener("input", () => {
      const line = video.lines[Number(field.dataset.index)];
      if (!line) return;
      line.text = field.value;
      video.updatedAt = Date.now();
      queueNoteSave(video);
    });
  });
  listEl.querySelector(".pop-copy-md")?.addEventListener("click", () => {
    navigator.clipboard.writeText(nfExportMarkdown(video));
  });
  listEl.querySelector(".pop-delete")?.addEventListener("click", async () => {
    if (confirm("Delete all notes for this video?")) {
      await nfDeleteVideo(videoId);
      renderList(searchEl.value.trim());
    }
  });
}

function noteRow(videoId, line, index) {
  return `
    <div class="pop-note">
      <a class="pop-video-link" href="${nfWatchUrl(videoId, line.timestampSec)}" data-sec="${line.timestampSec}" title="Open this moment in YouTube">${nfFormatTimestamp(line.timestampSec)}</a>
      <textarea class="pop-note-editor" data-index="${index}" aria-label="Edit note at ${nfFormatTimestamp(line.timestampSec)}">${escapeHtml(line.text)}</textarea>
    </div>
  `;
}

function queueNoteSave(video) {
  clearTimeout(noteSaveTimer);
  const status = listEl.querySelector(".pop-save-status");
  if (status) status.textContent = "Saving…";
  noteSaveTimer = setTimeout(async () => {
    try {
      await nfSaveVideo(video);
      if (status) status.textContent = "Saved";
    } catch {
      if (status) status.textContent = "Could not save changes";
    }
  }, 350);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

let searchTimer;
searchEl.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => renderList(searchEl.value.trim()), 200);
});

document.getElementById("export-all").addEventListener("click", async () => {
  const index = await nfGetIndex();
  const payload = { exportedAt: new Date().toISOString(), videos: [] };
  for (const id of Object.keys(index)) {
    const v = await nfGetVideo(id);
    if (v) payload.videos.push(v);
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `noteflix-export-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

renderList("");
