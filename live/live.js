const MAIN_API = 'https://stage.uwuapps.org';

const state = {
    stage: null,
    slug: null,
    playerName: '',
    playerToken: null,
    votedPolls: {},
    votedQA: {},
    votedComments: {},
    answeredQuiz: {},
    answeredSurveys: {},
    activeTab: null,
    page: null, // 'join', 'live' or 'notfound', for the tours
    reactions: { counts: {}, set: [], extras: [], allowAudience: false }
};

const FEATURE_META = {
    poll: { icon: 'poll' },
    wordcloud: { icon: 'wordcloud' },
    qa: { icon: 'qa' },
    quiz: { icon: 'quiz' },
    survey: { icon: 'survey' },
    reaction: { icon: 'reaction' },
    chat: { icon: 'chat' },
    comment: { icon: 'comment' }
};

// ───── INIT ─────
document.addEventListener('DOMContentLoaded', () => {
    state.playerToken = getOrCreateToken();
    state.slug = getSlug();
    Tray.init();

    if (!state.slug) {
        window.location.href = '/';
        return;
    }

    document.getElementById('tourBtn').addEventListener('click', openTourPicks);
    window.addEventListener('i18n:change', redrawForLanguage);
    loadStage(state.slug);
});

function getSlug() {
    const path = window.location.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
    return path || null;
}

