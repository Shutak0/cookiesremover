// Cookie Consent Auto-Handler - Storage Utilities
// Вспомогательные функции для работы с chrome.storage

const StorageUtils = {
  // Получение настроек
  async getSettings() {
    try {
      const data = await chrome.storage.sync.get([
        'enabled',
        'mode',
        'whitelist',
        'showNotifications'
      ]);
      
      return {
        enabled: data.enabled !== false,
        mode: data.mode || 'reject',
        whitelist: data.whitelist || [],
        showNotifications: data.showNotifications !== false
      };
    } catch (error) {
      console.error('[Storage] Ошибка получения настроек:', error);
      return {
        enabled: true,
        mode: 'reject',
        whitelist: [],
        showNotifications: true
      };
    }
  },

  // Получение статистики
  async getStats() {
    try {
      const data = await chrome.storage.sync.get('stats');
      return data.stats || {
        totalBannersHandled: 0,
        clicksSaved: 0,
        sitesVisited: 0,
        lastUpdated: null
      };
    } catch (error) {
      console.error('[Storage] Ошибка получения статистики:', error);
      return {
        totalBannersHandled: 0,
        clicksSaved: 0,
        sitesVisited: 0,
        lastUpdated: null
      };
    }
  },

  // Сохранение настроек
  async saveSettings(settings) {
    try {
      await chrome.storage.sync.set(settings);
      console.log('[Storage] Настройки сохранены:', settings);
      return true;
    } catch (error) {
      console.error('[Storage] Ошибка сохранения настроек:', error);
      return false;
    }
  },

  // Обновление статистики
  async updateStats(updates) {
    try {
      const current = await this.getStats();
      const updated = {
        ...current,
        ...updates,
        lastUpdated: Date.now()
      };
      
      await chrome.storage.sync.set({ stats: updated });
      console.log('[Storage] Статистика обновлена:', updated);
      return true;
    } catch (error) {
      console.error('[Storage] Ошибка обновления статистики:', error);
      return false;
    }
  },

  // Добавление домена в whitelist
  async addToWhitelist(domain) {
    try {
      const settings = await this.getSettings();
      if (!settings.whitelist.includes(domain)) {
        settings.whitelist.push(domain);
        await chrome.storage.sync.set({ whitelist: settings.whitelist });
        console.log('[Storage] Домен добавлен в whitelist:', domain);
        return true;
      }
      return false;
    } catch (error) {
      console.error('[Storage] Ошибка добавления в whitelist:', error);
      return false;
    }
  },

  // Удаление домена из whitelist
  async removeFromWhitelist(domain) {
    try {
      const settings = await this.getSettings();
      settings.whitelist = settings.whitelist.filter(d => d !== domain);
      await chrome.storage.sync.set({ whitelist: settings.whitelist });
      console.log('[Storage] Домен удален из whitelist:', domain);
      return true;
    } catch (error) {
      console.error('[Storage] Ошибка удаления из whitelist:', error);
      return false;
    }
  },

  // Сброс статистики
  async resetStats() {
    try {
      await chrome.storage.sync.set({
        stats: {
          totalBannersHandled: 0,
          clicksSaved: 0,
          sitesVisited: 0,
          lastUpdated: Date.now()
        }
      });
      console.log('[Storage] Статистика сброшена');
      return true;
    } catch (error) {
      console.error('[Storage] Ошибка сброса статистики:', error);
      return false;
    }
  }
};

// Экспорт для использования в других модулях
if (typeof module !== 'undefined' && module.exports) {
  module.exports = StorageUtils;
}