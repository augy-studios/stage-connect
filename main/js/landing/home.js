// The homepage (#view-landing): the join bar, the rotating headline, the
// try-it demo, the feature list, the step-by-step tabs, the use cases, the
// section dots and the 3D scene (scene.js), which loads only when the
// homepage is showing and the browser can draw it.

import { playScene, qrSvg, REACTIONS } from './mock.js';
import { useArt } from './art.js';

const view = document.getElementById('view-landing');
const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduce = () => reduceQuery.matches;
const JOINBAR_KEY = 'stageconnect.joinbarHidden';
const LIVE_BASE = 'https://live.stage.uwuapps.org/';
const showing = () => !view.hidden;

// ---- join bar ----

function initJoinBar() {
  const form = document.getElementById('home-joinbar');
  const input = document.getElementById('home-join-input');
  try { if (sessionStorage.getItem(JOINBAR_KEY) === '1') form.hidden = true; } catch { /* kept */ }
  document.getElementById('home-join-close').addEventListener('click', () => {
    form.hidden = true;
    try { sessionStorage.setItem(JOINBAR_KEY, '1'); } catch { /* not kept */ }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const slug = input.value.trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/^live\.stage\.uwuapps\.org\/?/, '').replace(/[/?#].*$/, '');
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) {
      toast(t('home.join.invalid'), 'error');
      input.focus();
      return;
    }
    window.location.href = LIVE_BASE + encodeURIComponent(slug);
  });
}

// ---- headline ----

const heroWords = () => [t('home.hero.word-polls'), t('home.hero.word-questions'), t('home.hero.word-quizzes'), t('home.hero.word-clouds'), t('home.hero.word-reactions')];
let wordIndex = 4;
let wordTimer = 0;

function drawTitle() {
  const title = document.getElementById('home-title');
  const [before, after = ''] = t('home.hero.title', { word: '\u0000' }).split('\u0000');
  const list = heroWords();
  title.textContent = '';
  title.append(before);
  const pill = document.createElement('span');
  pill.className = 'home-pill';
  const word = document.createElement('span');
  word.className = 'home-pill-word';
  word.textContent = list[wordIndex];
  pill.append(word);
  // Punctuation right after the pill stays on its line.
  const stick = (after.match(/^[\s]*[，。、,.!?！？:：;；]+/) || [''])[0];
  const keep = document.createElement('span');
  keep.className = 'home-pill-keep';
  keep.append(pill, stick);
  title.append(keep, after.slice(stick.length));
}

function rotateWords() {
  clearInterval(wordTimer);
  if (reduce()) return;
  wordTimer = setInterval(() => {
    if (!showing() || document.hidden) return;
    const word = document.querySelector('#home-title .home-pill-word');
    if (!word) return;
    wordIndex = (wordIndex + 1) % 5;
    word.classList.remove('is-in');
    word.classList.add('is-out');
    setTimeout(() => {
      word.textContent = heroWords()[wordIndex];
      word.classList.remove('is-out');
      word.classList.add('is-in');
    }, 260);
  }, 2600);
}

// ---- strip ----

const STRIP = [
  ['qr', 'home.strip.qr'], ['smartphone', 'home.strip.no-app'], ['users', 'home.strip.anon'], ['heart', 'home.strip.icons'],
  ['compass', 'home.strip.languages'], ['wifi', 'home.strip.remote'], ['sun', 'home.strip.themes'], ['sparkles', 'home.strip.free'],
];

function drawStrip() {
  const track = document.getElementById('home-strip-track');
  const items = STRIP.map(([ic, key]) => `<span class="strip-item"><span data-icon="${ic}"></span>${escHtml(t(key))}</span>`).join('');
  track.innerHTML = `<div class="strip-run">${items}</div><div class="strip-run">${items}</div>`;
  hydrateIcons(track);
}

// ---- scenes that play while their section is on screen ----