function getOrCreateToken() {
    let tok = localStorage.getItem('sc-live-token');
    if (!tok) {
        tok = Array.from(crypto.getRandomValues(new Uint8Array(24))).map(b => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem('sc-live-token', tok);
    }
    return tok;
}

function setPage(page) {
    state.page = page;
    window.dispatchEvent(new Event('pagechange'));
}

// ───── LOAD STAGE ─────
async function loadStage(slug) {
    try {
        const res = await fetch(`/api/stage/${encodeURIComponent(slug)}`);
        const data = await res.json();
        if (!data.stage) {
            showNotFound();
            return;
        }
        state.stage = data.stage;
        document.getElementById('stage-title-display').textContent = data.stage.title;
        document.title = `${data.stage.title} | ${t('app.name-live')}`;
        initTours();

        // Name prompt, with last time's name filled in.
        const prompt = document.getElementById('name-prompt');
        const input = document.getElementById('name-input');
        document.getElementById('name-prompt-title').textContent = data.stage.title;
        input.value = localStorage.getItem('sc-live-name') || '';
        prompt.hidden = false;
        setPage('join');
        setTimeout(() => input.focus(), 50);
        document.getElementById('name-join-btn').onclick = joinStage;
        input.addEventListener('keydown', e => {
            if (e.key === 'Enter') joinStage();
        });
    } catch {
        showNotFound();
    }
}

function showNotFound() {
    document.getElementById('not-found').hidden = false;
    initTours();
    setPage('notfound');
}

function joinStage() {
    const typed = document.getElementById('name-input').value.trim();
    state.playerName = typed || t('common.anonymous');
    if (typed) localStorage.setItem('sc-live-name', typed);
    document.getElementById('name-prompt').hidden = true;
    initLiveUI(state.stage);
    setPage('live');
}

// ───── LIVE UI ─────
function initLiveUI(stage) {
    document.getElementById('live-main').hidden = false;
    const features = (stage.features || []).filter(f => FEATURE_META[f]);
    Tray.setViews(features.map(f => ({
        id: f,
        icon: FEATURE_META[f].icon,
        label: 'feature.' + f,
        panel: 'lpanel-' + f
    })), activateTab);
    document.getElementById('trayRule').hidden = !features.length;
    buildLivePanels(features, stage);
    if (features.length) Tray.select(features[0]);
    startLivePolling(stage);
}

const liveRefreshers = {
    poll(panel, stage) {
        liveGet(`/api/interactions/poll?stageId=${stage.id}`).then(data => {
            const polls = (data.polls || []).filter(p => p.is_active);
            // A poll opened or closed since: draw the list again.
            const shown = [...panel.querySelectorAll('[data-poll-card]')].map(c => c.dataset.pollCard).join(',');
            if (shown !== polls.map(p => p.id).join(',')) return renderPolls(panel, polls);
            polls.forEach(poll => {
                const hasVoted = state.votedPolls[poll.id];
                if (!hasVoted) return;
                const container = document.getElementById(`poll-opts-${poll.id}`);
                if (container) container.innerHTML = pollResults(poll, hasVoted);
            });
        });
    },
    wordcloud() { loadLiveWordCloud(state.stage.id); },
    qa(panel, stage) { loadLiveQA(stage.id, panel); },
    reaction(panel, stage) { loadReactions(panel, stage.id); },
    chat(panel, stage) { loadLiveChat(stage.id); },
    comment(panel, stage) { loadLiveComments(stage.id, panel); },
    survey(panel, stage) {
        if (panel.contains(document.activeElement)) return;
        loadLiveSurveys(panel, stage.id);
    },
    quiz(panel, stage) {
        if (document.getElementById('quiz-timer')) return;
        loadLiveQuiz(panel, stage.id);
    },
};

function startLivePolling(stage) {
    setInterval(() => {
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
        const f = state.activeTab;
        if (!f || !liveRefreshers[f]) return;
        const panel = document.querySelector(`.live-panel[data-panel="${f}"]`);
        if (panel) liveRefreshers[f](panel, stage);
    }, 5000);
}

function activateTab(f) {
    state.activeTab = f;
    document.querySelectorAll('.live-panel').forEach(p => p.hidden = p.dataset.panel !== f);
    const title = document.getElementById('live-panel-title');
    title.dataset.i18n = 'feature.' + f;
    title.textContent = t('feature.' + f);
    // Fresh data, in the current language, whenever a panel comes on screen.
    const panel = document.querySelector(`.live-panel[data-panel="${f}"]`);
    if (panel && panel.childElementCount && liveRefreshers[f] && state.stage) liveRefreshers[f](panel, state.stage);
}

function buildLivePanels(features, stage) {
    document.querySelectorAll('.live-panel').forEach(p => p.innerHTML = '');
    features.forEach(f => {
        const panel = document.querySelector(`.live-panel[data-panel="${f}"]`);
        if (panel && livePanelBuilders[f]) livePanelBuilders[f](panel, stage);
    });
}

// Static labels carry data-i18n, so a change of language rewrites them in
// place; anything with numbers in it is redrawn by redrawForLanguage.
function i18nText(key, tag = 'span', attrs = '') {
    return `<${tag} data-i18n="${key}"${attrs ? ' ' + attrs : ''}>${escHtml(t(key))}</${tag}>`;
}

function emptyNote(key, tight = false) {
    return `<div class="panel-empty${tight ? ' tight' : ''}" data-i18n="${key}">${escHtml(t(key))}</div>`;
}

// ───── LIVE PANEL BUILDERS ─────
const livePanelBuilders = {
    async poll(panel, stage) {
        panel.innerHTML = emptyNote('live.loading', true);
        const data = await liveGet(`/api/interactions/poll?stageId=${stage.id}`);
        renderPolls(panel, (data.polls || []).filter(p => p.is_active));
    },

    wordcloud(panel, stage) {
        panel.innerHTML = `
      <div class="panel-card">
        <div class="form-group"><label class="form-label" for="wc-word" data-i18n="live.wc-label">${escHtml(t('live.wc-label'))}</label>
          <div class="wc-input-row">
            <input class="form-input" id="wc-word" placeholder="${escHtml(t('live.wc-placeholder'))}" data-i18n-attr="placeholder:live.wc-placeholder" maxlength="30" />
            <button class="btn btn-primary" type="button" id="wc-submit" data-i18n="common.submit">${escHtml(t('common.submit'))}</button>
          </div>
        </div>
        <div class="wc-cloud" id="wc-cloud">${i18nText('live.wc-hint', 'span', 'class="wc-hint"')}</div>
      </div>`;
        panel.querySelector('#wc-word').addEventListener('keydown', e => { if (e.key === 'Enter') submitWord(stage.id); });
        panel.querySelector('#wc-submit').onclick = () => submitWord(stage.id);
        loadLiveWordCloud(stage.id);
    },

    qa(panel, stage) {
        panel.innerHTML = `
      <div class="panel-card qa-submit">
        <div class="form-group"><label class="form-label" for="qa-q" data-i18n="live.qa-label">${escHtml(t('live.qa-label'))}</label>
          <textarea class="form-input form-textarea" id="qa-q" placeholder="${escHtml(t('live.qa-placeholder'))}" data-i18n-attr="placeholder:live.qa-placeholder"></textarea>
        </div>
        <button class="btn btn-primary" type="button" id="qa-submit" data-i18n="live.qa-submit">${escHtml(t('live.qa-submit'))}</button>
      </div>
      <div id="qa-live-list"></div>`;
        panel.querySelector('#qa-submit').onclick = () => submitQuestion(stage.id);
        loadLiveQA(stage.id, panel);
    },

    quiz(panel, stage) {
        panel.innerHTML = emptyNote('live.quiz-waiting');
        loadLiveQuiz(panel, stage.id);
    },

    survey(panel, stage) {
        panel.innerHTML = emptyNote('live.loading');
        loadLiveSurveys(panel, stage.id);
    },

    reaction(panel, stage) {
        panel.innerHTML = `
      <div class="panel-card">
        <p class="panel-note" data-i18n="live.react-hint">${escHtml(t('live.react-hint'))}</p>
        <div class="reactions-live" id="reactions-live"></div>
      </div>
      <div class="panel-card" id="reactions-audience" hidden>
        <div class="panel-card-head">
          <div>
            <h2 class="panel-subtitle" data-i18n="live.react-audience">${escHtml(t('live.react-audience'))}</h2>
            <p class="panel-note" data-i18n="live.react-audience-note">${escHtml(t('live.react-audience-note'))}</p>
          </div>
          <button class="btn btn-primary btn-sm" type="button" id="react-add-btn">
            <span data-icon="plus-circle"></span>${i18nText('live.react-add')}
          </button>
        </div>
        <div class="reactions-live" id="reactions-live-extra"></div>
      </div>`;
        hydrateIcons(panel);
        panel.querySelector('#react-add-btn').onclick = () => {
            openIconPicker({
                title: t('live.react-picker-title'),
                exclude: [...state.reactions.set, ...state.reactions.extras],
                onPick: name => sendReaction(stage.id, name, null).then(ok => {
                    if (ok) loadReactions(panel, stage.id);
                })
            });
        };
        bindReactionHolds(panel, stage.id);
        // The stage's set is known already; counts follow.
        state.reactions.set = stageReactionSet(stage);
        state.reactions.allowAudience = stageAllowsAudience(stage);
        drawReactions(panel);
        loadReactions(panel, stage.id);
    },

    chat(panel, stage) {
        panel.innerHTML = `
      <div class="panel-card">
        <div class="chat-messages" id="live-chat-msgs"></div>
        <div class="chat-send-row">
          <input class="form-input" id="live-chat-input" placeholder="${escHtml(t('live.chat-placeholder'))}" data-i18n-attr="placeholder:live.chat-placeholder, aria-label:live.chat-placeholder" maxlength="300" />
          <button class="btn btn-primary" type="button" id="live-chat-send" data-i18n="live.send">${escHtml(t('live.send'))}</button>
        </div>
      </div>`;
        panel.querySelector('#live-chat-input').addEventListener('keydown', e => {
            if (e.key === 'Enter') sendChat(stage.id);
        });
        panel.querySelector('#live-chat-send').onclick = () => sendChat(stage.id);
        loadLiveChat(stage.id);
    },

    comment(panel, stage) {
        panel.innerHTML = `
      <div class="panel-card">
        <div class="form-group"><label class="form-label" for="live-comment-text" data-i18n="live.comment-label">${escHtml(t('live.comment-label'))}</label>
          <textarea class="form-input form-textarea" id="live-comment-text" placeholder="${escHtml(t('live.comment-placeholder'))}" data-i18n-attr="placeholder:live.comment-placeholder"></textarea>
        </div>
        <button class="btn btn-primary" type="button" id="live-comment-submit" data-i18n="live.comment-submit">${escHtml(t('live.comment-submit'))}</button>
      </div>
      <div id="live-comments-list"></div>`;
        panel.querySelector('#live-comment-submit').onclick = () => submitComment(stage.id);
        loadLiveComments(stage.id, panel);
    }
};

// ───── POLLS ─────
function pollResults(poll, votedId) {
    const total = poll.options.reduce((s, o) => s + (o.votes || 0), 0);
    return poll.options.map(o => {
        const pct = total ? Math.round((o.votes || 0) / total * 100) : 0;
        return `<div class="poll-option ${votedId === o.id ? 'voted' : ''}">
            <span class="poll-option-text">${escHtml(o.text)}</span>
            <div class="poll-bar-wrap"><div class="poll-bar" style="width:${pct}%"></div></div>
            <span class="poll-pct">${formatNumber(pct)}%</span>
        </div>`;
    }).join('');
}

function renderPolls(panel, polls) {
    if (!polls.length) {
        panel.innerHTML = emptyNote('live.polls-empty');
        return;
    }
    panel.innerHTML = '';
    polls.forEach(poll => {
        const hasVoted = state.votedPolls[poll.id];
        const card = document.createElement('div');
        card.className = 'panel-card';
        card.dataset.pollCard = poll.id;
        card.innerHTML = `<div class="poll-question">${escHtml(poll.question)}</div>
        <div id="poll-opts-${poll.id}">${hasVoted ? pollResults(poll, hasVoted) : poll.options.map(o => `
          <button type="button" class="poll-option" data-opt="${escHtml(o.id)}">
            <span class="poll-option-text">${escHtml(o.text)}</span>
          </button>`).join('')}
        </div>`;
        card.addEventListener('click', e => {
            const opt = e.target.closest('[data-opt]');
            if (opt) castVote(poll.id, isNaN(opt.dataset.opt) ? opt.dataset.opt : Number(opt.dataset.opt), card);
        });
        panel.appendChild(card);
    });
}

// ───── ACTIONS ─────
async function castVote(pollId, optionId, card) {
    if (state.votedPolls[pollId]) return;
    state.votedPolls[pollId] = optionId;
    const result = await livePost('/api/interactions/poll', {
        action: 'vote',
        pollId,
        optionId,
        voterToken: state.playerToken
    });
    if (result.error) {
        delete state.votedPolls[pollId];
        return toast(t('live.vote-failed'), 'error');
    }
    toast(t('live.vote-cast'), 'success');
    const data = await liveGet(`/api/interactions/poll?stageId=${state.stage.id}`);
    const poll = (data.polls || []).find(p => p.id === pollId);
    const container = poll && card.querySelector(`#poll-opts-${pollId}`);
    if (container) container.innerHTML = pollResults(poll, optionId);
}

async function submitWord(stageId) {
    const input = document.getElementById('wc-word');
    const word = input.value.trim();
    if (!word) return;
    await livePost('/api/interactions/wordcloud', {
        action: 'submit',
        stageId,
        word,
        submitterToken: state.playerToken
    });
    input.value = '';
    toast(t('live.word-sent'), 'success');
    loadLiveWordCloud(stageId);
}

async function loadLiveWordCloud(stageId) {
    const data = await liveGet(`/api/interactions/wordcloud?stageId=${stageId}`);
    const cloud = document.getElementById('wc-cloud');
    if (!cloud) return;
    const freq = {};
    (data.words || []).forEach(w => {
        freq[w.word] = (freq[w.word] || 0) + 1;
    });
    const max = Math.max(...Object.values(freq), 1);
    cloud.innerHTML = '';
    Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 40).forEach(([word, count]) => {
        const size = 0.8 + (count / max) * 1.6;
        const span = document.createElement('span');
        span.className = 'cloud-word';
        span.textContent = word;
        span.style.fontSize = size + 'rem';
        span.style.opacity = 0.5 + (count / max) * 0.5;
        cloud.appendChild(span);
    });
    if (!Object.keys(freq).length) cloud.innerHTML = i18nText('live.wc-empty', 'span', 'class="wc-hint"');
}

