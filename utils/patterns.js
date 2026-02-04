// utils/patterns.js

// ===== СЕЛЕКТОРЫ БАННЕРОВ =====

const BANNER_SELECTORS = [
  // Cookie-специфичные селекторы (высокая точность)
  '[class*="cookie"][class*="banner"]',
  '[class*="cookie"][class*="consent"]',
  '[class*="cookie"][class*="notice"]',
  '[class*="cookie"][class*="policy"]',
  '[class*="cookie"][class*="preference"]',
  '[class*="cookie"][class*="choice"]',
  '[class*="cookie"][class*="info"]',
  '[class*="cookie"][class*="dialog"]',
  '[id*="cookie"][id*="banner"]',
  '[id*="cookie"][id*="consent"]',
  '[id*="cookie"][id*="notice"]',
  '[id*="cookie"][id*="choice"]',
  '[id*="cookie"][id*="info"]',
  '#cookieChoiceInfo',
  '.cookie-choices-info',
  '.cookie-choices-buttons',
  
  // GDPR (высокая точность)
  '[class*="gdpr"]',
  '[id*="gdpr"]',
  
  // Consent/Privacy (высокая точность)
  '[class*="consent"][class*="banner"]',
  '[class*="consent"][class*="notice"]',
  '[class*="consent"][class*="dialog"]',
  '[id*="consent"][id*="banner"]',
  '[class*="privacy"][class*="banner"]',
  '[class*="privacy"][class*="notice"]',
  '[class*="privacy"][class*="consent"]',
  
  // Популярные фреймворки (высокая точность)
  '#onetrust-banner-sdk',
  '.onetrust-pc-dark-filter',
  '#CybotCookiebotDialog',
  '.cc-window',
  '[data-testid="cookie-policy-banner"]',
  '.cookie-banner',
  '.js-cookie-banner',
  '#cookie-law-info-bar',
  '.pum-theme-default-theme',
  
  // Общие классы (требуют дополнительной валидации)
  '.cookie-consent',
  '.cookies-notice',
  '.privacy-notice',
  '.consent-banner',
  '.consent-dialog'
  
  // УДАЛЕНО: 'div[role="dialog"][aria-modal="true"]' - слишком широкий селектор
  // Диалоги проверяются отдельно с жёсткой валидацией
];

// ===== КЛЮЧЕВЫЕ СЛОВА ДЛЯ ОБНАРУЖЕНИЯ БАННЕРА =====

const COOKIE_KEYWORDS = [
  // Английский
  'cookie',
  'cookies',
  'consent',
  'privacy',
  'trackers',
  'tracking',
  'personal data',
  'data processing',
  'we use cookies',
  'this site uses cookies',
  'this website uses cookies',
  'cookie notice',
  'cookie policy',
  'privacy policy',
  
  // Русский
  'cookie-файлы',
  'cookie файлы',
  'куки',
  'куки-файлы',
  'файлы cookie',
  'файлы куки',
  'конфиденциальност',
  'персональныe данные',
  'персональные данные',
  'обработка данных',
  'используем cookie',
  'использует cookie',
  'этот сайт использует',
  'уведомление о cookie',
  'политика cookie',
  'политика конфиденциальности',
  
  // Технические
  'gdpr',
  'cmp',
  
  // Фразы
  'this website uses',
  'мы используем куки',
  'ip-адрес',
  'агент пользователя',
  'качество услуг',
  'статистика использования'
];

// ===== ИСКЛЮЧАЮЩИЕ ПАТТЕРНЫ (НЕ cookie баннеры) =====

const EXCLUDE_PATTERNS = [
  // Интерфейсные элементы
  /chat/i,
  /чат/i,
  /message/i,
  /сообщение/i,
  /dialog.*content/i,
  /modal.*content/i,
  /prompt/i,
  
  // Формы
  /sign\s+in/i,
  /log\s+in/i,
  /войти/i,
  /register/i,
  /регистрац/i,
  /create\s+account/i,
  
  // Навигация и UI
  /shopping\s+cart/i,
  /корзин/i,
  /navigation/i,
  /навигац/i,
  /menu/i,
  /меню/i,
  
  // Подписки (не cookie)
  /subscribe.*newsletter/i,
  /подписаться.*рассылку/i,
  
  // Поиск
  /search/i,
  /поиск/i
];

// ===== ОБЯЗАТЕЛЬНЫЕ СЛОВА для роли dialog =====
// Если элемент имеет role="dialog", он ДОЛЖЕН содержать хотя бы одно из этих слов

const REQUIRED_COOKIE_PHRASES = [
  'cookie',
  'cookies',
  'куки',
  'consent',
  'согласие',
  'privacy',
  'конфиденциальност',
  'gdpr',
  'personal data',
  'персональные данные',
  'tracking',
  'отслеживани'
];

// ===== ПАТТЕРНЫ КНОПОК ПО ЯЗЫКАМ =====

