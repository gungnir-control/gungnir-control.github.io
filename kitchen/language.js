// English is the default for every direct visit. A shared URL can opt into Chinese.
const localeSwitch = {
  chinese: new URLSearchParams(location.search).get('lang') === 'zh',
  bind(change) {
    for (const button of document.querySelectorAll('#lang button')) {
      button.onclick = () => {
        const lang = button.dataset.language;
        if (button.getAttribute('aria-pressed') === 'true') return;
        const url = new URL(location.href);
        if (lang === 'zh') url.searchParams.set('lang', lang);
        else url.searchParams.delete('lang');
        try { history.replaceState(history.state, '', url); } catch { /* Local file previews. */ }
        change(lang === 'zh');
      };
    }
  },
  render(chinese) {
    document.documentElement.lang = chinese ? 'zh-CN' : 'en';
    for (const button of document.querySelectorAll('#lang button')) {
      button.setAttribute('aria-pressed', String(button.dataset.language === (chinese ? 'zh' : 'en')));
    }
  }
};