async function submitQuestion(stageId) {
    const q = document.getElementById('qa-q')?.value.trim();
    if (!q) return toast(t('live.qa-need'), 'error');
    await livePost('/api/interactions/qa', {
        action: 'submit',
        stageId,
        question: q,
        authorName: state.playerName
    });
    document.getElementById('qa-q').value = '';
    toast(t('live.qa-sent'), 'success');
    loadLiveQA(stageId, document.querySelector('.live-panel[data-panel="qa"]'));
}

async function loadLiveQA(stageId, panel) {
    const data = await liveGet(`/api/interactions/qa?stageId=${stageId}`);
    const list = panel?.querySelector('#qa-live-list') || document.getElementById('qa-live-list');
    if (!list) return;
    const qs = data.questions || [];
    if (!qs.length) {
        list.innerHTML = emptyNote('live.qa-empty', true);
        return;
    }
    list.innerHTML = '';
    qs.sort((a, b) => (b.is_pinned - a.is_pinned) || ((b.upvotes - b.downvotes) - (a.upvotes - a.downvotes))).forEach(q => {
        const card = document.createElement('div');
        card.className = 'panel-card' + (q.is_pinned ? ' is-pinned' : '');
        const voted = state.votedQA[q.id];
        card.innerHTML = `
      <div class="qa-card">
        <div class="qa-vote-col">
          <button class="vote-btn${voted === 'up' ? ' on' : ''}" type="button" data-vote="up" aria-label="${escHtml(t('live.upvote'))}" ${voted ? 'disabled' : ''}>
            <span data-icon="chevron-up"></span>
          </button>
          <span class="vote-count">${formatNumber(q.upvotes - q.downvotes)}</span>
          <button class="vote-btn${voted === 'down' ? ' on' : ''}" type="button" data-vote="down" aria-label="${escHtml(t('live.downvote'))}" ${voted ? 'disabled' : ''}>
            <span data-icon="chevron-down"></span>
          </button>
        </div>
        <div class="qa-body">
          <div class="qa-text">${escHtml(q.question)}</div>
          <div class="qa-meta">${escHtml(q.author_name || t('common.anonymous'))}${q.is_pinned ? ` · <span class="qa-pinned">${escHtml(t('qa.pinned'))}</span>` : ''}${q.is_answered ? ` · <span class="qa-answered">${escHtml(t('qa.answered'))}</span>` : ''}</div>
        </div>
      </div>`;
        card.querySelectorAll('[data-vote]').forEach(btn => {
            btn.onclick = () => voteQA(q.id, btn.dataset.vote);
        });
        list.appendChild(card);
    });
    hydrateIcons(list);
}

