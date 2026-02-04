// content/content.js

let settings = {};
let siteRulesCache = null;
const processedBanners = new WeakSet();
const reportedBanners = new WeakSet();
const bannerClickAttempts = new WeakMap();
let isProcessing = false;
let lastProcessTime = 0;
let documentFullyLoaded = false;

// ===== ИНИЦИАЛИЗАЦИЯ =====

async function initExtension() {
  try {
    settings = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
  } catch (e) {
    console.error('[Cookie Handler] Не удалось получить настройки', e);
    return;
  }

  if (!settings || settings.enabled === false) return;

  const currentDomain = window.location.hostname;
  if (Array.isArray(settings.whitelist) && settings.whitelist.includes(currentDomain)) {
    console.log('[Cookie Handler] Домен в whitelist, расширение отключено');
    return;
  }

  fetchSiteRules();

  // Ждем полной загрузки страницы
  if (document.readyState === 'complete') {
    documentFullyLoaded = true;
    setTimeout(() => findAndHandleBanner(), 2000);
  } else {
    window.addEventListener('load', () => {
      documentFullyLoaded = true;
      setTimeout(() => findAndHandleBanner(), 2000);
    });
  }

  setupMutationObserver();
}

async function fetchSiteRules() {
  try {
    const res = await fetch(chrome.runtime.getURL('rules/site-rules.json'));
    if (res.ok) {
      siteRulesCache = await res.json();
    }
  } catch (e) {
    console.warn('[Cookie Handler] Не удалось загрузить site-rules.json', e);
  }
}

// ===== ПОИСК БАННЕРА =====

function findAndHandleBanner() {
  if (isProcessing) return;
  
  const now = Date.now();
  if (now - lastProcessTime < 500) return;
  
  lastProcessTime = now;
  isProcessing = true;

  try {
    const banner = findBanner();
    if (!banner) return;

    if (processedBanners.has(banner)) {
      return;
    }

    console.log('[Cookie Handler] Найден баннер:', banner);
    processedBanners.add(banner);

    const button = findBestButton(banner);
    if (button) {
      handleButton(button, banner);
    } else {
      console.log('[Cookie Handler] Кнопка не найдена, скрываем баннер');
      hideBanner(banner);
    }
  } finally {
    isProcessing = false;
  }
}

function findBanner() {
  const domain = window.location.hostname;

  // Специальные правила для сайта
  if (siteRulesCache && siteRulesCache[domain] && siteRulesCache[domain].banner) {
    const selectors = siteRulesCache[domain].banner.split(',').map(s => s.trim());
    for (const selector of selectors) {
      try {
        const el = document.querySelector(selector);
        if (el && isVisible(el) && !processedBanners.has(el)) {
          console.log('[Cookie Handler] Найден баннер по site-rule:', selector);
          return el;
        }
      } catch (e) {
        console.warn('[Cookie Handler] Неверный селектор:', selector, e);
      }
    }
  }

  // Поиск по стандартным селекторам
  for (const selector of BANNER_SELECTORS) {
    try {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        if (isVisible(element) && !processedBanners.has(element) && isProbablyCookieBanner(element)) {
          console.log('[Cookie Handler] Найден баннер по селектору:', selector);
          return element;
        }
      }
    } catch (e) {
      continue;
    }
  }

  // НОВЫЙ: Поиск диалогов с жёсткой валидацией
  const dialogs = document.querySelectorAll('div[role="dialog"], section[role="dialog"], aside[role="dialog"]');
  for (const dialog of dialogs) {
    if (isVisible(dialog) && !processedBanners.has(dialog) && isProbablyCookieBanner(dialog)) {
      console.log('[Cookie Handler] Найден диалог cookie-баннера');
      return dialog;
    }
  }

  // Поиск по фиксированным/липким элементам
  const candidates = document.querySelectorAll('div, section, aside');
  for (const el of candidates) {
    if (!isVisible(el) || processedBanners.has(el)) continue;

    const style = window.getComputedStyle(el);
    if (style.position === 'fixed' || style.position === 'sticky') {
      if (isProbablyCookieBanner(el)) {
        console.log('[Cookie Handler] Найден фиксированный баннер');
        return el;
      }
    }
  }

  return null;
}

// ===== УСИЛЕННАЯ ПРОВЕРКА COOKIE БАННЕРА =====

