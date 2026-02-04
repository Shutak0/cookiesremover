// background/service-worker.js

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    await chrome.storage.sync.set({
      enabled: true,
      mode: 'reject',
      stats: {
        totalBannersHandled: 0,
        clicksSaved: 0,
        sitesVisited: 0
      },
      whitelist: []
    });
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'BANNER_HANDLED') {
    updateStats(message.data);
    sendResponse({ success: true });
  }

  if (message.type === 'GET_SETTINGS') {
    chrome.storage.sync.get(['enabled', 'mode', 'whitelist'], (data) => {
      sendResponse(data);
    });
    return true;
  }
});

async function updateStats(data) {
  const stored = await chrome.storage.sync.get('stats');
  const stats = stored.stats || {
    totalBannersHandled: 0,
    clicksSaved: 0,
    sitesVisited: 0
  };

  const updated = {
    totalBannersHandled: stats.totalBannersHandled + 1,
    clicksSaved: stats.clicksSaved + (data.clicksSaved || 0),
    sitesVisited: stats.sitesVisited + 1
  };

  await chrome.storage.sync.set({ stats: updated });
}