// Reject / Только необходимые — максимальный приоритет
const REJECT_BUTTON_PATTERNS = {
  en: [
    'reject all',
    'reject cookies',
    'reject',
    'decline',
    'decline all',
    'deny',
    'deny all',
    'no thanks',
    'no, thanks',
    'only essential',
    'necessary only',
    'essential only',
    'use necessary',
    'use essential',
    'refuse',
    'opt out',
    'disallow all',
    'i decline'
  ],
  ru: [
    'отклонить все',
    'отклонить',
    'отказаться',
    'отказ от всех',
    'отказ от',
    'нет, спасибо',
    'нет спасибо',
    'только необходимые',
    'только обязательные',
    'использовать только необходимые',
    'минимальный набор',
    'только технические',
    'только функциональные'
  ],
  de: [
    'alle ablehnen',
    'ablehnen',
    'nur notwendige',
    'nur erforderliche'
  ],
  es: [
    'rechazar todo',
    'rechazar',
    'solo necesarias'
  ],
  fr: [
    'tout refuser',
    'refuser',
    'uniquement les essentiels',
    'cookies essentiels uniquement'
  ],
  it: [
    'rifiuta tutto',
    'rifiuta',
    'solo essenziali',
    'solo necessari'
  ]
};

// Accept all — fallback
const ACCEPT_BUTTON_PATTERNS = {
  en: [
    'accept all',
    'accept cookies',
    'accept',
    'agree',
    'i agree',
    'ok',
    'okay',
    'got it',
    'allow all',
    'allow cookies',
    'yes, i agree',
    'understood',
    'i understand'
  ],
  ru: [
    'принять все',
    'принять',
    'согласен',
    'согласна',
    'я согласен',
    'я согласна',
    'хорошо',
    'ок',
    'да, согласен',
    'да, согласна',
    'понятно',
    'я понимаю'
  ],
  de: [
    'alle akzeptieren',
    'akzeptieren',
    'zustimmen'
  ],
  es: [
    'aceptar todo',
    'aceptar',
    'de acuerdo'
  ],
  fr: [
    'tout accepter',
    'accepter',
    "j'accepte",
    "d'accord"
  ],
  it: [
    'accetta tutto',
    'accetta',
    "d'accordo"
  ]
};

// Настройки / подробнее — избегаем (но НЕ блокируем полностью)
const SETTINGS_BUTTON_PATTERNS = {
  en: [
    'cookie settings',
    'manage settings',
    'manage cookies',
    'customize',
    'customise',
    'cookie preferences',
    'manage preferences'
  ],
  ru: [
    'настройки cookie',
    'управлять cookie',
    'управление cookie',
    'управление куки',
    'управлять куки',
    'настройки cookie',
    'управление настройками'
  ]
};

// Close — используем как последний вариант
const CLOSE_BUTTON_PATTERNS = [
  'close',
  'закрыть',
  'schließen',
  'cerrar',
  'fermer',
  'chiudi',
  '×',
  '✕',
  'dismiss'
];

// ===== ХЕЛПЕРЫ =====

function normalizeText(text) {
  if (!text) return '';
  return text
    .replace(/\s+/g, ' ')
    .replace(/[""«»]/g, '"')
    .trim()
    .toLowerCase();
}

function matchesPattern(text, patterns) {
  const normalized = normalizeText(text);
  if (!normalized) return false;
  return patterns.some(pattern => normalized.includes(pattern.toLowerCase()));
}

const SUPPORTED_LANG_KEYS = Object.keys(REJECT_BUTTON_PATTERNS);

function isSettingsLike(text) {
  const normalized = normalizeText(text);
  const allSettings = [
    ...Object.values(SETTINGS_BUTTON_PATTERNS).flat()
  ];
  return matchesPattern(normalized, allSettings);
}

// ===== ЭКСПОРТ В ГЛОБАЛЬНУЮ ОБЛАСТЬ ВИДИМОСТИ =====
// Для Chrome Extension делаем переменные доступными глобально

if (typeof window !== 'undefined') {
  window.BANNER_SELECTORS = BANNER_SELECTORS;
  window.COOKIE_KEYWORDS = COOKIE_KEYWORDS;
  window.EXCLUDE_PATTERNS = EXCLUDE_PATTERNS;
  window.REQUIRED_COOKIE_PHRASES = REQUIRED_COOKIE_PHRASES;
  window.REJECT_BUTTON_PATTERNS = REJECT_BUTTON_PATTERNS;
  window.ACCEPT_BUTTON_PATTERNS = ACCEPT_BUTTON_PATTERNS;
  window.CLOSE_BUTTON_PATTERNS = CLOSE_BUTTON_PATTERNS;
  window.SETTINGS_BUTTON_PATTERNS = SETTINGS_BUTTON_PATTERNS;
  window.SUPPORTED_LANG_KEYS = SUPPORTED_LANG_KEYS;
  window.normalizeText = normalizeText;
  window.matchesPattern = matchesPattern;
  window.isSettingsLike = isSettingsLike;
}

// Экспорт для Node.js (если нужен)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    BANNER_SELECTORS,
    COOKIE_KEYWORDS,
    EXCLUDE_PATTERNS,
    REQUIRED_COOKIE_PHRASES,
    REJECT_BUTTON_PATTERNS,
    ACCEPT_BUTTON_PATTERNS,
    CLOSE_BUTTON_PATTERNS,
    SETTINGS_BUTTON_PATTERNS,
    SUPPORTED_LANG_KEYS,
    normalizeText,
    matchesPattern,
    isSettingsLike
  };
}