function isProbablyCookieBanner(element) {
  const text = (element.innerText || element.textContent || '').toLowerCase();
  if (!text) return false;

  const rect = element.getBoundingClientRect();
  const viewportArea = window.innerWidth * window.innerHeight;
  const elArea = rect.width * rect.height;

  // Отсекаем слишком большие элементы (возможно, это весь интерфейс)
  if (elArea / viewportArea > 0.85) {
    console.log('[Cookie Handler] Элемент слишком большой (>85% экрана)');
    return false;
  }

  // Минимальный размер
  if (rect.width < 200 || rect.height < 50) {
    return false;
  }

  // КРИТИЧЕСКИ ВАЖНО: Проверка на исключающие паттерны
  for (const pattern of EXCLUDE_PATTERNS) {
    if (pattern.test(text)) {
      console.log('[Cookie Handler] Исключен по паттерну:', pattern);
      return false;
    }
  }

  // Проверка на наличие упоминания cookie
  const hasCookieInText = COOKIE_KEYWORDS.some(keyword => text.includes(keyword.toLowerCase()));
  
  if (!hasCookieInText) {
    const attrs = Array.from(element.attributes || []).map(a => 
      `${a.name}=${a.value}`.toLowerCase()
    );
    const hasCookieInAttrs = attrs.some(val => 
      val.includes('cookie') || val.includes('consent') || val.includes('gdpr')
    );
    
    if (!hasCookieInAttrs) {
      console.log('[Cookie Handler] Нет упоминания cookie в тексте или атрибутах');
      return false;
    }
  }

  // НОВОЕ: Для элементов с role="dialog" - жёсткая валидация
  const role = element.getAttribute('role');
  if (role === 'dialog' || role === 'alertdialog') {
    // Диалог ОБЯЗАН содержать хотя бы одно явное упоминание cookie/consent/privacy
    const hasRequiredPhrase = REQUIRED_COOKIE_PHRASES.some(phrase => 
      text.includes(phrase.toLowerCase())
    );
    
    if (!hasRequiredPhrase) {
      console.log('[Cookie Handler] Диалог не содержит обязательных cookie-фраз');
      return false;
    }

    // Диалог НЕ должен содержать исключающие паттерны (chat, message, etc.)
    const hasExcludingPattern = EXCLUDE_PATTERNS.some(pattern => pattern.test(text));
    if (hasExcludingPattern) {
      console.log('[Cookie Handler] Диалог содержит исключающие паттерны');
      return false;
    }
  }

  // Проверка наличия кнопок с действиями
  const buttons = element.querySelectorAll('button, a[role="button"], div[role="button"], a');
  if (buttons.length === 0) {
    console.log('[Cookie Handler] Нет кнопок в элементе');
    return false;
  }

  // Проверка текста кнопок на наличие характерных слов
  const buttonTexts = Array.from(buttons).map(b => (b.textContent || '').toLowerCase()).join(' ');
  
  const hasConsentActions = [
    'accept', 'reject', 'decline', 'agree', 'consent', 'allow', 'deny', 'close',
    'принять', 'отклонить', 'согласен', 'разрешить', 'запретить', 'закрыть'
  ].some(word => buttonTexts.includes(word));

  if (!hasConsentActions) {
    console.log('[Cookie Handler] Нет характерных кнопок согласия');
    return false;
  }

  console.log('[Cookie Handler] ✓ Все проверки пройдены - это cookie баннер');
  return true;
}

function isVisible(el) {
  if (!el || !el.offsetParent) {
    // Проверка для position: fixed элементов
    if (el && window.getComputedStyle(el).position === 'fixed') {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }
    return false;
  }
  
  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    style.opacity === '0'
  ) {
    return false;
  }

  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

// ===== ПОИСК ЛУЧШЕЙ КНОПКИ =====

