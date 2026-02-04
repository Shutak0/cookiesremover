// popup/popup.js

document.addEventListener('DOMContentLoaded', async () => {
  const data = await chrome.storage.sync.get(['stats', 'enabled', 'mode', 'whitelist']);

  document.getElementById('totalBanners').textContent = data.stats?.totalBannersHandled || 0;
  document.getElementById('clicksSaved').textContent = data.stats?.clicksSaved || 0;

  document.getElementById('enabledToggle').checked = data.enabled !== false;
  document.getElementById('modeSelect').value = data.mode || 'reject';

  renderWhitelist(data.whitelist || []);
});

document.getElementById('enabledToggle').addEventListener('change', async (e) => {
  await chrome.storage.sync.set({ enabled: e.target.checked });
});

document.getElementById('modeSelect').addEventListener('change', async (e) => {
  await chrome.storage.sync.set({ mode: e.target.value });
});

document.getElementById('addWhitelist').addEventListener('click', async () => {
  const input = document.getElementById('whitelistInput');
  const domain = input.value.trim().toLowerCase();

  if (!domain) return;

  const data = await chrome.storage.sync.get('whitelist');
  const whitelist = data.whitelist || [];

  if (!whitelist.includes(domain)) {
    whitelist.push(domain);
    await chrome.storage.sync.set({ whitelist });
    renderWhitelist(whitelist);
  }

  input.value = '';
});

function renderWhitelist(whitelist) {
  const list = document.getElementById('whitelistList');
  list.innerHTML = '';

  whitelist.forEach(domain => {
    const li = document.createElement('li');
    li.textContent = domain;

    const removeBtn = document.createElement('button');
    removeBtn.textContent = '×';
    removeBtn.onclick = () => removeDomain(domain);

    li.appendChild(removeBtn);
    list.appendChild(li);
  });
}

async function removeDomain(domain) {
  const data = await chrome.storage.sync.get('whitelist');
  const whitelist = (data.whitelist || []).filter(d => d !== domain);
  await chrome.storage.sync.set({ whitelist });
  renderWhitelist(whitelist);
}

document.getElementById('resetStats').addEventListener('click', async () => {
  if (confirm('Вы уверены, что хотите сбросить статистику?')) {
    await chrome.storage.sync.set({
      stats: {
        totalBannersHandled: 0,
        clicksSaved: 0,
        sitesVisited: 0
      }
    });

    document.getElementById('totalBanners').textContent = '0';
    document.getElementById('clicksSaved').textContent = '0';
  }
});
