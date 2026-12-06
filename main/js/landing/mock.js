// The homepage's pretend live sessions: a big screen and, for the try-it
// demo, an audience phone. Each scene plays a short loop with made-up votes,
// and the phone's buttons are real, so a visitor can join in.
//
// With reduced motion a scene draws once, at its end, and stays still.

const NAMES = ['Wei Ling', 'Arjun', 'Nurul', 'Mei', 'Ravi', 'Siti', 'Jun', 'Priya'];
const REACTIONS = ['heart', 'fire', 'clap', 'wow', 'laugh'];
const SHAPES = ['triangle', 'diamond', 'circle', 'square'];

const esc = (s) => escHtml(s);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const weighted = (weights) => {
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
};
const words = (key) => t(key).split(/[,，、]/).map((w) => w.trim()).filter(Boolean);

// A made-up QR code: real finder squares, seeded noise in between. It is a
// picture of a QR code, not one that scans.
export function qrMatrix(size = 25, seed = 11) {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const m = Array.from({ length: size }, () => Array.from({ length: size }, () => rand() > 0.52));
  const finder = (x0, y0) => {
    for (let y = -1; y <= 7; y++) {
      for (let x = -1; x <= 7; x++) {
        const xx = x0 + x;
        const yy = y0 + y;
        if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
        const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
        m[yy][xx] = x >= 0 && y >= 0 && x <= 6 && y <= 6 && ring !== 2;
      }
    }
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);
  return m;
}

export function qrSvg(matrix = qrMatrix()) {
  const n = matrix.length;
  let d = '';
  matrix.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x} ${y}h1v1h-1z`; }));
  return `<svg class="mock-qr" viewBox="-1 -1 ${n + 2} ${n + 2}" aria-hidden="true"><rect x="-1" y="-1" width="${n + 2}" height="${n + 2}" fill="#fff"/><path d="${d}" fill="#121815"/></svg>`;
}

function shapeSvg(kind) {
  const paths = {
    triangle: '<path d="M12 4l9 16H3z"/>',
    diamond: '<path d="M12 3l9 9-9 9-9-9z"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    square: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
  };
  return `<svg viewBox="0 0 24 24" class="quiz-shape" aria-hidden="true" fill="currentColor">${paths[kind]}</svg>`;
}

function frameScreen(el, url) {
  el.innerHTML = `<div class="ms-wrap">
    <div class="ms-bar"><span class="ms-stage">${esc(t('landing.demo-stage'))}</span><span class="ms-live"><span class="ms-live-dot"></span>${esc(t('common.live'))}</span></div>
    <div class="ms-body"></div>
    <div class="ms-foot"><span class="ms-url">live.stage.uwuapps.org/${esc(url)}</span><span class="ms-count"></span></div></div>`;
  return { body: el.querySelector('.ms-body'), count: el.querySelector('.ms-count') };
}

function framePhone(el) {
  el.innerHTML = `<div class="mp-wrap"><div class="mp-notch"></div><div class="mp-top"><span class="mp-stage">${esc(t('landing.demo-stage'))}</span></div><div class="mp-body"></div><p class="mp-note" aria-live="polite"></p></div>`;
  return { body: el.querySelector('.mp-body'), note: el.querySelector('.mp-note') };
}

// Timers for one run of a scene, all cleared by stop().
function clock(reduce) {
  const timers = new Set();
  return {
    reduce,
    every(ms, fn, times = 60) {
      if (reduce) { for (let i = 0; i < times; i++) fn(); return; }
      const id = setInterval(fn, ms);
      timers.add(() => clearInterval(id));
    },
    after(ms, fn) {
      if (reduce) { fn(); return; }
      const id = setTimeout(fn, ms);
      timers.add(() => clearTimeout(id));
    },
    // Start the loop again later; never with reduced motion.
    again(ms, fn) {
      if (reduce) return;
      const id = setTimeout(fn, ms);
      timers.add(() => clearTimeout(id));
    },
    stop() { timers.forEach((f) => f()); timers.clear(); },
  };
}

function note(phone, text) {
  if (!phone) return;
  phone.note.textContent = text;
  phone.note.classList.remove('is-on');
  void phone.note.offsetWidth;
  phone.note.classList.toggle('is-on', !!text);
}

// ---- scenes ----

function poll(c, screen, phone) {
  const options = [1, 2, 3, 4].map((i) => t(`home.demo.poll-${i}`));
  const counts = [0, 0, 0, 0];
  const weights = [0.36, 0.3, 0.21, 0.13];
  screen.body.innerHTML = `<p class="ms-q">${esc(t('home.demo.poll-q'))}</p><div class="ms-bars">${options.map((o) => `
    <div class="ms-bar-row"><span class="ms-bar-label">${esc(o)}</span><span class="ms-bar-track"><span class="ms-bar-fill"></span></span><span class="ms-bar-pct">0%</span></div>`).join('')}</div>`;
  const fills = [...screen.body.querySelectorAll('.ms-bar-fill')];
  const pcts = [...screen.body.querySelectorAll('.ms-bar-pct')];
  const draw = () => {
    const total = counts.reduce((a, b) => a + b, 0);
    counts.forEach((n, i) => {
      const p = total ? Math.round((n / total) * 100) : 0;
      fills[i].style.width = `${p}%`;
      pcts[i].textContent = `${p}%`;
    });
    screen.count.textContent = t('home.demo.votes', { count: total });
  };
  let mine = -1;
  const vote = (i) => {
    if (mine >= 0) return;
    mine = i;
    counts[i]++;
    phoneBtns.forEach((b, j) => { b.classList.toggle('is-picked', j === i); b.setAttribute('aria-pressed', String(j === i)); });
    note(phone, t('home.demo.sent'));
    draw();
  };
  let phoneBtns = [];
  if (phone) {
    phone.body.innerHTML = `<p class="mp-q">${esc(t('home.demo.poll-q'))}</p><div class="mp-options">${options.map((o, i) => `<button type="button" class="mp-opt" data-i="${i}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`;
    phoneBtns = [...phone.body.querySelectorAll('.mp-opt')];
    phoneBtns.forEach((b) => b.addEventListener('click', () => vote(Number(b.dataset.i))));
    c.after(1600, () => vote(1));
  }
  draw();
  c.every(240, () => {
    if (counts.reduce((a, b) => a + b, 0) >= 140) return;
    counts[weighted(weights)] += 1 + Math.floor(Math.random() * 2);
    draw();
  });
}