function whenVisible(el, onShow, onHide) {
  if (!('IntersectionObserver' in window)) { onShow(); return; }
  new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting && showing() ? onShow() : onHide()));
  }, { threshold: 0.12 }).observe(el);
}

// A list of choices that plays one at a time, moving on by itself until
// the visitor picks one.
function autoList({ section, items, select, every, onPlay, onStop }) {
  let index = 0;
  let timer = 0;
  let auto = !reduce();
  let on = false;
  const go = (i, byUser) => {
    index = (i + items.length) % items.length;
    if (byUser) auto = false;
    select(index, auto);
    if (on) onPlay(index);
    clearTimeout(timer);
    if (auto && on) timer = setTimeout(() => go(index + 1), every);
  };
  whenVisible(section, () => { if (!on) { on = true; go(index); } }, () => { on = false; clearTimeout(timer); onStop(); });
  return {
    go: (i) => go(i, true),
    get index() { return index; },
    redraw: () => { if (on) go(index); else select(index, auto); },
    toggle() { auto = !auto; go(index); return auto; },
    get auto() { return auto; },
  };
}

let tryScene = null;
let accScene = null;
let heroScene = null;

function initTry() {
  const section = document.getElementById('home-try');
  const cards = [...document.querySelectorAll('#home-try-cards .try-card')];
  const screen = document.getElementById('try-screen');
  const phone = document.getElementById('try-phone');
  screen.setAttribute('aria-hidden', 'true');
  const list = autoList({
    section, items: cards, every: 9000,
    select(i, auto) {
      cards.forEach((c, j) => {
        c.setAttribute('aria-selected', String(i === j));
        c.tabIndex = i === j ? 0 : -1;
        c.classList.toggle('is-auto', auto && i === j);
      });
    },
    onPlay(i) { if (tryScene) tryScene.stop(); tryScene = playScene(cards[i].dataset.scene, screen, phone, { reduce: reduce() }); },
    onStop() { if (tryScene) tryScene.stop(); },
  });
  cards.forEach((c, i) => c.addEventListener('click', () => list.go(i)));
  section.querySelector('.home-try-cards').addEventListener('keydown', (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    list.go(list.index + d);
    cards[list.index].focus();
  });
  phone.addEventListener('pointerdown', () => { if (list.auto) list.go(list.index); });
  return list;
}

function initAccordion() {
  const section = document.getElementById('home-features');
  const items = [...document.querySelectorAll('#home-acc .acc-item')];
  const screen = document.getElementById('acc-screen');
  items.forEach((item, i) => {
    const btn = item.querySelector('.acc-btn');
    const panel = item.querySelector('.acc-panel');
    btn.id = `acc-btn-${i}`;
    panel.id = `acc-panel-${i}`;
    btn.setAttribute('aria-controls', panel.id);
    panel.setAttribute('aria-labelledby', btn.id);
  });
  const list = autoList({
    section, items, every: 7000,
    select(i, auto) {
      items.forEach((item, j) => {
        item.classList.toggle('is-open', i === j);
        item.classList.toggle('is-auto', auto && i === j);
        item.querySelector('.acc-btn').setAttribute('aria-expanded', String(i === j));
      });
    },
    onPlay(i) { if (accScene) accScene.stop(); accScene = playScene(items[i].dataset.scene, screen, null, { reduce: reduce() }); },
    onStop() { if (accScene) accScene.stop(); },
  });
  items.forEach((item, i) => item.querySelector('.acc-btn').addEventListener('click', () => list.go(i)));
  return list;
}

// ---- presenter and audience steps ----