async function voteQA(qaId, voteType) {
    if (state.votedQA[qaId]) return;
    state.votedQA[qaId] = voteType;
    await livePost('/api/interactions/qa', {
        action: 'vote',
        qaId,
        voterToken: state.playerToken,
        voteType
    });
    toast(t('live.vote-registered'), 'success');
    loadLiveQA(state.stage.id, document.querySelector('.live-panel[data-panel="qa"]'));
}

// ───── REACTIONS ─────
async function loadReactions(panel, stageId) {
    const data = await liveGet(`/api/interactions/reaction?stageId=${stageId}`);
    if (!data.reactions) return;
    const r = state.reactions;
    r.counts = {};
    data.reactions.forEach(x => { r.counts[x.reaction_type] = x.count; });
    if (Array.isArray(data.set)) r.set = data.set;
    r.allowAudience = !!data.allowAudience;
    r.extras = data.reactions.filter(x => x.audience && !r.set.includes(x.reaction_type)).map(x => x.reaction_type);
    drawReactions(panel);
}

function reactionButton(name) {
    const label = reactionLabel(name);
    return `<button class="reaction-live-btn" type="button" data-reaction="${escHtml(name)}" aria-label="${escHtml(t('live.react-with', { name: label }))}">
        <span class="reaction-icon" data-icon="${escHtml(name)}"></span>
        <span class="reaction-live-name">${escHtml(label)}</span>
        <span class="reaction-live-count" data-count-for="${escHtml(name)}">${formatNumber(state.reactions.counts[name] || 0)}</span>
    </button>`;
}

