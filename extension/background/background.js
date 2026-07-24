chrome.runtime.onInstalled.addListener(() => {
  console.log("[NoteFlix] installed");
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "noteflix:open-library-tab") return;

  chrome.tabs.create({ url: chrome.runtime.getURL("popup/popup.html") }, (tab) => {
    const error = chrome.runtime.lastError;
    sendResponse(error ? { ok: false, error: error.message } : { ok: true, tabId: tab.id });
  });
  return true;
});