function waysVisual(side, step) {
  const stage = escHtml(t('landing.demo-stage'));
  const phone = (body) => `<div class="device-phone wv-phone"><div class="mp-wrap"><div class="mp-notch"></div><div class="mp-body">${body}</div></div></div>`;
  if (side === 'presenter') {
    if (step === 0) {
      const chips = ['poll', 'qa', 'reaction', 'quiz'].map((f, i) => `<span class="wv-chip" style="--d:${i}"><span data-icon="${f}"></span>${escHtml(t(`feature.${f}`))}<span class="wv-tick" data-icon="check"></span></span>`).join('');
      return `<div class="wv-window"><div class="wv-window-bar"><i></i><i></i><i></i><span>${escHtml(t('create.title'))}</span></div>
        <div class="wv-window-body"><span class="wv-label">${escHtml(t('create.stage-title'))}</span><span class="wv-input"><span class="wv-typed" style="--n:${t('landing.demo-stage').length}">${stage}</span></span>
        <span class="wv-label">${escHtml(t('create.features'))}</span><div class="wv-chips">${chips}</div>
        <span class="wv-cta"><span data-icon="plus"></span>${escHtml(t('create.confirm'))}</span></div></div>`;
    }
    if (step === 1) {
      return `<div class="wv-live"><span class="wv-slug"><span>live.stage.uwuapps.org/</span><b>all-hands</b></span>
        <div class="wv-qr-wrap">${qrSvg()}<span class="wv-live-badge"><span class="ms-live-dot"></span>${escHtml(t('common.live'))}</span></div>
        <span class="wv-cta wv-cta-pulse"><span data-icon="play-circle"></span>${escHtml(t('publish.confirm'))}</span></div>`;
    }
    const bars = [72, 48, 30].map((w, i) => `<span class="wv-bar" style="--w:${w}%;--d:${i}"></span>`).join('');
    const remote = ['poll', 'qa', 'quiz'].map((f, i) => `<span class="wv-remote-btn" style="--d:${i}"><span data-icon="${f}"></span>${escHtml(t(`feature.${f}`))}</span>`).join('');
    return `<div class="wv-engage"><div class="wv-laptop"><div class="wv-laptop-screen"><span class="wv-laptop-title">${stage}</span>${bars}</div><div class="wv-laptop-base"></div></div>
      ${phone(`<p class="mp-q">${escHtml(t('home.ways.remote'))}</p><div class="wv-remote">${remote}</div>`)}</div>`;
  }
  if (step === 0) {
    return `<div class="wv-scan">${phone(`<div class="wv-camera"><span class="wv-corner"></span><span class="wv-corner"></span><span class="wv-corner"></span><span class="wv-corner"></span>${qrSvg()}<span class="wv-scanline"></span></div>
      <span class="wv-found"><span data-icon="check"></span>live.stage.uwuapps.org/all-hands</span>`)}</div>`;
  }
  if (step === 1) {
    return `<div class="wv-name">${phone(`<p class="mp-stage-big">${stage}</p><p class="mp-q">${escHtml(t('home.ways.name-q'))}</p>
      <span class="mp-input"><span class="wv-typed" style="--n:8">Wei Ling</span></span>
      <span class="mp-cta">${escHtml(t('home.join.go'))}</span><span class="mp-hint">${escHtml(t('home.ways.anon'))}</span>`)}</div>`;
  }
  const opts = [1, 2, 3].map((i) => `<span class="mp-opt${i === 2 ? ' is-picked wv-pick' : ''}">${escHtml(t(`home.demo.poll-${i}`))}</span>`).join('');
  const floats = REACTIONS.map((r, i) => `<span class="wv-float tone-${i}" style="--d:${i}">${icon(r)}</span>`).join('');
  return `<div class="wv-join">${phone(`<p class="mp-q">${escHtml(t('home.demo.poll-q'))}</p><div class="mp-options">${opts}</div>`)}<div class="wv-floats">${floats}</div></div>`;
}