function findBestButton(banner) {
  const domain = window.location.hostname;
  const lang = document.documentElement.lang?.split('-')[0]?.toLowerCase() || 'en';

  console.log('[Cookie Handler] Определён язык:', lang, 'Режим:', settings.mode);

  // Специальные правила для сайта
  if (siteRulesCache && siteRulesCache[domain]) {
    const btn = findButtonBySiteRule(banner, siteRulesCache[domain], lang);
    if (btn) {
      console.log('[Cookie Handler] Найдена кнопка по site-rule');
      return btn;
    }
  }

  // Специальная обработка Google
  if (domain.includes('google.')) {
    return findGoogleButton(banner, lang);
  }

  // Универсальный поиск
  const allButtons = Array.from(
    banner.querySelectorAll('button, a[role="button"], div[role="button"], input[type="button"], input[type="submit"], a')
  ).filter(isVisible);

  console.log('[Cookie Handler] Найдено элементов:', allButtons.length);

  const safeButtons = allButtons.filter(btn => isSafeCandidateButton(btn, banner));
  console.log('[Cookie Handler] Безопасных кнопок:', safeButtons.length);

  if (safeButtons.length === 0) {
    console.warn('[Cookie Handler] Не найдено безопасных кнопок');
    return null;
  }

  // Исключаем кнопки настроек
  const nonSettingsButtons = safeButtons.filter(btn => {
    const label = getButtonLabel(btn);
    return !isSettingsLike(label) || label.split(' ').length <= 2;
  });

  const buttonsToSearch = nonSettingsButtons.length > 0 ? nonSettingsButtons : safeButtons;

  // Режим Reject / Minimal
  if (settings.mode === 'reject' || settings.mode === 'minimal') {
    let btn = findButtonByPatterns(buttonsToSearch, REJECT_BUTTON_PATTERNS, lang);
    if (btn) {
      console.log('[Cookie Handler] Найдена кнопка Reject');
      return btn;
    }
  }

  // Режим Accept
  if (settings.mode === 'accept') {
    let btn = findButtonByPatterns(buttonsToSearch, ACCEPT_BUTTON_PATTERNS, lang);
    if (btn) {
      console.log('[Cookie Handler] Найдена кнопка Accept');
      return btn;
    }
  }

  // Fallback: ищем Close
  let closeBtn = findCloseButton(safeButtons);
  if (closeBtn) {
    console.log('[Cookie Handler] Найдена кнопка Close');
    return closeBtn;
  }

  console.warn('[Cookie Handler] Подходящая кнопка не найдена');
  return null;
}

// ===== СПЕЦИАЛЬНАЯ ОБРАБОТКА GOOGLE =====

function findGoogleButton(banner, lang) {
  const buttons = Array.from(
    banner.querySelectorAll('button, div[role="button"]')
  ).filter(isVisible);

  console.log('[Cookie Handler] Google баннер, найдено кнопок:', buttons.length);

  // Ищем кнопку "Reject all" / "Отклонить все"
  for (const btn of buttons) {
    const text = getButtonLabel(btn);
    console.log('[Cookie Handler] Проверяю кнопку:', text);

    if (settings.mode === 'reject' || settings.mode === 'minimal') {
      if (matchesPattern(text, REJECT_BUTTON_PATTERNS[lang]) ||
          matchesPattern(text, REJECT_BUTTON_PATTERNS['en']) ||
          matchesPattern(text, REJECT_BUTTON_PATTERNS['ru'])) {
        console.log('[Cookie Handler] Найдена кнопка Reject:', text);
        return btn;
      }
    }
  }

  // Если не нашли Reject, ищем "Другие варианты" / "More options"
  const moreOptionsPatterns = [
    'more options',
    'другие варианты',
    'more choices',
    'дополнительно',
    'другие параметры'
  ];

  for (const btn of buttons) {
    const text = getButtonLabel(btn);
    if (matchesPattern(text, moreOptionsPatterns)) {
      console.log('[Cookie Handler] Найдена кнопка "Другие варианты":', text);
      btn.dataset.isMoreOptions = 'true';
      return btn;
    }
  }

  // Fallback на Accept
  if (settings.mode === 'accept') {
    for (const btn of buttons) {
      const text = getButtonLabel(btn);
      if (matchesPattern(text, ACCEPT_BUTTON_PATTERNS[lang]) ||
          matchesPattern(text, ACCEPT_BUTTON_PATTERNS['en']) ||
          matchesPattern(text, ACCEPT_BUTTON_PATTERNS['ru'])) {
        console.log('[Cookie Handler] Найдена кнопка Accept:', text);
        return btn;
      }
    }
  }

  console.log('[Cookie Handler] Кнопка не найдена в Google баннере');
  return null;
}

function getButtonLabel(button) {
  const txt = 
    button.textContent ||
    button.value ||
    button.getAttribute('aria-label') ||
    button.getAttribute('title') ||
    button.getAttribute('alt') ||
    '';
  return normalizeText(txt);
}

