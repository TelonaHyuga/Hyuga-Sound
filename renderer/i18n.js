// Модуль локализации. Экспортирует t(key), setLang(lang), getLang().
// Применяет переводы ко всем элементам с data-i18n / data-i18n-title / data-i18n-placeholder.
// Слушает клики по [data-lang-switch] и сохраняет выбор в localStorage.

const STORAGE_KEY = 'hyuga-sound-lang';

const DICT = {
  ru: {
    // ---- Общие ----
    'common.cancel': 'Отмена',
    'common.ok': 'OK',
    'common.confirm': 'Подтвердить',
    'common.ctrlEnter': 'Enter — новая строка, Ctrl+Enter — добавить',

    // ---- Общее ----
    'app.title': 'Hyuga Sound',
    'app.tagline': 'стройка · аккорды · бой',
    'about.title': 'Hyuga Sound',
    'about.version': 'Версия:',
    'about.author': 'Автор:',
    'about.license': 'Лицензия',
    'about.licenseName': 'GNU General Public License v3.0 or later (GPL-3.0-or-later)',
    'about.licenseText': 'This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.',
    'about.langLabel': 'Язык:',
    'about.langRu': 'Русский',
    'about.langEn': 'English',
    'firstRun.title': 'Выберите язык / Choose language',
    'firstRun.sub': 'Позже можно изменить в меню «О программе».',

    // ---- Инфо-панель ----
    'info.recording': 'запись',
    'info.duration': 'длительность',

    // ---- Аудио ----
    'audio.record': 'Записать',
    'audio.stop': 'Стоп',
    'audio.play': 'Слушать',
    'audio.error': 'Ошибка:',
    'audio.noRecording': 'Сначала что-нибудь запишите',
    'audio.allowMic': 'Разрешить доступ к микрофону',
    'audio.micBlocked': 'Нет доступа к микрофону',
    'audio.waveHint': 'Пока тихо. Нажмите «Записать» и сыграйте отрезок',
    'audio.recordingHint': 'Играйте — запись идёт, сохраняется только для прослушивания',
    'audio.micHint': 'Разрешите доступ к микрофону в настройках системы либо выберите другое устройство в «О программе»',
    'audio.recorded': 'Запись готова: {time}',
    'audio.playError': 'Не удалось воспроизвести запись:',
    'status.saved': 'сессия сохранена',
    'status.saving': 'сохраняю…',
    'status.notSaved': 'не сохранено',

    // ---- Сцена ----
    'scene.export': 'Экспорт .hsnd',
    'scene.import': 'Импорт .hsnd',
    'scene.clear': 'Очистить сцену',
    'scene.exported': 'Сцена экспортирована:',
    'scene.exportError': 'Ошибка экспорта:',
    'scene.importError': 'Ошибка импорта:',
    'scene.imported': 'Сцена успешно загружена из .hsnd',
    'scene.clearConfirm': 'Очистить сцену? Будут удалены все куплеты и аккорды, а бой сброшен.',
    'scene.cleared': 'Сцена очищена',
    'scene.openError': 'Не удалось открыть файл:',

    // ---- Куплеты ----
    'verses.heading': 'Закреплённые аккорды',
    'verses.add': 'Добавить куплет',
    'verses.default': 'Куплет {n}',
    'verses.empty': 'Нет куплетов. Нажмите «+ Добавить куплет».',
    'verses.titlePlaceholder': 'Название...',
    'verses.titleTitle': 'Кликните, чтобы переименовать',
    'verses.titleEdit': 'Редактировать название',
    'verses.dragHandle': 'Перетащите для изменения порядка куплетов',
    'verses.select': 'Выбрать',
    'verses.active': '✓ Активен',
    'verses.clear': 'Очистить',
    'verses.clearConfirm': 'Очистить все аккорды в',
    'verses.deleteTitle': 'Удалить куплет',
    'verses.deleteConfirm2': 'со всеми аккордами?',
    'verses.pinnedHint': 'Нажмите на аккорд ниже, чтобы добавить в этот куплет',
    'verses.pinnedTitle': 'Потяните, чтобы изменить порядок · Клик — удалить',
    'verses.pinnedDelTitle': 'Удалить аккорд',
    'verses.pinned': 'Добавлено в «{verse}»',

    // ---- Бой ----
    'battle.heading': 'Бой',
    'battle.legend': 'вниз · вверх · заглушка, отметки каждые 4 удара',
    'battle.modePick': 'Медиатор',
    'battle.modeFinger': 'Пальцами',
    'battle.minusTitle': 'Убрать стрелку (вниз)',
    'battle.plusTitle': 'Добавить стрелку (вверх)',
    'battle.arrows': 'стрелок',
    'battle.count': '{n} стрелок',
    'battle.addSep': 'Приглушение',
    'battle.addSepTitle': 'Добавить разделитель (приглушение)',
    'battle.sepLabel': 'глуш.',
    'battle.sepTitle': 'Потяните, чтобы переместить разделитель',
    'battle.sepDelTitle': 'Удалить разделитель',
    'battle.thumb': 'Большой',
    'battle.thumbShort': 'больш.',
    'battle.indexShort': 'указ.',
    'battle.index': 'Указательный',
    'battle.fingerTitle': 'Палец: клик, чтобы сменить (— → большой → указательный)',
    'battle.arrowTitle': 'Клик — сменить направление · Перетащить — изменить порядок',
    'battle.arrowDown': 'Вниз',
    'battle.arrowUp': 'Вверх',
    'battle.arialabel': 'Паттерн боя',

    // ---- Аккорды ----

    // ---- Тюнер ----
    'tuner.heading': 'Тюнер',
    'tuner.start': 'Включить тюнер',
    'tuner.stop': 'Остановить',
    'tuner.hint': 'Нажмите «Включить тюнер»',
    'tuner.listening': 'Слушаю...',
    'tuner.noSignal': 'Тишина — сыграйте струну. Если нот нет, проверьте микрофон в «О программе»',
    'tuner.live': 'микрофон активен',
    'tuner.intune': '✓ В строю',
    'tuner.flat': '♭ {cents} центов (ниже)',
    'tuner.sharp': '♯ +{cents} центов (выше)',
    'tuner.micError': 'Не удалось получить доступ к микрофону:',
    'tuner.error': 'Ошибка тюнера:',
    'tuner.detectorError': 'Библиотека определения высоты не загружена:',

    // ---- Структура песни ----
    'structure.heading': 'Структура песни',
    'structure.addLine': 'Добавить строку',
    'structure.addLineTitle': 'Добавить строку структуры',
    'structure.autoTitles': 'Подписывать куплеты над аккордами',
    'structure.emptyHint': 'Структура пуста. Нажмите «+ Добавить строку».',
    'structure.editHeading': 'Кликните, чтобы изменить заголовок',
    'structure.editLine': 'Редактировать строку',
    'structure.deleteLine': 'Удалить строку',
    'structure.addPrompt': 'Какую строку добавить?',
    'structure.addHeading': 'Заголовок (Куплет 1, Припев...)',
    'structure.addLyrics': 'Только текст',
    'structure.addEmpty': 'Пустая строка',
    'structure.promptHeading': 'Заголовок секции:',
    'structure.promptLyrics': 'Текст строки (можно оставить пустым):',
    'structure.lines': 'Строк: {n}',
    'structure.noChords': 'Аккордов пока нет',

    'structure.open': 'Открыть структуру песни',
    'structure.close': 'Свернуть панель структуры',
    'structure.closeBtn': 'Свернуть панель структуры',
    'chordsTable.open': 'Таблица аккордов',
    'chordsTable.title': 'Все аккорды',
    'chordsTable.search': 'Поиск аккорда (Am, C, ...)',
    'chordsTable.empty': 'Ничего не найдено',
    'chordsTable.clickToPin': 'Кликните, чтобы добавить в активный куплет',
    'chordsTable.found': 'Найдено: {n}',

    // ---- Каподастр ----
    'capo.title': 'Каподастр',
    'capo.none': 'Каподастр: нет',
    'capo.fret': 'Каподастр: {n} лад',
    'capo.prompt': 'На каком ладу каподастр?',
    'capo.invalid': 'Введите число от 0 до 12. 0 = без каподастра.',

    // ---- Темы ----
    'theme.title': 'Темы оформления',
    'theme.builtin': 'пресет',
    'theme.mine': 'моя',
    'theme.none': 'Своих тем пока нет',
    'theme.create': 'Создать тему',
    'theme.edit': 'Редактировать текущую',
    'theme.export': 'Экспорт .theme',
    'theme.import': 'Импорт .theme',
    'theme.exported': 'Тема сохранена в файл:',
    'theme.exportError': 'Не удалось экспортировать тему:',
    'theme.imported': 'Тема загружена:',
    'theme.importError': 'Не удалось импортировать тему:',
    'theme.saved': 'Тема сохранена:',
    'theme.deleted': 'Тема удалена',
    'theme.delete': 'Удалить тему',
    'theme.deleteConfirm': 'Удалить тему «{name}»? Её нельзя будет вернуть.',
    'theme.createTitle': 'Новая тема',
    'theme.editTitle': 'Настройка темы',
    'theme.namePlaceholder': 'Название темы',
    'theme.nameLabel': 'Название',
    'theme.defaultName': 'Тема {n}',
    'theme.groupShape': 'Углы',
    'theme.cornerShape': 'Форма угла (corner-shape)',
    'theme.shape.round': 'скруглённая',
    'theme.shape.bevel': 'фаска',
    'theme.shape.scoop': 'выемка',
    'theme.shape.notch': 'вырез',
    'theme.shape.square': 'прямая',
    'theme.shapeFallback': 'Этот движок не поддерживает corner-shape — фаска и вырез имитируются срезаем углов.',
    'theme.radiusLg': 'Крупные панели',
    'theme.radiusMd': 'Кнопки и поля',
    'theme.radiusSm': 'Мелкие элементы',
    'theme.groupGlass': 'Прозрачность',
    'theme.transparent': 'Прозрачность интерфейса',
    'theme.blur': 'Размытие (blur)',
    'theme.guardHint': 'Если кадр станет длиннее ~20 мс, страж сам приглушит стекло, а затем и форму угла — до конца сессии.',
    'theme.blurAutoOff': 'Кадр слишком длинный — стекло и фигурные углы приглушены до конца сессии. Ступень в редакторе темы возвращает их.',
    'theme.blurOff': 'без стекла',
    'theme.glassHint': '0 — без стекла. Размытие получают только липкая шапка, dock и всплывающие меню: у прокручиваемых карточек и диалогов фон меняется каждый кадр, и стекло там стоит двойного кадра.',
    'theme.alpha': 'Плотность',
    'theme.search': 'Поиск по названию или токену',
    'theme.resetColors': 'Сбросить цвета к Relic',
    'theme.groupColors': 'Цвета темы',
    'theme.resetConfirm': 'Вернуть все цвета темы к значениям Relic?',
    'theme.badColor': 'Это не цвет — нужен формат #rrggbb',
    'theme.hint': 'Изменения видны сразу; «Сохранить» запишет тему в список.',
    'theme.saveApply': 'Сохранить и применить',
    'theme.close': 'Закрыть',
    'theme.previewNote': 'Тюнер · 440 Гц · A',
    'theme.sampleVerse': 'Припев',
    // ---- Устройство ввода ----
    'about.audioInputLabel': 'Устройство ввода (микрофон)',
    'about.audioInputDefault': 'По умолчанию (системное)',
    'about.audioInputNoDevices': 'Нет доступных устройств',
    'about.audioInputMicrophone': 'Микрофон {n}',
    'about.audioInputNeedPermission': 'Названия устройств скрыты, пока нет доступа к микрофону',
  },

  en: {
    'common.cancel': 'Cancel',
    'common.ok': 'OK',
    'common.confirm': 'Confirm',
    'common.ctrlEnter': 'Enter — new line, Ctrl+Enter — add',

    'app.title': 'Hyuga Sound',
    'app.tagline': 'tuning · chords · strumming',
    'about.title': 'Hyuga Sound',
    'about.version': 'Version:',
    'about.author': 'Author:',
    'about.license': 'License',
    'about.licenseName': 'GNU General Public License v3.0 or later (GPL-3.0-or-later)',
    'about.licenseText': 'This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.',
    'about.langLabel': 'Language:',
    'about.langRu': 'Русский',
    'about.langEn': 'English',
    'firstRun.title': 'Выберите язык / Choose language',
    'firstRun.sub': 'You can change it later in the "About" menu.',
    'status.saved': 'session saved',
    'status.saving': 'saving…',
    'status.notSaved': 'not saved',

    'info.recording': 'recording',
    'info.duration': 'duration',

    'audio.record': 'Record',
    'audio.stop': 'Stop',
    'audio.play': 'Listen',
    'audio.error': 'Error:',
    'audio.noRecording': 'Record something first',
    'audio.allowMic': 'Allow microphone access',
    'audio.micBlocked': 'No microphone access',
    'audio.waveHint': 'Пока тихо. Нажмите «Записать» и сыграйте отрезок',
    'audio.recordingHint': 'Играйте — запись идёт, сохраняется только для прослушивания',
    'audio.micHint': 'Allow the microphone in system/browser settings and pick a device in "About"',
    'audio.recorded': 'Recording ready: {time}',
    'audio.playError': 'Playback failed:',

    'scene.export': 'Export .hsnd',
    'scene.import': 'Import .hsnd',
    'scene.clear': 'Clear scene',
    'scene.exported': 'Scene exported:',
    'scene.exportError': 'Export error:',
    'scene.importError': 'Import error:',
    'scene.imported': 'Scene loaded successfully from .hsnd',
    'scene.clearConfirm': 'Clear the scene? All verses and chords will be removed, and the strumming pattern will be reset.',
    'scene.cleared': 'Scene cleared',
    'scene.openError': 'Failed to open file:',

    'verses.heading': 'Pinned chords',
    'verses.add': 'Add verse',
    'verses.default': 'Verse {n}',
    'verses.empty': 'No verses. Click "+ Add verse".',
    'verses.titlePlaceholder': 'Title...',
    'verses.titleTitle': 'Click to rename',
    'verses.titleEdit': 'Edit title',
    'verses.dragHandle': 'Drag to reorder verses',
    'verses.select': 'Select',
    'verses.active': '✓ Active',
    'verses.clear': 'Clear',
    'verses.clearConfirm': 'Clear all chords in',
    'verses.deleteTitle': 'Delete verse',
    'verses.deleteConfirm2': 'with all its chords?',
    'verses.pinnedHint': 'Click a chord below to add it to this verse',
    'verses.pinnedTitle': 'Drag to reorder · Click to delete',
    'verses.pinnedDelTitle': 'Remove chord',
    'verses.pinned': 'Added to "{verse}"',

    'battle.heading': 'Strumming',
    'battle.legend': 'down · up · mute, bar marks every 4 strokes',
    'battle.modePick': 'Plectrum',
    'battle.modeFinger': 'Fingers',
    'battle.minusTitle': 'Remove arrow (down)',
    'battle.plusTitle': 'Add arrow (up)',
    'battle.arrows': 'arrows',
    'battle.count': '{n} arrows',
    'battle.addSep': 'Mute',
    'battle.addSepTitle': 'Add separator (mute)',
    'battle.sepLabel': 'mute',
    'battle.sepTitle': 'Drag to move separator',
    'battle.sepDelTitle': 'Delete separator',
    'battle.thumb': 'Thumb',
    'battle.thumbShort': 'thumb',
    'battle.indexShort': 'index',
    'battle.index': 'Index',
    'battle.fingerTitle': 'Finger: click to cycle (— → Thumb → Index)',
    'battle.arrowTitle': 'Click to flip · Drag to reorder',
    'battle.arrowDown': 'Down',
    'battle.arrowUp': 'Up',
    'battle.arialabel': 'Strumming pattern',


    'tuner.heading': 'Tuner',
    'tuner.start': 'Start tuner',
    'tuner.stop': 'Stop',
    'tuner.hint': 'Click "Start tuner"',
    'tuner.listening': 'Listening...',
    'tuner.noSignal': 'No signal — play a string. If nothing appears, check the mic in "About"',
    'tuner.live': 'microphone active',
    'tuner.intune': '✓ In tune',
    'tuner.flat': '♭ {cents} cents (flat)',
    'tuner.sharp': '♯ +{cents} cents (sharp)',
    'tuner.micError': 'Failed to access microphone:',
    'tuner.error': 'Tuner error:',
    'tuner.detectorError': 'Pitch detection library failed to load:',

    'structure.heading': 'Song structure',
    'structure.addLine': 'Add line',
    'structure.addLineTitle': 'Add structure line',
    'structure.autoTitles': 'Show verse labels above chords',
    'structure.emptyHint': 'Structure is empty. Click "+ Add line".',
    'structure.editHeading': 'Click to edit heading',
    'structure.editLine': 'Edit line',
    'structure.deleteLine': 'Delete line',
    'structure.addPrompt': 'What line to add?',
    'structure.addHeading': 'Heading (Verse 1, Chorus...)',
    'structure.addLyrics': 'Lyrics only',
    'structure.addEmpty': 'Empty line',
    'structure.promptHeading': 'Section heading:',
    'structure.promptLyrics': 'Line lyrics (may be empty):',
    'structure.lines': 'Lines: {n}',
    'structure.noChords': 'No chords yet',

    'structure.open': 'Open song structure',
    'structure.close': 'Collapse song structure panel',
    'structure.closeBtn': 'Collapse song structure panel',
    'chordsTable.open': 'Chords table',
    'chordsTable.title': 'All chords',
    'chordsTable.search': 'Search chord (Am, C, ...)',
    'chordsTable.empty': 'Nothing found',
    'chordsTable.clickToPin': 'Click to add to active verse',
    'chordsTable.found': 'Found: {n}',

    'capo.title': 'Capo',
    'capo.none': 'Capo: none',
    'capo.fret': 'Capo: fret {n}',
    'capo.prompt': 'Which fret is the capo on?',
    'capo.invalid': 'Enter a number from 0 to 12. 0 = no capo.',

    // ---- Themes ----
    'theme.title': 'Appearance themes',
    'theme.builtin': 'preset',
    'theme.mine': 'mine',
    'theme.none': 'No custom themes yet',
    'theme.create': 'Create theme',
    'theme.edit': 'Edit current theme',
    'theme.export': 'Export .theme',
    'theme.import': 'Import .theme',
    'theme.exported': 'Theme saved to file:',
    'theme.exportError': 'Theme export failed:',
    'theme.imported': 'Theme loaded:',
    'theme.importError': 'Theme import failed:',
    'theme.saved': 'Theme saved:',
    'theme.deleted': 'Theme deleted',
    'theme.delete': 'Delete theme',
    'theme.deleteConfirm': 'Delete “{name}”? This cannot be undone.',
    'theme.createTitle': 'New theme',
    'theme.editTitle': 'Theme settings',
    'theme.namePlaceholder': 'Theme name',
    'theme.nameLabel': 'Name',
    'theme.defaultName': 'Theme {n}',
    'theme.groupShape': 'Corners',
    'theme.cornerShape': 'Corner shape',
    'theme.shape.round': 'round',
    'theme.shape.bevel': 'bevel',
    'theme.shape.scoop': 'scoop',
    'theme.shape.notch': 'notch',
    'theme.shape.square': 'square',
    'theme.shapeFallback': 'This engine has no corner-shape support — bevel/notch are approximated by clipping.',
    'theme.radiusLg': 'Large panels',
    'theme.radiusMd': 'Buttons & fields',
    'theme.radiusSm': 'Small elements',
    'theme.groupGlass': 'Transparency',
    'theme.transparent': 'Interface transparency',
    'theme.blur': 'Blur',
    'theme.guardHint': 'If a frame goes past ~20 ms, the guard mutes glass first and then the corner shape — for this session only.',
    'theme.blurAutoOff': 'Frames were too long — glass and shaped corners are muted for this session. Pick a level in the theme editor to bring them back.',
    'theme.blurOff': 'no glass',
    'theme.glassHint': '0 = no glass. Only the sticky header, the dock and popups get blur — cards and dialogs repaint every frame, so glass there costs about a double frame.',
    'theme.alpha': 'Opacity',
    'theme.search': 'Search by label or token',
    'theme.resetColors': 'Reset colors to Relic',
    'theme.groupColors': 'Theme colors',
    'theme.resetConfirm': 'Restore all colors to the Relic values?',
    'theme.badColor': 'Not a color — use #rrggbb',
    'theme.hint': 'Changes apply live; “Save” keeps the theme in the list.',
    'theme.saveApply': 'Save & apply',
    'theme.close': 'Close',
    'theme.previewNote': 'Tuner · 440 Hz · A',
    'theme.sampleVerse': 'Chorus',
    'about.audioInputLabel': 'Input device (microphone)',
    'about.audioInputDefault': 'Default (system)',
    'about.audioInputNoDevices': 'No devices available',
    'about.audioInputMicrophone': 'Microphone {n}',
    'about.audioInputNeedPermission': 'Device names are hidden until microphone access is granted',
  },
};