function wordcloud(c, screen, phone) {
  const list = words('home.demo.cloud-words');
  const counts = new Map();
  let fresh = '';
  screen.body.innerHTML = `<p class="ms-q">${esc(t('home.demo.cloud-q'))}</p><div class="ms-cloud"></div>`;
  const cloud = screen.body.querySelector('.ms-cloud');
  const draw = () => {
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const placed = [];
    sorted.forEach((entry, i) => (i % 2 ? placed.push(entry) : placed.unshift(entry)));
    cloud.innerHTML = placed.map(([w, n]) => {
      const size = Math.min(2.5, 0.78 + n * 0.2);
      const tone = (list.indexOf(w) % 5 + 5) % 5;
      return `<span class="ms-word tone-${tone}${w === fresh ? ' is-new' : ''}" style="font-size:${size.toFixed(2)}rem">${esc(w)}</span>`;
    }).join('');
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    screen.count.textContent = t('home.demo.responses', { count: total });
  };
  const add = (w, n = 1) => {
    counts.set(w, (counts.get(w) || 0) + n);
    fresh = w;
    draw();
  };
  if (phone) {
    phone.body.innerHTML = `<p class="mp-q">${esc(t('home.demo.cloud-q'))}</p>
      <form class="mp-field"><input type="text" maxlength="20" aria-label="${esc(t('home.demo.cloud-q'))}" placeholder="${esc(t('home.demo.cloud-placeholder'))}"><button type="submit" class="mp-send">${esc(t('home.demo.send'))}</button></form>`;
    const form = phone.body.querySelector('form');
    const input = form.querySelector('input');
    let typing = true;
    input.addEventListener('focus', () => { typing = false; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const w = input.value.trim().slice(0, 20);
      if (!w) return;
      add(w, 3);
      input.value = '';
      note(phone, t('home.demo.sent'));
    });
    const target = list[2] || list[0];
    let i = 0;
    c.after(900, () => c.every(140, () => {
      if (!typing) return;
      if (i < target.length) { input.value = target.slice(0, ++i); return; }
      if (i === target.length) { i++; add(target, 4); input.value = ''; note(phone, t('home.demo.sent')); }
    }, target.length + 1));
  }
  c.every(420, () => {
    if ([...counts.values()].reduce((a, b) => a + b, 0) > 60) return;
    add(list[Math.min(list.length - 1, Math.floor(Math.random() ** 1.8 * list.length))]);
  }, 40);
}