// Only rebuilt when the list of reactions changes, so a held button keeps
// its pointer capture while counts tick up.
function drawReactions(panel) {
    const r = state.reactions;
    const fill = (el, names) => {
        const key = names.join(' ') + '|' + (window.i18n ? i18n.getLocale() : '');
        if (el.dataset.names === key) {
            names.forEach(n => {
                const c = el.querySelector(`[data-count-for="${CSS.escape(n)}"]`);
                if (c) c.textContent = formatNumber(r.counts[n] || 0);
            });
            return;
        }
        el.dataset.names = key;
        el.innerHTML = names.map(reactionButton).join('');
        hydrateIcons(el);
    };
    fill(panel.querySelector('#reactions-live'), r.set);
    const extra = panel.querySelector('#reactions-live-extra');
    fill(extra, r.extras);
    if (!r.extras.length) extra.innerHTML = '', extra.dataset.names = '';
    panel.querySelector('#reactions-audience').hidden = !r.allowAudience && !r.extras.length;
    panel.querySelector('#react-add-btn').hidden = !r.allowAudience;
}

let rxnHoldTimeout = null;
let rxnHoldInterval = null;

function bindReactionHolds(panel, stageId) {
    panel.addEventListener('pointerdown', e => {
        const btn = e.target.closest('[data-reaction]');
        if (!btn) return;
        stopReaction();
        const name = btn.dataset.reaction;
        sendReaction(stageId, name, btn);
        rxnHoldTimeout = setTimeout(() => {
            rxnHoldInterval = setInterval(() => sendReaction(stageId, name, btn), 200);
        }, 500);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => panel.addEventListener(ev, stopReaction, true));
    // Keyboard: Enter or Space sends one.
    panel.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const btn = e.target.closest('[data-reaction]');
        if (!btn) return;
        e.preventDefault();
        if (!e.repeat) sendReaction(stageId, btn.dataset.reaction, btn);
    });
}

