/* =========================================================
   SORI 소리 — 공통 스크립트
   ========================================================= */

/* 저장소 (localStorage) — 막혀 있어도 오류 없이 동작 */
const store = {
  get(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 무시 */ }
  }
};

function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 2400);
}

/* 발음 듣기 — 브라우저 음성 합성(ko-KR) */
/* [개선 1] 한국어 음성이 없는 기기에서는 소리 없이 끝나지 않도록 안내 */
function koVoice() {
  return speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('ko')) || null;
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', koVoice);

function speak(text, rom) {
  const hint = rom ? ' 로마자 "' + rom + '"를 보고 따라 읽어 보세요.' : '';
  if (!('speechSynthesis' in window)) {
    toast('이 브라우저는 발음 듣기를 지원하지 않아요.' + hint);
    return;
  }
  const voice = koVoice();
  if (!voice) {
    toast('이 기기에 한국어 음성이 없어 소리가 나지 않아요.' + hint);
    return;
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  u.voice = voice;
  u.rate = 0.85;
  speechSynthesis.speak(u);
  toast('🔊 ' + text);
}

/* 단어장 */
function getSaved() { return store.get('sori.saved', []); }
function isSaved(id) { return getSaved().indexOf(id) !== -1; }
function toggleSave(id) {
  const saved = getSaved();
  const i = saved.indexOf(id);
  if (i === -1) { saved.push(id); toast('단어장에 담았어요'); }
  else { saved.splice(i, 1); toast('단어장에서 뺐어요'); }
  store.set('sori.saved', saved);
  return i === -1;
}

function wordById(id) { return WORDS.find(w => w.id === id); }
function firstPart(text) { return text.split(' · ')[0]; }

const ICON = {
  play: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z" fill="currentColor"/></svg>',
  heart: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  close: '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
};

/* ---------------------------------------------------------
   홈 — 오늘의 표현
   --------------------------------------------------------- */
function initHome() {
  const box = document.getElementById('today');
  if (!box) return;
  const day = Math.floor(Date.now() / 86400000);
  const w = WORDS[day % WORDS.length];
  box.querySelector('.today__word').textContent = w.ko;
  box.querySelector('.rom').textContent = w.rom;
  box.querySelector('.today__en').textContent = w.en;
  box.querySelector('.js-listen').addEventListener('click', () => speak(firstPart(w.ko), firstPart(w.rom)));
  box.querySelector('.js-more').href = 'words.html?id=' + w.id;
  const savedCount = document.getElementById('savedCount');
  if (savedCount) savedCount.textContent = getSaved().length;
}

/* ---------------------------------------------------------
   표현 사전 — 검색 · 카테고리 · 상세
   --------------------------------------------------------- */
function initWords() {
  const grid = document.getElementById('wordGrid');
  if (!grid) return;
  const search = document.getElementById('search');
  const chips = document.querySelectorAll('.chip[data-cat]');
  const count = document.getElementById('resultCount');
  const empty = document.getElementById('empty');
  let cat = '전체';

  function render() {
    const q = search.value.trim().toLowerCase();
    const list = WORDS.filter(w =>
      (cat === '전체' || w.cat === cat) &&
      (q === '' || (w.ko + w.rom + w.en).toLowerCase().indexOf(q) !== -1));
    grid.innerHTML = list.map(w => `
      <article class="card word-card" data-id="${w.id}" tabindex="0">
        <span class="tag tag--${w.value}">${w.value}</span>
        <h3 class="ko">${w.ko}</h3>
        <p class="rom">${w.rom}</p>
        <p class="en">${w.en}</p>
        <div class="word-card__foot">
          <span class="t-small">${w.cat}</span>
          <div class="word-card__actions">
            <button class="icon-btn js-listen" type="button" aria-label="${w.ko} 발음 듣기">${ICON.play}</button>
            <button class="icon-btn js-save" type="button" aria-label="${w.ko} 단어장에 담기" aria-pressed="${isSaved(w.id)}">${ICON.heart}</button>
          </div>
        </div>
      </article>`).join('');
    count.textContent = list.length + '개 표현';
    empty.hidden = list.length !== 0;
  }

  grid.addEventListener('click', e => {
    const card = e.target.closest('.word-card');
    if (!card) return;
    const w = wordById(card.dataset.id);
    if (e.target.closest('.js-listen')) { speak(firstPart(w.ko), firstPart(w.rom)); return; }
    if (e.target.closest('.js-save')) {
      e.target.closest('.js-save').setAttribute('aria-pressed', toggleSave(w.id));
      return;
    }
    openDetail(w);
  });

  search.addEventListener('input', render);
  chips.forEach(chip => chip.addEventListener('click', () => {
    cat = chip.dataset.cat;
    chips.forEach(c => c.classList.toggle('is-on', c === chip));
    render();
  }));

  render();
  const id = new URLSearchParams(location.search).get('id');
  if (id && wordById(id)) openDetail(wordById(id));
}

function openDetail(w) {
  const sheet = document.getElementById('sheet');
  const body = sheet.querySelector('.sheet__body');
  const related = CULTURE.filter(c => c.phrase === w.id);
  body.innerHTML = `
    <span class="tag tag--${w.value}">${w.value} · ${VALUES[w.value].en}</span>
    <h2 class="ko" id="sheetTitle" style="margin-top:12px">${w.ko}</h2>
    <p class="rom">${w.rom}</p>
    <p class="t-h3" style="margin-top:6px">${w.en}</p>
    <p class="t-body" style="margin-top:12px">${w.note}</p>
    <div class="toggle" role="group" aria-label="말투 선택">
      <button type="button" class="is-on" data-mode="casual">반말 (친구)</button>
      <button type="button" data-mode="polite">존댓말 (처음 보는 사람)</button>
    </div>
    <p class="say" id="say">${w.casual}</p>
    <div class="dialog"><p class="t-small">예시 대화</p>${w.ex.map(l => `<p>${l}</p>`).join('')}</div>
    ${related.length ? `<p class="t-small" style="margin-top:16px">이 표현이 나오는 문화: ${related.map(c => `<a href="culture.html#${c.id}" style="color:var(--red);font-weight:700">${c.title}</a>`).join(', ')}</p>` : ''}
    <div class="sheet__actions">
      <button class="btn btn--primary js-listen" type="button">${ICON.play} 발음 듣기</button>
      <button class="btn btn--ghost js-save" type="button" aria-pressed="${isSaved(w.id)}">${isSaved(w.id) ? '단어장에 있음' : '단어장에 담기'}</button>
    </div>`;
  const say = body.querySelector('#say');
  body.querySelectorAll('.toggle button').forEach(b => b.addEventListener('click', () => {
    body.querySelectorAll('.toggle button').forEach(x => x.classList.toggle('is-on', x === b));
    say.textContent = b.dataset.mode === 'polite' ? w.polite : w.casual;
  }));
  body.querySelector('.js-listen').addEventListener('click', () => speak(say.textContent, w.rom));
  body.querySelector('.js-save').addEventListener('click', e => {
    const on = toggleSave(w.id);
    e.currentTarget.textContent = on ? '단어장에 있음' : '단어장에 담기';
  });
  sheet.hidden = false;
  document.body.style.overflow = 'hidden';
}

function initSheet() {
  const sheet = document.getElementById('sheet');
  if (!sheet) return;
  function close() {
    sheet.hidden = true;
    document.body.style.overflow = '';
  }
  sheet.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', close));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) close(); });
}

/* ---------------------------------------------------------
   문화 노트 — 가치 필터
   --------------------------------------------------------- */
function initCulture() {
  const grid = document.getElementById('cultureGrid');
  if (!grid) return;
  const ART = { hangang: '🍜', pojang: '🏮', uniform: '🎒', hanbok: '🏯', fanchant: '🎤', jjimjil: '🧖', age: '🙋', bow: '🙇' };
  const BG = { '정': 'var(--red-soft)', '존중': 'var(--blue-soft)', '함께': 'var(--yellow-soft)' };
  const chips = document.querySelectorAll('.chip[data-value]');
  function render(value) {
    grid.innerHTML = CULTURE.filter(c => value === '전체' || c.value === value).map(c => {
      const w = wordById(c.phrase);
      return `
      <article class="card culture-card" id="${c.id}">
        <div class="culture-card__art" style="background:${BG[c.value]}" aria-hidden="true">${ART[c.id]}</div>
        <div>
          <span class="tag tag--${c.value}">${c.value}</span>
          <h3 class="t-h3">${c.title}</h3>
          <p class="scene">MV 속 장면 — ${c.scene}</p>
          <p class="t-body">${c.meaning}</p>
          <p class="tip">여행 팁 · ${c.tip}</p>
          <a class="link" href="words.html?id=${w.id}">함께 배울 표현: ${w.ko} →</a>
        </div>
      </article>`;
    }).join('');
  }
  chips.forEach(chip => chip.addEventListener('click', () => {
    chips.forEach(c => c.classList.toggle('is-on', c === chip));
    render(chip.dataset.value);
  }));
  render('전체');
}

/* ---------------------------------------------------------
   퀴즈 — 듣고 뜻 고르기 5문제
   --------------------------------------------------------- */
function initQuiz() {
  const box = document.getElementById('quiz');
  if (!box) return;
  const TOTAL = 5;
  let questions, index, score, wrong;

  function shuffle(arr) { return arr.slice().sort(() => Math.random() - 0.5); }

  function start() {
    questions = shuffle(WORDS).slice(0, TOTAL);
    index = 0; score = 0; wrong = [];
    show();
  }

  function show() {
    const w = questions[index];
    const options = shuffle([w].concat(shuffle(WORDS.filter(x => x.id !== w.id)).slice(0, 3)));
    box.innerHTML = `
      <div class="quiz__bar" aria-hidden="true"><span style="width:${index / TOTAL * 100}%"></span></div>
      <p class="t-small">${index + 1} / ${TOTAL}</p>
      <div class="card quiz__q">
        <p class="t-eyebrow">이 표현의 뜻은?</p>
        <p class="ko">${w.ko}</p>
        <button class="btn btn--ghost js-listen" type="button">${ICON.play} 듣기</button>
      </div>
      <div class="options">${options.map(o => `<button class="option" type="button" data-id="${o.id}">${o.en}</button>`).join('')}</div>
      <p class="quiz__feedback" aria-live="polite"></p>`;
    box.querySelector('.js-listen').addEventListener('click', () => speak(firstPart(w.ko), firstPart(w.rom)));
    box.querySelectorAll('.option').forEach(btn => btn.addEventListener('click', () => answer(btn, w)));
  }

  function answer(btn, w) {
    const ok = btn.dataset.id === w.id;
    box.querySelectorAll('.option').forEach(b => {
      if (b.dataset.id === w.id) b.classList.add('is-correct');
    });
    if (ok) { score++; box.querySelector('.quiz__feedback').textContent = '정답이에요!'; }
    else {
      btn.classList.add('is-wrong');
      wrong.push(w.id);
      box.querySelector('.quiz__feedback').textContent = '아쉬워요. 정답은 "' + w.en + '"';
    }
    setTimeout(() => {
      index++;
      if (index < TOTAL) show(); else finish();
    }, 1200);
  }

  function finish() {
    const best = Math.max(store.get('sori.best', 0), score);
    store.set('sori.best', best);
    const saved = getSaved();
    wrong.forEach(id => { if (saved.indexOf(id) === -1) saved.push(id); });
    store.set('sori.saved', saved);
    box.innerHTML = `
      <div class="card quiz__result">
        <p class="t-eyebrow">결과</p>
        <strong>${score} / ${TOTAL}</strong>
        <p class="t-body">${wrong.length ? '틀린 표현 ' + wrong.length + '개를 단어장에 담았어요.' : '모두 맞혔어요! 대박!'}</p>
        <div class="hero__cta" style="justify-content:center;margin-top:20px">
          <button class="btn btn--primary" type="button" id="retry">다시 풀기</button>
          <a class="btn btn--ghost" href="mybook.html">단어장 보기</a>
        </div>
      </div>`;
    document.getElementById('retry').addEventListener('click', start);
  }

  start();
}

/* ---------------------------------------------------------
   내 단어장
   --------------------------------------------------------- */
function initBook() {
  const list = document.getElementById('bookList');
  if (!list) return;
  function render() {
    const saved = getSaved().map(wordById).filter(Boolean);
    document.getElementById('statSaved').textContent = saved.length;
    document.getElementById('statBest').textContent = store.get('sori.best', 0) + ' / 5';
    document.getElementById('statValue').textContent = saved.length ? mostValue(saved) : '-';
    document.getElementById('bookEmpty').hidden = saved.length !== 0;
    list.innerHTML = saved.map(w => `
      <li class="card list-item">
        <div><p class="ko">${w.ko}</p><p class="t-small">${w.rom} · ${w.en}</p></div>
        <div class="word-card__actions">
          <button class="icon-btn js-listen" type="button" data-id="${w.id}" aria-label="${w.ko} 발음 듣기">${ICON.play}</button>
          <button class="icon-btn js-remove" type="button" data-id="${w.id}" aria-label="${w.ko} 단어장에서 빼기">${ICON.close}</button>
        </div>
      </li>`).join('');
  }
  function mostValue(words) {
    const n = {};
    words.forEach(w => { n[w.value] = (n[w.value] || 0) + 1; });
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  }
  list.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.classList.contains('js-listen')) { const w = wordById(btn.dataset.id); speak(firstPart(w.ko), firstPart(w.rom)); }
    if (btn.classList.contains('js-remove')) { toggleSave(btn.dataset.id); render(); }
  });
  render();
}

initHome();
initWords();
initSheet();
initCulture();
initQuiz();
initBook();