function qa(c, screen, phone) {
  const items = [1, 2, 3].map((i, n) => ({ text: t(`home.demo.qa-${i}`), votes: [9, 6, 3][n] }));
  const extra = { text: t('home.demo.qa-new'), votes: 0, mine: true };
  screen.body.innerHTML = '<div class="ms-qa"></div>';
  const box = screen.body.querySelector('.ms-qa');
  const nodes = new Map();
  const draw = () => {
    const sorted = [...items].sort((a, b) => b.votes - a.votes);
    box.style.setProperty('--rows', String(sorted.length));
    sorted.forEach((it, i) => {
      let node = nodes.get(it);
      if (!node) {
        node = document.createElement('div');
        node.className = `ms-qa-item${it.mine ? ' is-new' : ''}`;
        node.innerHTML = '<span class="ms-qa-votes"><span class="ms-qa-up">&#9650;</span><b></b></span><span class="ms-qa-text"></span>';
        node.querySelector('.ms-qa-text').textContent = it.text;
        box.appendChild(node);
        nodes.set(it, node);
      }
      node.style.setProperty('--i', String(i));
      node.querySelector('b').textContent = formatNumber(it.votes);
      node.classList.toggle('is-top', i === 0);
    });
    screen.count.textContent = t('home.demo.questions', { count: items.length });
  };
  draw();
  const send = () => {
    if (items.includes(extra)) return;
    extra.votes = 1;
    items.push(extra);
    note(phone, t('home.demo.sent'));
    draw();
  };
  if (phone) {
    phone.body.innerHTML = `<p class="mp-q">${esc(t('home.demo.qa-ask'))}</p>
      <div class="mp-field mp-field-tall"><span class="mp-typed"></span><button type="button" class="mp-send">${esc(t('home.demo.send'))}</button></div>
      <ul class="mp-qa">${items.slice(0, 2).map((it, i) => `<li><button type="button" class="mp-up" data-i="${i}" aria-pressed="false" aria-label="${esc(t('home.demo.upvote'))}">&#9650;</button><span>${esc(it.text)}</span></li>`).join('')}</ul>`;
    const typed = phone.body.querySelector('.mp-typed');
    phone.body.querySelector('.mp-send').addEventListener('click', () => { typed.textContent = extra.text; send(); });
    phone.body.querySelectorAll('.mp-up').forEach((b) => b.addEventListener('click', () => {
      if (b.classList.contains('is-picked')) return;
      b.classList.add('is-picked');
      b.setAttribute('aria-pressed', 'true');
      items[Number(b.dataset.i)].votes++;
      draw();
    }));
    let i = 0;
    c.after(1200, () => c.every(55, () => {
      if (i <= extra.text.length) typed.textContent = extra.text.slice(0, i++);
      else if (i++ === extra.text.length + 1) send();
    }, extra.text.length + 2));
  } else {
    c.after(2400, send);
  }
  c.every(380, () => {
    const pool = items.includes(extra) ? [...items, extra, extra] : items;
    const it = pick(pool);
    if (it.votes < 30) it.votes++;
    draw();
  }, 50);
}

