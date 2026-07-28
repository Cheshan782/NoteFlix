const NF_INDEX_KEY = "noteflix_index";

function nfVideoKey(videoId) {
  return `noteflix_video_${videoId}`;
}

function nfStorageError() {
  const error = chrome.runtime.lastError;
  return error ? new Error(error.message) : null;
}

function nfStorageGet(key) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(key, (data) => {
      const error = nfStorageError();
      if (error) {
        reject(error);
        return;
      }
      resolve(data);
    });
  });
}

function nfStorageSet(value) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(value, () => {
      const error = nfStorageError();
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function nfStorageRemove(key) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.remove(key, () => {
      const error = nfStorageError();
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

function nfGetIndex() {
  return nfStorageGet(NF_INDEX_KEY).then((data) => data[NF_INDEX_KEY] || {});
}

function nfGetVideo(videoId) {
  const key = nfVideoKey(videoId);
  return nfStorageGet(key).then((data) => data[key] || null);
}

function nfSaveVideo(record) {
  const key = nfVideoKey(record.videoId);
  return nfStorageSet({ [key]: record }).then(() => nfUpdateIndex(record));
}

function nfUpdateIndex(record) {
  const noteCount = (record.lines || []).filter((l) => l.text.trim()).length;
  return nfGetIndex().then((index) => {
    // A video belongs in the library only after the user has written a note.
    // This also cleans up the empty records created by earlier versions.
    if (!noteCount) {
      delete index[record.videoId];
    } else {
      index[record.videoId] = {
        videoId: record.videoId,
        title: record.title,
        channel: record.channel,
        thumbnail: record.thumbnail,
        updatedAt: record.updatedAt || Date.now(),
        noteCount,
      };
    }
    return nfStorageSet({ [NF_INDEX_KEY]: index });
  });
}

function nfDeleteVideo(videoId) {
  return nfStorageRemove(nfVideoKey(videoId)).then(() => {
    return nfGetIndex().then((index) => {
      delete index[videoId];
      return nfStorageSet({ [NF_INDEX_KEY]: index });
    });
  });
}

function nfListVideos() {
  return nfGetIndex().then((index) =>
    Object.values(index)
      .filter((video) => (video.noteCount || 0) > 0)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  );
}

function nfSearchNotes(query) {
  const q = query.trim().toLowerCase();
  if (!q) return nfListVideos().then((v) => v.map((meta) => ({ meta, matches: [] })));

  return nfGetIndex().then(async (index) => {
    const results = [];
    const ids = Object.keys(index).filter((id) => (index[id].noteCount || 0) > 0);
    for (const id of ids) {
      const video = await nfGetVideo(id);
      if (!video) continue;
      const matches = (video.lines || []).filter(
        (l) => l.text.toLowerCase().includes(q) || nfFormatTimestamp(l.timestampSec).includes(q)
      );
      if (
        matches.length ||
        (video.title || "").toLowerCase().includes(q) ||
        (video.channel || "").toLowerCase().includes(q)
      ) {
        results.push({ meta: index[id], video, matches });
      }
    }
    results.sort((a, b) => (b.meta.updatedAt || 0) - (a.meta.updatedAt || 0));
    return results;
  });
}

function nfExportMarkdown(record) {
  const lines = record.lines || [];
  let out = `# ${record.title || "Untitled"}\n`;
  out += `> ${record.channel || ""} · [Watch](${nfWatchUrl(record.videoId, 0)})\n\n`;
    for (const line of lines) {
    if (!line.text.trim()) continue;
    if (line.timestampSec == null || !Number.isFinite(line.timestampSec)) continue;
    const t = nfFormatTimestamp(line.timestampSec);
    out += `- **${t}** — ${line.text.trim()}\n`;
  }
  return out;
}

function nfUuid() {
  return crypto.randomUUID?.() || `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