function stopReaction() {
    clearTimeout(rxnHoldTimeout);
    clearInterval(rxnHoldInterval);
    rxnHoldTimeout = null;
    rxnHoldInterval = null;
}

async function sendReaction(stageId, reactionType, btn) {
    if (btn) {
        btn.classList.remove('pop');
        void btn.offsetWidth;
        btn.classList.add('pop');
    }
    const result = await livePost('/api/interactions/reaction', {
        stageId,
        reactionType,
        reactorToken: state.playerToken
    });
    if (result.error) {
        stopReaction();
        toast(t(result.code === 'audience-limit' ? 'live.react-limit' : result.code === 'set-only' ? 'live.react-set-only' : 'live.react-failed'), 'error');
        return false;
    }
    state.reactions.counts[reactionType] = (state.reactions.counts[reactionType] || 0) + 1;
    document.querySelectorAll(`[data-count-for="${CSS.escape(reactionType)}"]`).forEach(c => {
        c.textContent = formatNumber(state.reactions.counts[reactionType]);
    });
    return true;
}

// ───── CHAT ─────
async function loadLiveChat(stageId) {
    const data = await liveGet(`/api/interactions/chat?stageId=${stageId}`);
    const msgs = document.getElementById('live-chat-msgs');
    if (!msgs) return;
    msgs.innerHTML = '';
    const list = data.messages || [];
    if (!list.length) msgs.innerHTML = i18nText('live.chat-empty', 'p', 'class="wc-hint"');
    list.forEach(m => appendLiveChatMsg(m));
}

function appendLiveChatMsg(m) {
    const msgs = document.getElementById('live-chat-msgs');
    if (!msgs) return;
    msgs.querySelector('.wc-hint')?.remove();
    const div = document.createElement('div');
    div.className = 'chat-msg' + (m.author_name === state.playerName ? ' mine' : '');
    div.innerHTML = `<div class="chat-msg-author">${escHtml(m.author_name || t('common.anonymous'))}</div><div class="chat-msg-text">${escHtml(m.message)}</div>`;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
}

async function sendChat(stageId) {
    const input = document.getElementById('live-chat-input');
    const msg = input?.value.trim();
    if (!msg) return;
    await livePost('/api/interactions/chat', {
        action: 'send',
        stageId,
        message: msg,
        authorName: state.playerName
    });
    input.value = '';
    loadLiveChat(stageId);
}

// ───── SURVEYS ─────
async function loadLiveSurveys(panel, stageId) {
    const data = await liveGet(`/api/interactions/survey?action=list&stage_id=${stageId}`);
    const active = (data.surveys || []).filter(s => s.is_active);
    if (!active.length) {
        panel.innerHTML = emptyNote('live.surveys-empty');
        return;
    }
    panel.innerHTML = '';
    active.forEach(survey => {
        const card = document.createElement('div');
        card.className = 'panel-card';
        if (state.answeredSurveys[survey.id]) {
            card.innerHTML = `<div class="survey-done"><strong>${escHtml(survey.title)}</strong>${i18nText('live.survey-thanks', 'p')}</div>`;
        } else {
            const questions = survey.questions || [];
            card.innerHTML = `
        <div class="poll-question">${escHtml(survey.title)}</div>
        <div>
          ${questions.map((q, i) => `
            <div class="form-group survey-question">
              <label class="form-label" for="sq-${escHtml(survey.id)}-${i}">${escHtml(q.question)}</label>
              <input class="form-input" id="sq-${escHtml(survey.id)}-${i}" placeholder="${escHtml(t('live.answer-placeholder'))}" data-i18n-attr="placeholder:live.answer-placeholder" />
            </div>`).join('')}
        </div>
        <button class="btn btn-primary survey-submit" type="button" data-i18n="common.submit">${escHtml(t('common.submit'))}</button>`;
            card.querySelector('.survey-submit').onclick = () => submitSurvey(survey.id, questions.length);
        }
        panel.appendChild(card);
    });
}