function isSafeCandidateButton(btn, banner) {
  const text = getButtonLabel(btn);
  if (!text) return false;

  // Не берём кнопки из навигации
  const navParent = btn.closest('header, nav, .navbar, .site-header, .menu, footer');
  if (navParent && !banner.contains(navParent)) {
    return false;
  }

  // Проверка ссылок
  if (btn.tagName === 'A') {
    const href = btn.getAttribute('href') || '';
    
    if (href.startsWith('#') || href.startsWith('javascript:') || href === '') {
      // OK
    } else if (href) {
      const isButton = (
        btn.classList.contains('btn') ||
        btn.classList.contains('button') ||
        btn.role === 'button' ||
        btn.closest('button')
      );
      
      if (!isButton) {
        try {
          const url = new URL(href, location.href);
          if (!href.includes('policy') && !href.includes('cookie') && !href.includes('privacy')) {
            return false;
          }
        } catch (_) {
          return false;
        }
      }
    }
  }

  // Ключевые слова
  const actionKeywords = [
    'accept', 'agree', 'allow', 'ok', 'okay', 'got it', 'continue', 'yes',
    'reject', 'decline', 'deny', 'refuse', 'no',
    'essential', 'necessary', 'functional', 'required',
    'close', 'dismiss', 'закрыть',
    'принять', 'соглас', 'разрешить', 'ок', 'да', 'хорошо',
    'отклон', 'отказ', 'запретить', 'нет',
    'необходим', 'обязательн', 'функциональн', 'требуем',
    'cookie', 'куки', 'consent', 'privacy', 'gdpr',
    'понятно', 'understood', 'confirm', 'подтверд',
    'подробнее', 'more', 'learn', 'details', 'info'
  ];

  const lower = text.toLowerCase();
  return actionKeywords.some(k => lower.includes(k));
}

function findButtonByPatterns(buttons, patternsByLang, lang) {
  const langsToTry = [lang, 'en', 'ru', ...SUPPORTED_LANG_KEYS.filter(l => l !== lang && l !== 'en' && l !== 'ru')];
  
  for (const b of buttons) {
    const text = getButtonLabel(b);
    
    for (const l of langsToTry) {
      const patterns = patternsByLang[l];
      if (!patterns) continue;
      
      if (matchesPattern(text, patterns)) {
        return b;
      }
    }
  }
  
  return null;
}

function findCloseButton(buttons) {
  for (const b of buttons) {
    const label = (
      b.getAttribute('aria-label') ||
      b.getAttribute('title') ||
      b.textContent ||
      ''
    ).toLowerCase();
    
    if (matchesPattern(label, CLOSE_BUTTON_PATTERNS)) {
      return b;
    }
  }

  for (const b of buttons) {
    const cls = (b.className || '').toLowerCase();
    if (cls.includes('close') || cls.includes('dismiss')) {
      return b;
    }
  }

  return null;
}

function findButtonBySiteRule(banner, rule, lang) {
  try {
    if (settings.mode === 'reject' || settings.mode === 'minimal') {
      if (rule.reject) {
        const selectors = rule.reject.split(',').map(s => s.trim());
        for (const selector of selectors) {
          try {
            const reject = banner.querySelector(selector);
            if (reject && isVisible(reject)) return reject;
          } catch (e) {
            continue;
          }
        }
      }
    }

    if (settings.mode === 'accept') {
      if (rule.accept) {
        const selectors = rule.accept.split(',').map(s => s.trim());
        for (const selector of selectors) {
          try {
            const accept = banner.querySelector(selector);
            if (accept && isVisible(accept)) return accept;
          } catch (e) {
            continue;
          }
        }
      }
    }

    if (rule.close) {
      const selectors = rule.close.split(',').map(s => s.trim());
      for (const selector of selectors) {
        try {
          const close = banner.querySelector(selector);
          if (close && isVisible(close)) return close;
        } catch (e) {
          continue;
        }
      }
    }
  } catch (e) {
    console.warn('[Cookie Handler] Ошибка обработки site-rules для домена', e);
  }

  return null;
}

// ===== ОБРАБОТКА КНОПКИ =====