function quiz(c, screen, phone) {
  const answers = [1, 2, 3, 4].map((i) => t(`home.demo.quiz-${i}`));
  const correct = 1;
  let left = 8;
  let answered = 0;
  let mine = -1;
  screen.body.innerHTML = `<div class="ms-quiz-top"><p class="ms-q">${esc(t('home.demo.quiz-q'))}</p><span class="ms-timer" style="--p:1"><b>${left}</b></span></div>
    <div class="ms-tiles">${answers.map((a, i) => `<span class="ms-tile tone-${i}">${shapeSvg(SHAPES[i])}<span>${esc(a)}</span></span>`).join('')}</div>`;
  const timer = screen.body.querySelector('.ms-timer');
  const tiles = [...screen.body.querySelectorAll('.ms-tile')];
  const drawCount = () => { screen.count.textContent = t('home.demo.answered', { count: answered }); };
  drawCount();
  let phoneBtns = [];
  const choose = (i) => {
    if (mine >= 0 || left <= 0) return;
    mine = i;
    phoneBtns.forEach((b, j) => { b.classList.toggle('is-picked', j === i); b.setAttribute('aria-pressed', String(j === i)); });
    note(phone, t('home.demo.locked'));
  };
  if (phone) {
    phone.body.innerHTML = `<div class="mp-tiles">${answers.map((a, i) => `<button type="button" class="mp-tile tone-${i}" data-i="${i}" aria-pressed="false">${shapeSvg(SHAPES[i])}<span>${esc(a)}</span></button>`).join('')}</div>`;
    phoneBtns = [...phone.body.querySelectorAll('.mp-tile')];
    phoneBtns.forEach((b) => b.addEventListener('click', () => choose(Number(b.dataset.i))));
    c.after(2600, () => choose(correct));
  }
  const reveal = () => {
    tiles.forEach((tile, i) => tile.classList.add(i === correct ? 'is-right' : 'is-wrong'));
    if (phone) {
      phoneBtns.forEach((b, i) => b.classList.add(i === correct ? 'is-right' : 'is-wrong'));
      note(phone, mine === correct ? t('home.demo.correct', { points: 850 }) : t('home.demo.wrong'));
    }
    c.after(1800, () => {
      const board = [[NAMES[0], 2450], [NAMES[1], 2210], [NAMES[2], 1980]];
      screen.body.innerHTML = `<p class="ms-q">${esc(t('home.demo.leaderboard'))}</p><ol class="ms-board">${board.map(([n, p], i) => `
        <li style="--d:${i}"><span class="ms-board-rank">${i + 1}</span><span class="ms-board-name">${esc(n)}</span><span class="ms-board-bar"><span style="width:${Math.round((p / 2450) * 100)}%"></span></span><b>${formatNumber(p)}</b></li>`).join('')}</ol>`;
    });
  };
  c.every(1000, () => {
    if (left <= 0) return;
    left--;
    answered = Math.min(96, answered + 8 + Math.floor(Math.random() * 10));
    timer.querySelector('b').textContent = String(left);
    timer.style.setProperty('--p', String(left / 8));
    drawCount();
    if (left === 0) reveal();
  }, 8);
  c.every(300, () => { if (left > 0) { answered = Math.min(96, answered + 1); drawCount(); } });
}