async function submitSurvey(surveyId, questionCount) {
    const answers = [];
    for (let i = 0; i < questionCount; i++) {
        const el = document.getElementById(`sq-${surveyId}-${i}`);
        answers.push(el ? el.value.trim() : '');
    }
    if (answers.every(a => !a)) return toast(t('live.survey-need'), 'error');
    const result = await livePost('/api/interactions/survey', {
        action: 'respond',
        survey_id: surveyId,
        responder_token: state.playerToken,
        answers
    });
    if (result.error) return toast(t(result.error === 'Already responded' ? 'live.survey-already' : 'live.survey-failed'), 'error');
    state.answeredSurveys[surveyId] = true;
    toast(t('live.survey-sent'), 'success');
    const panel = document.querySelector('.live-panel[data-panel="survey"]');
    if (panel) loadLiveSurveys(panel, state.stage.id);
}

// ───── QUIZ ─────
async function loadLiveQuiz(panel, stageId) {
    const data = await liveGet(`/api/interactions/quiz?stageId=${stageId}`);
    const active = (data.questions || []).filter(q => q.is_active && !state.answeredQuiz[q.id]);
    if (!active.length) {
        panel.innerHTML = emptyNote('live.quiz-empty');
        return;
    }
    const q = active[0];
    panel.innerHTML = `
    <div class="panel-card">
      <div class="quiz-timer" id="quiz-timer" aria-live="off">${escHtml(t('live.seconds', { count: q.time_limit_seconds }))}</div>
      <div class="quiz-question">${escHtml(q.question)}</div>
      <div id="quiz-options">
        ${(q.options || []).map(o => `<button type="button" class="poll-option quiz-option" data-opt="${escHtml(o.id)}">
          <span class="poll-option-text">${escHtml(o.text)}</span>
        </button>`).join('')}
      </div>
    </div>`;
    const card = panel.querySelector('.panel-card');
    card.querySelectorAll('[data-opt]').forEach(btn => {
        btn.onclick = () => answerQuiz(q.id, isNaN(btn.dataset.opt) ? btn.dataset.opt : Number(btn.dataset.opt), card);
    });
    startQuizTimer(q.time_limit_seconds, q.id, panel);
}

function startQuizTimer(seconds, quizId, panel) {
    let s = seconds;
    const interval = setInterval(() => {
        s--;
        const el = document.getElementById('quiz-timer');
        if (el) el.textContent = t('live.seconds', { count: s });
        if (s <= 0) {
            clearInterval(interval);
            if (!state.answeredQuiz[quizId]) {
                state.answeredQuiz[quizId] = 'timeout';
                panel.innerHTML = `<div class="panel-card"><div class="quiz-result wrong">${i18nText('live.quiz-timeout', 'div', 'class="quiz-score"')}${i18nText('live.quiz-timeout-note', 'p')}</div></div>`;
            }
        }
        if (state.answeredQuiz[quizId]) clearInterval(interval);
    }, 1000);
}

async function answerQuiz(quizId, chosenOptionId, card) {
    if (state.answeredQuiz[quizId]) return;
    state.answeredQuiz[quizId] = chosenOptionId;
    const data = await livePost('/api/interactions/quiz', {
        action: 'answer',
        quizId,
        chosenOptionId,
        playerToken: state.playerToken,
        playerName: state.playerName
    });
    card.innerHTML = `<div class="quiz-result ${data.correct ? 'correct' : 'wrong'}">
    <div class="quiz-score">${escHtml(t(data.correct ? 'live.quiz-correct' : 'live.quiz-wrong'))}</div>
    <p>${escHtml(data.correct ? t('live.quiz-points', { count: data.points }) : t('live.quiz-next-time'))}</p>
  </div>`;
}

// ───── COMMENTS ─────
async function submitComment(stageId) {
    const content = document.getElementById('live-comment-text')?.value.trim();
    if (!content) return toast(t('live.comment-need'), 'error');
    await livePost('/api/interactions/comment', {
        action: 'submit',
        stageId,
        content,
        authorName: state.playerName
    });
    document.getElementById('live-comment-text').value = '';
    toast(t('live.comment-sent'), 'success');
    loadLiveComments(stageId, document.querySelector('.live-panel[data-panel="comment"]'));
}

