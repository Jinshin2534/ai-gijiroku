// HTML静的テキストの多言語化。data-i18n* 属性を chrome.i18n のメッセージで置換する。
// popup.html / options.html から、各ページスクリプトより前に読み込む。
(function localizeHtml() {
  const t = (key) => chrome.i18n.getMessage(key);

  const apply = (attr, fn) => {
    document.querySelectorAll(`[${attr}]`).forEach((el) => {
      const msg = t(el.getAttribute(attr));
      if (msg) fn(el, msg);
    });
  };

  apply('data-i18n', (el, msg) => { el.textContent = msg; });
  apply('data-i18n-html', (el, msg) => { el.innerHTML = msg; });
  apply('data-i18n-placeholder', (el, msg) => { el.setAttribute('placeholder', msg); });
  apply('data-i18n-title', (el, msg) => { el.setAttribute('title', msg); });

  const lang = (chrome.i18n.getUILanguage() || 'en').split('-')[0];
  document.documentElement.setAttribute('lang', lang);
})();