function initWays() {
  const section = document.getElementById('home-ways');
  const tabs = [...section.querySelectorAll('.ways-tab')];
  const panel = document.getElementById('ways-panel');
  const visual = document.getElementById('ways-visual');
  const playBtn = document.getElementById('ways-play');
  let side = 'presenter';
  let step = 0;
  let playing = !reduce();
  let on = false;
  let timer = 0;
  const lists = () => [...section.querySelectorAll('.ways-list')];
  const draw = () => {
    tabs.forEach((tab) => {
      const sel = tab.dataset.side === side;
      tab.setAttribute('aria-selected', String(sel));
      tab.tabIndex = sel ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `ways-tab-${side}`);
    lists().forEach((ol) => {
      ol.hidden = ol.dataset.side !== side;
      [...ol.children].forEach((li, i) => {
        li.classList.toggle('is-current', i === step);
        li.classList.toggle('is-auto', playing && i === step);
        li.querySelector('button').setAttribute('aria-current', i === step ? 'step' : 'false');
      });
    });
    visual.innerHTML = waysVisual(side, step);
    visual.dataset.step = `${side}-${step}`;
    hydrateIcons(visual);
    playBtn.innerHTML = `<span data-icon="${playing ? 'pause' : 'play'}"></span>`;
    const label = t(playing ? 'home.ways.pause' : 'home.ways.play');
    playBtn.setAttribute('aria-label', label);
    playBtn.title = label;
    hydrateIcons(playBtn);
  };
  const schedule = () => {
    clearTimeout(timer);
    if (!playing || !on) return;
    timer = setTimeout(() => {
      step++;
      if (step > 2) { step = 0; side = side === 'presenter' ? 'audience' : 'presenter'; }
      draw();
      schedule();
    }, 5200);
  };
  const go = (s, st) => { side = s; step = st; draw(); schedule(); };
  tabs.forEach((tab) => tab.addEventListener('click', () => go(tab.dataset.side, 0)));
  section.querySelector('.ways-tabs').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    go(side === 'presenter' ? 'audience' : 'presenter', 0);
    tabs.find((tab) => tab.dataset.side === side).focus();
  });
  lists().forEach((ol) => [...ol.children].forEach((li, i) => li.querySelector('button').addEventListener('click', () => go(side, i))));
  document.getElementById('ways-prev').addEventListener('click', () => go(side, (step + 2) % 3));
  document.getElementById('ways-next').addEventListener('click', () => go(side, (step + 1) % 3));
  playBtn.addEventListener('click', () => { playing = !playing; draw(); schedule(); });
  whenVisible(section, () => { if (!on) { on = true; draw(); schedule(); } }, () => { on = false; clearTimeout(timer); });
  draw();
  return { redraw: draw };
}

// ---- use cases ----

function initUses() {
  const track = document.getElementById('uses-track');
  track.querySelectorAll('.use-art').forEach((el) => { el.innerHTML = useArt(el.dataset.art); });
  const move = (d) => {
    const card = track.querySelector('.use-card');
    const rtl = document.documentElement.dir === 'rtl' ? -1 : 1;
    track.scrollBy({ left: d * rtl * (card.offsetWidth + 20), behavior: reduce() ? 'auto' : 'smooth' });
  };
  document.getElementById('uses-prev').addEventListener('click', () => move(-1));
  document.getElementById('uses-next').addEventListener('click', () => move(1));
}

// ---- section dots, shine and reveal ----

function initDots() {
  const nav = document.querySelector('.home-dots');
  const links = [...nav.querySelectorAll('a')];
  const items = links.map((link) => ({ link, section: document.getElementById(link.getAttribute('href').slice(1)) }));
  let ticking = false;
  const update = () => {
    ticking = false;
    if (!showing()) return;
    const mid = window.innerHeight * 0.5;
    let current = 0;
    items.forEach((it, i) => { if (it.section.getBoundingClientRect().top <= mid) current = i; });
    items.forEach((it, i) => {
      it.link.classList.toggle('is-past', i < current);
      it.link.classList.toggle('is-current', i === current);
      if (i === current) it.link.setAttribute('aria-current', 'true');
      else it.link.removeAttribute('aria-current');
    });
    // The track fills to the current dot, and part way to the next.
    const a = items[current].section.getBoundingClientRect().top;
    const next = items[current + 1];
    const b = next ? next.section.getBoundingClientRect().top : a + 1;
    const part = next ? Math.min(1, Math.max(0, (mid - a) / (b - a))) : 0;
    nav.style.setProperty('--fill', String((current + part) / (items.length - 1)));
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('pagechange', onScroll);
  links.forEach((link, i) => link.addEventListener('click', (e) => {
    e.preventDefault();
    const top = items[i].section.getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: i === 0 ? 0 : top, behavior: reduce() ? 'auto' : 'smooth' });
  }));
  update();
}