async function loadLiveComments(stageId, panel) {
    const data = await liveGet(`/api/interactions/comment?stageId=${stageId}`);
    const list = panel?.querySelector('#live-comments-list') || document.getElementById('live-comments-list');
    if (!list) return;
    const comments = data.comments || [];
    if (!comments.length) {
        list.innerHTML = emptyNote('live.comments-empty', true);
        return;
    }
    list.innerHTML = '';
    comments.forEach(c => {
        const voted = state.votedComments[c.id];
        const card = document.createElement('div');
        card.className = 'panel-card';
        card.innerHTML = `
      <div class="comment-card">
        <div class="comment-body">
          <div class="comment-text">${escHtml(c.content)}</div>
          <div class="comment-author">${escHtml(c.author_name || t('common.anonymous'))}</div>
        </div>
        <div class="comment-votes">
          <button class="vote-btn${voted === 'up' ? ' on' : ''}" type="button" data-vote="up" aria-label="${escHtml(t('live.upvote'))}" ${voted ? 'disabled' : ''}>
            <span data-icon="chevron-up"></span>${formatNumber(c.upvotes)}
          </button>
          <button class="vote-btn${voted === 'down' ? ' on' : ''}" type="button" data-vote="down" aria-label="${escHtml(t('live.downvote'))}" ${voted ? 'disabled' : ''}>
            <span data-icon="chevron-down"></span>${formatNumber(c.downvotes)}
          </button>
        </div>
      </div>`;
        card.querySelectorAll('[data-vote]').forEach(btn => {
            btn.onclick = () => voteComment(c.id, btn.dataset.vote);
        });
        list.appendChild(card);
    });
    hydrateIcons(list);
}

async function voteComment(commentId, voteType) {
    if (state.votedComments[commentId]) return;
    state.votedComments[commentId] = voteType;
    await livePost('/api/interactions/comment', {
        action: 'vote',
        commentId,
        voterToken: state.playerToken,
        voteType
    });
    loadLiveComments(state.stage.id, document.querySelector('.live-panel[data-panel="comment"]'));
}

// ───── TOURS ─────
const LIVE_TOURS = {
    live: {
        label: 'tour.page.live',
        steps: [
            { el: '.tray-views', text: 'tour.live.views' },
            { el: '#trayTab', text: 'tour.live.tab' },
            { el: '.live-panel:not([hidden])', text: 'tour.live.panel' },
            { el: '#reactions-audience:not([hidden]) #react-add-btn', text: 'tour.live.add-reaction' },
            { el: '.tray [data-language-switcher] button', text: 'tour.common.language' },
            { el: '#themeBtn', text: 'tour.common.theme' },
            { el: '#tourBtn', text: 'tour.common.replay' },
        ],
    },
};

let toursReady = false;

function initTours() {
    if (toursReady) return;
    toursReady = true;
    Tour.init({
        tours: LIVE_TOURS,
        // The tour waits for the name prompt to close (Tour's blocked()).
        start: () => 'live',
        pages: {
            active: () => state.page,
            // Pages here follow the visitor, not the tour.
            open: () => {},
        },
        ready: () => true,
    });
}

function openTourPicks() {
    const picks = document.getElementById('tourPicks');
    picks.innerHTML = Tour.pickers(id => id === state.page);
    if (!picks.innerHTML) picks.innerHTML = `<p class="panel-note">${escHtml(t('tour.none-here'))}</p>`;
    picks.onclick = e => {
        const btn = e.target.closest('[data-tour]');
        if (!btn) return;
        closeModal('tourModal');
        setTimeout(() => Tour.start(btn.dataset.tour), 300);
    };
    openModal('tourModal');
}

// ───── LANGUAGE CHANGE ─────
function redrawForLanguage() {
    if (state.stage) document.title = `${state.stage.title} | ${t('app.name-live')}`;
    if (state.page !== 'live') return;
    const f = state.activeTab;
    const panel = f && document.querySelector(`.live-panel[data-panel="${f}"]`);
    if (!panel) return;
    if (f === 'reaction') {
        // Labels live inside the buttons: draw them again.
        panel.querySelectorAll('.reactions-live').forEach(el => { el.dataset.names = ''; });
        drawReactions(panel);
    } else if (f === 'poll') {
        panel.querySelectorAll('[data-poll-card]').forEach(c => { c.dataset.pollCard = ''; });
    }
    if (liveRefreshers[f] && !panel.contains(document.activeElement)) liveRefreshers[f](panel, state.stage);
}

// ───── HTTP HELPERS ─────
async function liveGet(path) {
    try {
        const res = await fetch(MAIN_API + path);
        return res.json();
    } catch {
        return {};
    }
}

async function livePost(path, body) {
    try {
        const res = await fetch(MAIN_API + path, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
        return res.json();
    } catch {
        return { error: 'network' };
    }
}

// ───── TOAST ─────
function toast(msg, type = 'info', duration = 3000) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.textContent = msg;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => {
        el.classList.add('fade-out');
        setTimeout(() => el.remove(), 300);
    }, duration);
}