function reaction(c, screen, phone) {
  const counts = [12, 8, 6, 3, 5];
  screen.body.innerHTML = `<p class="ms-q">${esc(t('home.demo.react-q'))}</p><div class="ms-float"></div>
    <div class="ms-react-row">${REACTIONS.map((r, i) => `<span class="ms-react tone-${i}"><span class="ms-react-icon">${icon(r)}</span><b>0</b></span>`).join('')}</div>`;
  const zone = screen.body.querySelector('.ms-float');
  const nums = [...screen.body.querySelectorAll('.ms-react b')];
  const draw = () => {
    counts.forEach((n, i) => { nums[i].textContent = formatNumber(n); });
    screen.count.textContent = t('home.demo.reactions', { count: counts.reduce((a, b) => a + b, 0) });
  };
  const fly = (i, big) => {
    counts[i]++;
    draw();
    if (c.reduce) return;
    const el = document.createElement('span');
    el.className = `ms-fly tone-${i}${big ? ' is-big' : ''}`;
    el.innerHTML = icon(REACTIONS[i]);
    el.style.left = `${8 + Math.random() * 84}%`;
    el.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 60)}px`);
    zone.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  };
  draw();
  if (phone) {
    phone.body.innerHTML = `<p class="mp-q">${esc(t('home.demo.react-hint'))}</p><div class="mp-reacts">${REACTIONS.map((r, i) => `<button type="button" class="mp-react tone-${i}" data-i="${i}" aria-label="${esc(reactionLabel(r))}">${icon(r)}</button>`).join('')}</div>`;
    phone.body.querySelectorAll('.mp-react').forEach((b) => b.addEventListener('click', () => {
      fly(Number(b.dataset.i), true);
      b.classList.remove('is-tap');
      void b.offsetWidth;
      b.classList.add('is-tap');
    }));
  }
  c.every(320, () => { if (Math.random() < 0.8) fly(weighted([5, 4, 3, 1, 2])); }, 0);
}

function survey(c, screen) {
  const targets = [8.4, 6.8, 9.1];
  const values = [5, 5, 5];
  let responses = 0;
  screen.body.innerHTML = `<p class="ms-q">${esc(t('home.demo.survey-q'))}</p><div class="ms-rates">${[1, 2, 3].map((i, n) => `
    <div class="ms-rate tone-${n}"><span class="ms-rate-label">${esc(t(`home.demo.survey-${i}`))}</span><span class="ms-rate-track"><span class="ms-rate-fill"></span><span class="ms-rate-dot"><b>5.0</b></span></span></div>`).join('')}
    <div class="ms-rate-scale"><span>${esc(t('home.demo.survey-low'))}</span><span>${esc(t('home.demo.survey-high'))}</span></div></div>`;
  const rows = [...screen.body.querySelectorAll('.ms-rate')];
  const draw = () => {
    rows.forEach((row, i) => {
      row.style.setProperty('--v', String(values[i] / 10));
      row.querySelector('b').textContent = values[i].toFixed(1);
    });
    screen.count.textContent = t('home.demo.responses', { count: responses });
  };
  draw();
  c.every(260, () => {
    responses = Math.min(64, responses + 1);
    values.forEach((v, i) => { values[i] = Math.round((v + (targets[i] - v) * 0.12 + (Math.random() - 0.5) * 0.3) * 10) / 10; });
    draw();
  }, 40);
}

function chat(c, screen) {
  const lines = [1, 2, 3, 4, 5].map((i) => t(`home.demo.chat-${i}`));
  let n = 0;
  screen.body.innerHTML = '<ul class="ms-chat"></ul>';
  const list = screen.body.querySelector('.ms-chat');
  const add = () => {
    const name = NAMES[n % NAMES.length];
    const li = document.createElement('li');
    li.innerHTML = `<span class="ms-avatar tone-${n % 5}">${esc(name.charAt(0))}</span><span class="ms-chat-msg"><b>${esc(name)}</b><span></span></span>`;
    li.querySelector('.ms-chat-msg span').textContent = lines[n % lines.length];
    list.appendChild(li);
    while (list.children.length > 4) list.firstElementChild.remove();
    n++;
    screen.count.textContent = t('home.demo.messages', { count: n + 20 });
  };
  add();
  c.every(1300, add, 4);
}

function comment(c, screen) {
  const posts = [1, 2, 3].map((i, n) => ({ text: t(`home.demo.comment-${i}`), name: NAMES[n + 3], votes: [14, 9, 5][n] }));
  screen.body.innerHTML = `<ul class="ms-posts">${posts.map((p, i) => `
    <li class="${i === 0 ? 'is-pinned' : ''}"><span class="ms-avatar tone-${i + 2}">${esc(p.name.charAt(0))}</span><span class="ms-post-body"><span class="ms-post-head"><b>${esc(p.name)}</b>${i === 0 ? `<span class="ms-pin">${esc(t('home.demo.pinned'))}</span>` : ''}</span><span class="ms-post-text"></span></span><span class="ms-post-votes"><span class="ms-post-heart">${icon('heart')}</span><b>0</b></span></li>`).join('')}</ul>`;
  const items = [...screen.body.querySelectorAll('.ms-posts li')];
  items.forEach((li, i) => { li.querySelector('.ms-post-text').textContent = posts[i].text; });
  const draw = () => {
    items.forEach((li, i) => { li.querySelector('.ms-post-votes b').textContent = formatNumber(posts[i].votes); });
    screen.count.textContent = t('home.demo.comments', { count: posts.length + 12 });
  };
  draw();
  c.every(700, () => {
    const i = weighted([3, 2, 2]);
    posts[i].votes++;
    draw();
    const heart = items[i].querySelector('.ms-post-votes');
    heart.classList.remove('is-bump');
    void heart.offsetWidth;
    heart.classList.add('is-bump');
  }, 10);
}

const SCENES = { poll, wordcloud, qa, quiz, reaction, survey, chat, comment };
const URLS = { poll: 'lunch-poll', wordcloud: 'all-hands', qa: 'town-hall', quiz: 'trivia-night', reaction: 'keynote', survey: 'workshop', chat: 'all-hands', comment: 'all-hands' };
const LOOP = { poll: 9000, wordcloud: 11000, qa: 14000, quiz: 14000, reaction: 0, survey: 12000, chat: 0, comment: 0 };

// Play a scene on a screen (and a phone, if given). Loops until stopped.
export function playScene(kind, screenEl, phoneEl, { reduce = false } = {}) {
  let c = null;
  const run = () => {
    if (c) c.stop();
    c = clock(reduce);
    const screen = frameScreen(screenEl, URLS[kind]);
    const phone = phoneEl ? framePhone(phoneEl) : null;
    screenEl.dataset.scene = kind;
    SCENES[kind](c, screen, phone);
    if (LOOP[kind]) c.again(LOOP[kind], run);
  };
  run();
  return { stop: () => c && c.stop() };
}

export { NAMES, REACTIONS };