let currentLang = 'ru';
let initialized = false;

export function getLang() {
  return currentLang;
}

export function t(key, params) {
  const dict = DICT[currentLang] || DICT.ru;
  let s = dict[key];
  if (s === undefined) {
    // fallback на русский, если в текущем языке нет ключа
    s = (DICT.ru[key] !== undefined ? DICT.ru[key] : key);
  }
  if (params && typeof s === 'string') {
    s = s.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : ''));
  }
  return s;
}

function applyTranslations(root) {
  const scope = root || document;
  scope.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    el.textContent = t(key);
  });
  scope.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });
  scope.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
  scope.querySelectorAll('[data-i18n-label]').forEach(el => {
    el.setAttribute('aria-label', t(el.dataset.i18nLabel));
  });
  // Переключатели языка
  scope.querySelectorAll('[data-lang-switch]').forEach(el => {
    el.classList.toggle('active', el.dataset.langSwitch === currentLang);
  });
}

export function setLang(lang) {
  if (lang !== 'ru' && lang !== 'en') return;
  const changed = lang !== currentLang;
  currentLang = lang;
  try { localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* приватный режим */ }
  document.documentElement.lang = lang;
  applyTranslations();
  if (changed || !initialized) {
    // Сообщаем остальным модулям
    window.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }
}

export function initI18n() {
  if (initialized) return;
  initialized = true;
  let saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  currentLang = (saved === 'en') ? 'en' : 'ru';
  document.documentElement.lang = currentLang;

  document.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-lang-switch]');
    if (!sw) return;
    setLang(sw.dataset.langSwitch);
  });

  applyTranslations();
}

// Удобная функция для модулей, которые рендерят DOM динамически:
// после render вызови applyI18nTo(elementOrFragment)
export function applyI18nTo(el) {
  applyTranslations(el);
}

// Самоинициализация: i18n подключается раньше всех модулей, которые рендерят
// подписи в момент импорта (capo.js, battle.js, verses.js).
initI18n();