function handleButton(button, banner) {
  const attempts = (bannerClickAttempts.get(banner) || 0) + 1;
  bannerClickAttempts.set(banner, attempts);

  if (attempts > 3) {
    console.warn('[Cookie Handler] Слишком много попыток клика, скрываем баннер');
    hideBanner(banner);
    return;
  }

  try {
    console.log('[Cookie Handler] Нажимаю кнопку:', button, 'Попытка:', attempts);

    const isMoreOptions = button.dataset.isMoreOptions === 'true';
    
    button.click();

    if (isMoreOptions) {
      console.log('[Cookie Handler] Нажата кнопка "Другие варианты", жду появления нового меню');
      
      setTimeout(() => {
        const newButtons = Array.from(
          document.querySelectorAll('button, div[role="button"]')
        ).filter(isVisible);

        console.log('[Cookie Handler] После "Другие варианты" найдено кнопок:', newButtons.length);

        const lang = document.documentElement.lang?.split('-')[0]?.toLowerCase() || 'en';
        
        for (const btn of newButtons) {
          const text = getButtonLabel(btn);
          console.log('[Cookie Handler] Проверяю новую кнопку:', text);
          
          if (matchesPattern(text, REJECT_BUTTON_PATTERNS[lang]) ||
              matchesPattern(text, REJECT_BUTTON_PATTERNS['en']) ||
              matchesPattern(text, REJECT_BUTTON_PATTERNS['ru'])) {
            console.log('[Cookie Handler] Найдена кнопка "Отклонить все" в новом меню:', text);
            
            btn.click();
            
            setTimeout(() => {
              if (!isVisible(banner) || !document.body.contains(banner)) {
                console.log('[Cookie Handler] Баннер исчез после клика на "Отклонить все"');
                reportSuccess(banner, btn);
              } else {
                console.log('[Cookie Handler] Баннер остался, скрываем принудительно');
                hideBanner(banner);
              }
            }, 1000);
            
            return;
          }
        }

        console.log('[Cookie Handler] Не нашли "Отклонить все" после "Другие варианты", скрываем баннер');
        hideBanner(banner);
        
      }, 1200);
      
      return;
    }

    setTimeout(() => {
      if (!isVisible(banner) || !document.body.contains(banner)) {
        console.log('[Cookie Handler] Баннер исчез после клика');
        reportSuccess(banner, button);
      } else {
        console.log('[Cookie Handler] Баннер остался видимым, пробую альтернативный клик');
        tryAlternativeClick(button, banner);
      }
    }, 1000);

  } catch (error) {
    console.error('[Cookie Handler] Ошибка клика:', error);
    hideBanner(banner);
  }
}

function tryAlternativeClick(button, banner) {
  try {
    button.dispatchEvent(
      new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window
      })
    );

    button.dispatchEvent(
      new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        view: window
      })
    );

    button.dispatchEvent(
      new MouseEvent('mouseup', {
        bubbles: true,
        cancelable: true,
        view: window
      })
    );

    button.focus();
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    setTimeout(() => {
      if (!isVisible(banner) || !document.body.contains(banner)) {
        console.log('[Cookie Handler] Баннер исчез после альтернативного клика');
        reportSuccess(banner, button);
      } else {
        console.log('[Cookie Handler] Баннер не закрылся, принудительно скрываю');
        hideBanner(banner);
      }
    }, 1000);

  } catch (e) {
    console.error('[Cookie Handler] Альтернативный клик не удался', e);
    hideBanner(banner);
  }
}

// ===== СКРЫТИЕ БАННЕРА =====

function hideBanner(banner) {
  try {
    hideElement(banner);

    const parent = banner.parentElement;
    if (parent) {
      const style = window.getComputedStyle(parent);
      if (style.position === 'fixed' || style.position === 'absolute') {
        const parentText = (parent.innerText || '').toLowerCase();
        
        if (COOKIE_KEYWORDS.some(k => parentText.includes(k))) {
          hideElement(parent);
        }
      }
    }

    console.log('[Cookie Handler] Баннер скрыт принудительно');
    reportSuccess(banner, null);
  } catch (e) {
    console.error('[Cookie Handler] Ошибка при скрытии баннера', e);
  }
}

function hideElement(el) {
  el.style.setProperty('display', 'none', 'important');
  el.style.setProperty('visibility', 'hidden', 'important');
  el.style.setProperty('opacity', '0', 'important');
  el.style.setProperty('pointer-events', 'none', 'important');
  el.setAttribute('aria-hidden', 'true');
}

// ===== ОТЧЁТНОСТЬ =====

function reportSuccess(banner, button) {
  if (reportedBanners.has(banner)) return;
  reportedBanners.add(banner);

  try {
    chrome.runtime.sendMessage({
      type: 'BANNER_HANDLED',
      data: {
        url: window.location.href,
        domain: window.location.hostname,
        buttonText: button ? getButtonLabel(button) : 'hidden',
        clicksSaved: 1
      }
    });
  } catch (e) {
    console.warn('[Cookie Handler] Не удалось отправить статистику', e);
  }

  showNotification();
}

function showNotification() {
  if (!settings.showNotifications) return;

  const notification = document.createElement('div');
  notification.className = 'cookie-handler-notification';
  notification.textContent = '🍪 Cookie баннер закрыт';
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('fade-out');
    setTimeout(() => notification.remove(), 500);
  }, 3000);
}

// ===== MUTATION OBSERVER =====

function setupMutationObserver() {
  const observer = new MutationObserver((mutations) => {
    if (documentFullyLoaded) {
      findAndHandleBanner();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// ===== СТАРТ =====

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initExtension);
} else {
  initExtension();
}
