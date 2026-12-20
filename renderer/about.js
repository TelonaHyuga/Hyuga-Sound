import { getLang, setLang, t } from './i18n.js';

const aboutBtn = document.getElementById('aboutBtn');
const aboutOverlay = document.getElementById('aboutOverlay');
const aboutClose = document.getElementById('aboutClose');
const aboutVersion = document.getElementById('aboutVersion');
const aboutSiteLink = document.getElementById('aboutSiteLink');
const langToggleBtn = document.getElementById('langToggleBtn');

let versionLoaded = false;

async function openAbout() {
  aboutOverlay.classList.add('show');
  // audio-input сам наполнит список устройств (см. событие about:opened)
  window.dispatchEvent(new CustomEvent('about:opened'));
  if (!versionLoaded) {
    if (window.electronAPI && window.electronAPI.getAppVersion) {
      try {
        aboutVersion.textContent = await window.electronAPI.getAppVersion();
        versionLoaded = true;
      } catch (err) {
        console.error('Failed to get app version:', err);
      }
    } else {
      aboutVersion.textContent = 'dev';
      versionLoaded = true;
    }
  }
}

function closeAbout() {
  aboutOverlay.classList.remove('show');
  if (aboutBtn) aboutBtn.focus({ preventScroll: true });
}

if (aboutBtn) aboutBtn.addEventListener('click', openAbout);
if (aboutClose) aboutClose.addEventListener('click', closeAbout);
if (aboutOverlay) aboutOverlay.addEventListener('click', (e) => {
  if (e.target === aboutOverlay) closeAbout();
});

if (aboutSiteLink) {
  const href = 'https://telona.xo.je';
  aboutSiteLink.addEventListener('click', async (e) => {
    e.preventDefault();
    // В Electron внешние ссылки открываем системным браузером
    if (window.electronAPI && window.electronAPI.openExternal) {
      const ok = await window.electronAPI.openExternal(href);
      if (!ok) window.open(href, '_blank', 'noopener');
    } else {
      window.open(href, '_blank', 'noopener');
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && aboutOverlay.classList.contains('show')) closeAbout();
});

// ---- Быстрое переключение языка из верхнего угла ----
function updateLangBtn() {
  const sw = document.querySelector('.lang-switch');
  if (sw) sw.dataset.active = getLang();      // слайдер без :has()
  if (!langToggleBtn) return;
  const lang = getLang();
  langToggleBtn.textContent = lang === 'ru' ? 'RU' : 'EN';
  langToggleBtn.title = t('about.langLabel') + ' ' + (lang === 'ru' ? t('about.langRu') : t('about.langEn'));
}
if (langToggleBtn) {
  langToggleBtn.addEventListener('click', () => {
    setLang(getLang() === 'ru' ? 'en' : 'ru');
    updateLangBtn();
  });
}
window.addEventListener('langchange', updateLangBtn);
updateLangBtn();