function initShine() {
  const cards = () => [...view.querySelectorAll('.liquid, .use-card, .try-card')];
  if (reduce()) { cards().forEach((c) => c.style.setProperty('--shine', '0.35')); return; }
  let ticking = false;
  const update = () => {
    ticking = false;
    if (!showing()) return;
    const h = window.innerHeight;
    for (const card of cards()) {
      const r = card.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h) continue;
      card.style.setProperty('--shine', (Math.min(1, Math.max(0, (r.top + r.height / 2) / h))).toFixed(3));
    }
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

function initReveal() {
  const els = view.querySelectorAll('.home-head, .try-card, .acc-item, .ways-step, .use-card, .start-card, .start-link, .home-acc-stage, .ways-visual, .home-try-devices');
  if (reduce() || !('IntersectionObserver' in window)) return;
  els.forEach((el, i) => { el.classList.add('home-reveal'); el.style.setProperty('--rd', `${(i % 6) * 60}ms`); });
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  els.forEach((el) => io.observe(el));
}

// ---- 3D scene, or its stand-in ----

let scene = null;
let sceneTried = false;

function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function showFallback() {
  document.documentElement.classList.remove('home-scene-on');
  const box = document.getElementById('home-stage-fallback');
  if (!box.firstChild) box.innerHTML = '<div class="device-screen"></div><div class="device-phone"></div>';
  document.getElementById('home-stage').inert = true;
  if (heroScene) heroScene.stop();
  heroScene = playScene('poll', box.querySelector('.device-screen'), box.querySelector('.device-phone'), { reduce: reduce() });
}

async function startScene() {
  if (scene) { scene.resume(); return; }
  if (sceneTried) return;
  sceneTried = true;
  if (reduce() || !webglOk()) { showFallback(); return; }
  try {
    const mod = await import('./scene.js');
    scene = await mod.startScene({
      canvas: document.getElementById('home-scene'),
      stage: document.getElementById('home-stage'),
      root: view,
      burst: document.querySelector('.start-card'),
      onFail: () => { scene = null; showFallback(); },
    });
    document.documentElement.classList.add('home-scene-on');
    if (heroScene) { heroScene.stop(); heroScene = null; }
    if (!showing()) scene.pause();
  } catch (error) {
    console.warn('3D scene unavailable', error);
    scene = null;
    showFallback();
  }
}

function onPageChange() {
  if (showing()) {
    startScene();
  } else if (scene) {
    scene.pause();
  }
}

// ---- start ----

let tryList;
let accList;
let ways;

function redraw() {
  drawTitle();
  drawStrip();
  if (tryList) tryList.redraw();
  if (accList) accList.redraw();
  if (ways) ways.redraw();
  if (heroScene) showFallback();
  if (scene) scene.relabel();
}

function init() {
  initJoinBar();
  drawTitle();
  rotateWords();
  drawStrip();
  // Until the scene starts (or when it can't), the stand-in plays.
  showFallback();
  tryList = initTry();
  accList = initAccordion();
  ways = initWays();
  initUses();
  initDots();
  initShine();
  initReveal();
  window.addEventListener('pagechange', onPageChange);
  window.addEventListener('i18n:change', redraw);
  reduceQuery.addEventListener?.('change', () => { rotateWords(); });
  document.addEventListener('visibilitychange', () => {
    if (!scene) return;
    if (document.hidden) scene.pause();
    else if (showing()) scene.resume();
  });
  onPageChange();
}

init();
