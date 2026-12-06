// ───── CONFIG ─────
const API = ''; // same origin

// ───── STATE ─────
const state = {
    user: null,
    token: null,
    stages: [],
    currentStage: null,
    activePanel: null,
    realtimeChannels: [],
    editorInterval: null,
    view: null
};

// ───── INIT ─────
document.addEventListener('DOMContentLoaded', () => {
    bindAuthUI();
    checkSession().then(initTours);
    const brand = document.querySelector('.topbar-brand');
    const goHome = () => {
        if (!state.user) showView('landing');
        else showView('dashboard');
    };
    brand.addEventListener('click', goHome);
    brand.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            goHome();
        }
    });
    document.getElementById('tourBtn').addEventListener('click', openTourPicks);
    window.addEventListener('i18n:change', redrawForLanguage);
});

// ───── TOAST ─────
function toast(msg, type = 'info', duration = 3500) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.textContent = msg;
    document.getElementById('toast-container').appendChild(el);
    setTimeout(() => {
        el.classList.add('fade-out');
        setTimeout(() => el.remove(), 320);
    }, duration);
}

// ───── AUTH BINDINGS ─────
function bindAuthUI() {
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => switchAuthTab(tab.dataset.tab));
    });

    document.getElementById('login-form').addEventListener('submit', async e => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value;
        await doLogin(username, password);
    });

    document.getElementById('register-form').addEventListener('submit', async e => {
        e.preventDefault();
        const displayName = document.getElementById('reg-display').value.trim();
        const username = document.getElementById('reg-username').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const password = document.getElementById('reg-password').value;
        await doRegister({
            displayName,
            username,
            email,
            password
        });
    });
}

// ───── AUTH API ─────
async function apiPost(path, body, auth = false) {
    const headers = {
        'Content-Type': 'application/json'
    };
    if (auth && state.token) headers['Authorization'] = `Bearer ${state.token}`;
    const res = await fetch(API + path, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
    });
    return res.json();
}
async function apiGet(path, auth = false) {
    const headers = {};
    if (auth && state.token) headers['Authorization'] = `Bearer ${state.token}`;
    const res = await fetch(API + path, {
        headers
    });
    return res.json();
}
async function apiDelete(path, auth = false) {
    const headers = {};
    if (auth && state.token) headers['Authorization'] = `Bearer ${state.token}`;
    const res = await fetch(API + path, {
        method: 'DELETE',
        headers
    });
    return res.json();
}

async function doLogin(username, password) {
    try {
        const data = await apiPost('/api/auth/login', {
            username,
            password
        });
        if (data.error) return toast(data.error, 'error');
        state.token = data.token;
        state.user = data.user;
        localStorage.setItem('sc-token', data.token);
        renderAuthChip();
        showView('dashboard');
        loadStages();
        toast(t('toast.welcome-back', { name: data.user.display_name || data.user.username }), 'success');
    } catch {
        toast(t('toast.login-failed'), 'error');
    }
}

async function doRegister({
    displayName,
    username,
    email,
    password
}) {
    try {
        const data = await apiPost('/api/auth/register', {
            displayName,
            username,
            email,
            password
        });
        if (data.error) return toast(data.error, 'error');
        toast(t('toast.account-created'), 'success');
        switchAuthTab('login');
    } catch {
        toast(t('toast.register-failed'), 'error');
    }
}

async function checkSession() {
    const token = localStorage.getItem('sc-token');
    if (!token) {
        renderAuthChip();
        showView('landing');
        return;
    }
    state.token = token;
    try {
        const data = await apiGet('/api/auth/me', true);
        if (data.error) {
            localStorage.removeItem('sc-token');
            renderAuthChip();
            showView('landing');
            return;
        }
        state.user = data.user;
        renderAuthChip();
        showView('dashboard');
        loadStages();
    } catch {
        renderAuthChip();
        showView('landing');
    }
}

function doLogout() {
    apiPost('/api/auth/logout', {}, true).catch(() => {});
    localStorage.removeItem('sc-token');
    if (window.RemoteHost) RemoteHost.stop();
    state.token = null;
    state.user = null;
    state.stages = [];
    state.currentStage = null;
    renderAuthChip();
    showView('landing');
    toast(t('toast.signed-out'), 'info');
}

// ───── AUTH CHIP ─────
let userMenuCloser = null;

function renderAuthChip() {
    const area = document.getElementById('auth-area');
    if (!state.user) {
        area.innerHTML = `<button class="btn btn-primary btn-sm" type="button" onclick="openSignIn()">${escHtml(t('auth.signin'))}</button>`;
        return;
    }
    const name = state.user.display_name || state.user.username || '?';
    const initials = name[0].toUpperCase();
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'user-chip';
    chip.setAttribute('aria-haspopup', 'menu');
    chip.setAttribute('aria-expanded', 'false');
    chip.innerHTML = `
    <span class="user-avatar">${state.user.avatar_url ? `<img src="${escHtml(state.user.avatar_url)}" alt="" />` : escHtml(initials)}</span>
    <span class="user-name">${escHtml(name)}</span>
    <span data-icon="chevron-down"></span>`;
    const menu = document.createElement('div');
    menu.className = 'user-menu';
    menu.setAttribute('role', 'menu');
    menu.hidden = true;
    menu.innerHTML = `<button class="user-menu-item" type="button" role="menuitem" onclick="doLogout()">
    <span data-icon="log-out"></span>${escHtml(t('auth.signout'))}</button>`;
    area.innerHTML = '';
    area.appendChild(chip);
    area.style.position = 'relative';
    area.appendChild(menu);
    hydrateIcons(area);
    chip.addEventListener('click', e => {
        e.stopPropagation();
        menu.hidden = !menu.hidden;
        chip.setAttribute('aria-expanded', String(!menu.hidden));
    });
    if (userMenuCloser) document.removeEventListener('click', userMenuCloser);
    userMenuCloser = () => {
        menu.hidden = true;
        chip.setAttribute('aria-expanded', 'false');
    };
    document.addEventListener('click', userMenuCloser);
}

// ───── VIEWS ─────
function showView(name) {
    const changed = state.view !== name;
    state.view = name;
    ['landing', 'auth', 'dashboard', 'editor'].forEach(v => {
        document.getElementById('view-' + v).hidden = (v !== name);
    });
    if (name !== 'editor' && window.RemoteHost) RemoteHost.stop();
    // No tour on the homepage, so no tour button there either.
    document.getElementById('tourBtn').hidden = name === 'landing';
    if (changed) window.dispatchEvent(new Event('pagechange'));
}

function switchAuthTab(tabName) {
    document.querySelectorAll('.auth-tab').forEach(tab => {
        const on = tab.dataset.tab === tabName;
        tab.classList.toggle('active', on);
        tab.setAttribute('aria-selected', String(on));
    });
    document.getElementById('login-form').hidden = tabName !== 'login';
    document.getElementById('register-form').hidden = tabName !== 'register';
}

function openSignIn() {
    switchAuthTab('login');
    showView('auth');
}

function openGetStarted() {
    switchAuthTab('register');
    showView('auth');
}

// ───── DASHBOARD ─────
let stagesLoaded = false;

async function loadStages() {
    stagesLoaded = false;
    renderWelcome();
    document.getElementById('new-stage-btn').onclick = openCreateModal;
    document.getElementById('empty-new-btn').onclick = openCreateModal;

    try {
        const data = await apiGet('/api/stages/list', true);
        state.stages = data.stages || [];
        renderStages();
    } catch {
        toast(t('toast.stages-failed'), 'error');
    }
    stagesLoaded = true;
}

function renderWelcome() {
    document.getElementById('welcome-msg').textContent = t('dash.hello', {
        name: state.user?.display_name || state.user?.username || ''
    });
}

function renderStages() {
    const grid = document.getElementById('stages-grid');
    const empty = document.getElementById('stages-empty');
    grid.querySelectorAll('.stage-card').forEach(c => c.remove());
    if (!state.stages.length) {
        empty.hidden = false;
        return;
    }
    empty.hidden = true;

    state.stages.forEach(stage => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'stage-card';
        const features = (stage.features || []).map(f => FEATURE_META[f] ?
            `<span class="feature-pill"><span data-icon="${FEATURE_META[f].icon}"></span>${escHtml(t('feature.' + f))}</span>` : '').join('');
        const date = new Date(stage.created_at).toLocaleDateString(window.i18n ? i18n.getLocale() : 'en-SG', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
        card.innerHTML = `
      <div class="stage-card-header">
        <div class="stage-card-title">${escHtml(stage.title)}</div>
        ${stage.is_live ? `<span class="stage-live-badge"><span class="live-dot"></span> ${escHtml(t('common.live'))}</span>` : `<span class="stage-draft-badge">${escHtml(t('common.draft'))}</span>`}
      </div>
      <div class="stage-card-desc">${escHtml(stage.description || t('dash.no-description'))}</div>
      <div class="stage-card-meta">
        <div class="stage-features">${features}</div>
        <span class="stage-date">${escHtml(date)}</span>
      </div>`;
        hydrateIcons(card);
        card.addEventListener('click', () => openEditor(stage));
        grid.appendChild(card);
    });
}

// ───── CREATE STAGE MODAL ─────
function openCreateModal() {
    document.getElementById('create-modal').hidden = false;
    document.getElementById('stage-title').value = '';
    document.getElementById('stage-desc').value = '';
    setTimeout(() => document.getElementById('stage-title').focus(), 30);
}
document.getElementById('create-modal-close').addEventListener('click', () => {
    document.getElementById('create-modal').hidden = true;
});
document.getElementById('create-cancel').addEventListener('click', () => {
    document.getElementById('create-modal').hidden = true;
});
document.getElementById('create-modal').addEventListener('click', e => {
    if (e.target === document.getElementById('create-modal')) document.getElementById('create-modal').hidden = true;
});

document.getElementById('create-confirm').addEventListener('click', async () => {
    const title = document.getElementById('stage-title').value.trim();
    if (!title) return toast(t('toast.need-title'), 'error');
    const features = Array.from(document.querySelectorAll('.feature-check input:checked')).map(i => i.value);
    const desc = document.getElementById('stage-desc').value.trim();
    try {
        const data = await apiPost('/api/stages/create', {
            title,
            description: desc,
            features
        }, true);
        if (data.error) return toast(data.error, 'error');
        toast(t('toast.stage-created'), 'success');
        document.getElementById('create-modal').hidden = true;
        state.stages.unshift(data.stage);
        renderStages();
        openEditor(data.stage);
    } catch {
        toast(t('toast.stage-create-failed'), 'error');
    }
});

// The legacy overlays (hidden attribute) close on Escape too.
document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = document.querySelector('.modal-overlay:not([hidden])');
    if (open) open.hidden = true;
});

// ───── EDITOR ─────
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

function openEditor(stage) {
    state.currentStage = stage;
    showView('editor');
    document.getElementById('editor-stage-title').textContent = stage.title;
    updateStatusBadge();
    buildSidebar(stage.features || []);
    buildPanels(stage.features || []);
    if (stage.features?.length) activatePanel(stage.features[0]);
    updateLiveButtons();
    startEditorPolling(stage);
}

// The functions that redraw a panel's live data.
function panelRefreshers(panel, stage) {
    return {
        poll: () => loadPolls(panel, stage),
        wordcloud: () => loadWordCloud(panel, stage),
        qa: () => loadQA(panel, stage),
        reaction: () => loadReactions(stage),
        chat: () => loadChat(panel, stage),
        comment: () => loadComments(panel, stage),
        quiz: () => loadQuiz(panel, stage),
        survey: () => loadSurvey(panel, stage),
    };
}

function startEditorPolling(stage) {
    if (state.editorInterval) clearInterval(state.editorInterval);
    state.editorInterval = setInterval(() => {
        if (!state.currentStage?.is_live) return;
        const f = state.activePanel;
        const panel = document.querySelector(`.editor-panel[data-panel="${f}"]`);
        if (!panel) return;
        if (panel.querySelector('[data-creation-form]')) return;
        const refresh = panelRefreshers(panel, stage)[f];
        if (refresh) refresh();
    }, 5000);
}

function updateStatusBadge() {
    const s = state.currentStage;
    const badge = document.getElementById('editor-stage-status');
    badge.textContent = s.is_live ? t('common.live') : t('common.draft');
    badge.className = 'stage-status ' + (s.is_live ? 'live' : 'draft');
}

function buildSidebar(features) {
    const nav = document.getElementById('sidebar-nav');
    nav.innerHTML = '';
    features.forEach(f => {
        const m = FEATURE_META[f];
        if (!m) return;
        const btn = document.createElement('button');
        btn.className = 'nav-item';
        btn.dataset.panel = f;
        btn.type = 'button';
        btn.innerHTML = `<span data-icon="${m.icon}"></span><span>${escHtml(t('feature.' + f))}</span>`;
        btn.addEventListener('click', () => activatePanel(f));
        nav.appendChild(btn);
    });
    hydrateIcons(nav);
    if (state.activePanel) activatePanel(state.activePanel, { quiet: true });
    document.getElementById('back-to-dash').onclick = () => {
        if (state.editorInterval) {
            clearInterval(state.editorInterval);
            state.editorInterval = null;
        }
        showView('dashboard');
        loadStages();
    };
}

function activatePanel(f, { quiet = false } = {}) {
    state.activePanel = f;
    document.querySelectorAll('.nav-item').forEach(b => {
        const on = b.dataset.panel === f;
        b.classList.toggle('active', on);
        if (on) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('.editor-panel').forEach(p => p.hidden = (p.dataset.panel !== f));
    if (!quiet && window.RemoteHost) RemoteHost.changed();
}

function buildPanels(features) {
    document.querySelectorAll('.editor-panel').forEach(p => {
        p.innerHTML = '';
        p.hidden = true;
    });
    features.forEach(f => {
        const panel = document.querySelector(`.editor-panel[data-panel="${f}"]`);
        if (!panel) return;
        const builder = panelBuilders[f];
        if (builder) builder(panel, state.currentStage);
    });
}

function panelHeader(titleKey, actionHtml = '') {
    return `<div class="panel-header"><h2 class="panel-title">${escHtml(t(titleKey))}</h2>${actionHtml}</div>`;
}

// ───── PANEL BUILDERS ─────
const panelBuilders = {

    poll(panel, stage) {
        panel.innerHTML = panelHeader('feature.poll', `
        <button class="btn btn-primary" type="button" id="new-poll-btn">
          <span data-icon="plus"></span>${escHtml(t('poll.new'))}
        </button>`) + '<div id="polls-list"></div>';
        hydrateIcons(panel);
        panel.querySelector('#new-poll-btn').onclick = () => openNewPollForm(panel, stage);
        loadPolls(panel, stage);
    },

    wordcloud(panel, stage) {
        panel.innerHTML = panelHeader('feature.wordcloud') + `
      <div class="panel-card">
        <div class="wordcloud-canvas" id="wc-canvas"><span class="wc-hint">${escHtml(t('wordcloud.hint'))}</span></div>
        <div class="wc-preview-row">
          <button class="btn btn-secondary" type="button" id="wc-clear">${escHtml(t('wordcloud.clear'))}</button>
        </div>
      </div>`;
        loadWordCloud(panel, stage);
        panel.querySelector('#wc-clear').onclick = () => {
            document.getElementById('wc-canvas').innerHTML = `<span class="wc-hint">${escHtml(t('wordcloud.cleared'))}</span>`;
        };
    },

    qa(panel, stage) {
        panel.innerHTML = panelHeader('feature.qa') + '<div id="qa-list"></div>';
        loadQA(panel, stage);
    },

    quiz(panel, stage) {
        panel.innerHTML = panelHeader('feature.quiz', `
        <button class="btn btn-primary" type="button" id="new-quiz-btn">
          <span data-icon="plus"></span>${escHtml(t('quiz.new'))}
        </button>`) + '<div id="quiz-list"></div>';
        hydrateIcons(panel);
        panel.querySelector('#new-quiz-btn').onclick = () => openNewQuizForm(panel, stage);
        loadQuiz(panel, stage);
    },

    survey(panel, stage) {
        panel.innerHTML = panelHeader('feature.survey', `
        <button class="btn btn-primary" type="button" id="new-survey-btn">
          <span data-icon="plus"></span>${escHtml(t('survey.new'))}
        </button>`) + '<div id="survey-list"></div>';
        hydrateIcons(panel);
        panel.querySelector('#new-survey-btn').onclick = () => openNewSurveyForm(panel, stage);
        loadSurvey(panel, stage);
    },

    reaction(panel, stage) {
        panel.innerHTML = panelHeader('feature.reaction') + `
      <div class="panel-card">
        <div class="panel-card-head">
          <div>
            <h3 class="panel-subtitle">${escHtml(t('reactions.set-title'))}</h3>
            <p class="panel-note">${escHtml(t('reactions.set-note'))}</p>
          </div>
          <button class="btn btn-primary btn-sm" type="button" id="rxn-add-btn">
            <span data-icon="plus-circle"></span>${escHtml(t('reactions.add'))}
          </button>
        </div>
        <div class="reactions-grid" id="reactions-grid"></div>
        <div class="reaction-set-foot">
          <label class="switch-row">
            <input type="checkbox" id="rxn-audience-toggle" />
            <span class="switch" aria-hidden="true"></span>
            <span>${escHtml(t('reactions.allow-audience'))}</span>
          </label>
          <button class="btn btn-ghost btn-sm" type="button" id="rxn-reset-btn">
            <span data-icon="refresh"></span>${escHtml(t('reactions.reset'))}
          </button>
        </div>
      </div>
      <div class="panel-card" id="rxn-audience-card" hidden>
        <h3 class="panel-subtitle">${escHtml(t('reactions.audience-title'))}</h3>
        <p class="panel-note">${escHtml(t('reactions.audience-note'))}</p>
        <div class="reactions-grid" id="reactions-audience-grid"></div>
      </div>`;
        hydrateIcons(panel);
        panel.querySelector('#rxn-add-btn').onclick = () => {
            const set = stageReactionSet(state.currentStage);
            if (set.length >= MAX_REACTION_SET) return toast(t('reactions.set-full', { count: MAX_REACTION_SET }), 'error');
            openIconPicker({
                title: t('reactions.picker-title'),
                exclude: set,
                onPick: name => saveReactionSet([...stageReactionSet(state.currentStage), name])
            });
        };
        panel.querySelector('#rxn-reset-btn').onclick = () => saveReactionSet(DEFAULT_REACTIONS.slice());
        const toggle = panel.querySelector('#rxn-audience-toggle');
        toggle.checked = stageAllowsAudience(stage);
        toggle.onchange = () => saveReactionSettings({ allowAudienceReactions: toggle.checked });
        renderReactionSet([]);
        loadReactions(stage);
    },

    chat(panel, stage) {
        panel.innerHTML = panelHeader('feature.chat', `<button class="btn btn-secondary btn-sm" type="button" id="clear-chat-btn">${escHtml(t('chat.clear'))}</button>`) + `
      <div class="panel-card">
        <div class="chat-messages" id="chat-msgs"></div>
      </div>`;
        loadChat(panel, stage);
        panel.querySelector('#clear-chat-btn').onclick = async () => {
            if (!confirm(t('chat.clear-confirm'))) return;
            await apiPost('/api/interactions/chat', {
                action: 'clear',
                stageId: stage.id
            }, true);
            document.getElementById('chat-msgs').innerHTML = '';
            toast(t('chat.cleared'), 'success');
        };
    },

    comment(panel, stage) {
        panel.innerHTML = panelHeader('feature.comment') + '<div id="comments-list"></div>';
        loadComments(panel, stage);
    }
};

function emptyPanel(iconName, key) {
    return `<div class="empty-panel"><span data-icon="${iconName}"></span><p>${escHtml(t(key))}</p></div>`;
}

function timeOf(iso) {
    return new Date(iso).toLocaleTimeString(window.i18n ? i18n.getLocale() : 'en-SG', { hour: '2-digit', minute: '2-digit' });
}

// ───── DATA LOADERS ─────
async function loadPolls(panel, stage) {
    try {
        const data = await apiGet(`/api/interactions/poll?stageId=${stage.id}`, true);
        renderPolls(panel, data.polls || [], stage);
    } catch {
        toast(t('toast.polls-failed'), 'error');
    }
}

function renderPolls(panel, polls, stage) {
    const list = panel.querySelector('#polls-list');
    if (!list) return;
    if (window.RemoteHost) RemoteHost.setData('polls', polls);
    if (!polls.length) {
        list.innerHTML = emptyPanel('poll', 'poll.empty');
        hydrateIcons(list);
        return;
    }
    list.innerHTML = '';
    polls.forEach(poll => {
        const totalVotes = poll.options.reduce((s, o) => s + (o.votes || 0), 0);
        const card = document.createElement('div');
        card.className = 'panel-card';
        card.innerHTML = `
      <div class="poll-question">${escHtml(poll.question)}</div>
      <div class="poll-options">
        ${poll.options.map(o => {
          const pct = totalVotes ? Math.round((o.votes || 0) / totalVotes * 100) : 0;
          return `<div class="poll-option-row">
            <span class="poll-option-text">${escHtml(o.text)}</span>
            <div class="poll-bar-wrap"><div class="poll-bar" style="width:${pct}%"></div></div>
            <span class="poll-count">${formatNumber(o.votes || 0)}</span>
          </div>`;
        }).join('')}
      </div>
      <div class="poll-actions">
        <span class="poll-meta">${escHtml(t('poll.votes', { count: totalVotes }))}</span>
        <button class="toggle-pill ${poll.is_active ? 'on' : ''}" type="button" aria-pressed="${!!poll.is_active}" data-poll-id="${poll.id}" data-action="toggle">${escHtml(t(poll.is_active ? 'common.active' : 'common.inactive'))}</button>
        <button class="toggle-pill danger" type="button" data-poll-id="${poll.id}" data-action="delete">${escHtml(t('common.delete'))}</button>
      </div>`;
        card.querySelectorAll('[data-action]').forEach(btn => {
            btn.onclick = () => pollAction(btn.dataset.pollId, btn.dataset.action, panel, stage);
        });
        list.appendChild(card);
    });
}

async function pollAction(pollId, action, panel, stage) {
    if (action === 'delete' && !confirm(t('poll.delete-confirm'))) return;
    try {
        await apiPost('/api/interactions/poll', {
            action,
            pollId,
            stageId: stage.id
        }, true);
        loadPolls(panel, stage);
    } catch {
        toast(t('toast.action-failed'), 'error');
    }
}

function openNewPollForm(panel, stage) {
    if (panel.querySelector('[data-creation-form]')) return;
    const form = document.createElement('div');
    form.className = 'panel-card creation-card';
    form.dataset.creationForm = '1';
    form.innerHTML = `
    <div class="form-group"><label class="form-label" for="nq-question">${escHtml(t('poll.question'))}</label><input class="form-input" id="nq-question" placeholder="${escHtml(t('poll.question-placeholder'))}" /></div>
    <div class="form-group"><label class="form-label" for="nq-options">${escHtml(t('poll.options'))}</label><textarea class="form-input form-textarea" id="nq-options" placeholder="${escHtml(t('poll.options-placeholder'))}"></textarea></div>
    <div class="publish-actions"><button class="btn btn-secondary" type="button" id="nq-cancel">${escHtml(t('common.cancel'))}</button><button class="btn btn-primary" type="button" id="nq-submit">${escHtml(t('poll.create'))}</button></div>`;
    panel.querySelector('#polls-list').prepend(form);
    form.querySelector('#nq-question').focus();
    form.querySelector('#nq-cancel').onclick = () => form.remove();
    form.querySelector('#nq-submit').onclick = async () => {
        const question = form.querySelector('#nq-question').value.trim();
        const optionLines = form.querySelector('#nq-options').value.trim().split('\n').map(s => s.trim()).filter(Boolean);
        if (!question || optionLines.length < 2) return toast(t('poll.need-options'), 'error');
        try {
            await apiPost('/api/interactions/poll', {
                action: 'create',
                stageId: stage.id,
                question,
                options: optionLines
            }, true);
            form.remove();
            loadPolls(panel, stage);
            toast(t('poll.created'), 'success');
        } catch {
            toast(t('poll.create-failed'), 'error');
        }
    };
}

async function loadQA(panel, stage) {
    try {
        const data = await apiGet(`/api/interactions/qa?stageId=${stage.id}`, true);
        renderQA(panel, data.questions || [], stage);
    } catch {
        toast(t('toast.qa-failed'), 'error');
    }
}

function renderQA(panel, questions, stage) {
    const list = panel.querySelector('#qa-list');
    if (!list) return;
    questions.sort((a, b) => (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes));
    if (window.RemoteHost) RemoteHost.setData('qa', questions);
    if (!questions.length) {
        list.innerHTML = emptyPanel('qa', 'qa.empty');
        hydrateIcons(list);
        return;
    }
    list.innerHTML = '';
    questions.forEach(q => {
        const card = document.createElement('div');
        card.className = 'panel-card' + (q.is_pinned ? ' is-pinned' : '');
        card.innerHTML = `
      <div class="qa-item">
        <div class="qa-votes">
          <span class="vote-count">${formatNumber(q.upvotes - q.downvotes)}</span>
        </div>
        <div class="qa-content">
          <div class="qa-question-text">${escHtml(q.question)}</div>
          <div class="qa-meta">
            <span>${escHtml(q.author_name || t('common.anonymous'))}</span>
            <span>${escHtml(timeOf(q.created_at))}</span>
            ${q.is_answered ? `<span class="qa-answered">${escHtml(t('qa.answered'))}</span>` : ''}
            ${q.is_pinned ? `<span class="qa-pinned">${escHtml(t('qa.pinned'))}</span>` : ''}
          </div>
        </div>
        <div class="qa-actions">
          <button class="toggle-pill ${q.is_answered ? 'on' : ''}" type="button" data-qa-id="${q.id}" data-action="answer">${escHtml(t(q.is_answered ? 'qa.answered' : 'qa.mark-done'))}</button>
          <button class="toggle-pill ${q.is_pinned ? 'on' : ''}" type="button" data-qa-id="${q.id}" data-action="pin">${escHtml(t(q.is_pinned ? 'qa.unpin' : 'qa.pin'))}</button>
          <button class="toggle-pill danger" type="button" data-qa-id="${q.id}" data-action="hide">${escHtml(t('common.hide'))}</button>
        </div>
      </div>`;
        card.querySelectorAll('[data-action]').forEach(btn => {
            btn.onclick = async () => {
                await apiPost('/api/interactions/qa', {
                    action: btn.dataset.action,
                    qaId: btn.dataset.qaId,
                    stageId: stage.id
                }, true);
                loadQA(panel, stage);
            };
        });
        list.appendChild(card);
    });
}

async function loadWordCloud(panel, stage) {
    try {
        const data = await apiGet(`/api/interactions/wordcloud?stageId=${stage.id}`, true);
        renderWordCloud(data.words || []);
    } catch {}
}

function renderWordCloud(words) {
    const canvas = document.getElementById('wc-canvas');
    if (!canvas) return;
    const freq = {};
    words.forEach(w => {
        freq[w.word] = (freq[w.word] || 0) + 1;
    });
    const max = Math.max(...Object.values(freq), 1);
    canvas.innerHTML = '';
    const entries = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 50);
    if (!entries.length) {
        canvas.innerHTML = `<span class="wc-hint">${escHtml(t('wordcloud.hint'))}</span>`;
        return;
    }
    entries.forEach(([word, count]) => {
        const size = 0.75 + (count / max) * 1.8;
        const span = document.createElement('span');
        span.className = 'cloud-word';
        span.textContent = word;
        span.style.fontSize = size + 'rem';
        span.style.opacity = 0.5 + (count / max) * 0.5;
        canvas.appendChild(span);
    });
}

// ───── REACTIONS ─────
async function loadReactions(stage) {
    try {
        const data = await apiGet(`/api/interactions/reaction?stageId=${stage.id}`, true);
        if (data.set && state.currentStage && state.currentStage.id === stage.id) {
            state.currentStage.settings = Object.assign({}, state.currentStage.settings, {
                reactions: data.set,
                allowAudienceReactions: !!data.allowAudience
            });
        }
        renderReactionSet(data.reactions || []);
    } catch {}
}

function renderReactionSet(reactions) {
    const grid = document.getElementById('reactions-grid');
    if (!grid) return;
    const counts = {};
    reactions.forEach(r => {
        counts[r.reaction_type] = r.count;
    });
    const set = stageReactionSet(state.currentStage);
    if (window.RemoteHost) RemoteHost.setData('reactions', reactions);
    grid.innerHTML = set.map((name, i) => `
      <div class="reaction-btn-big" data-reaction="${escHtml(name)}">
        <div class="reaction-icon" data-icon="${escHtml(name)}"></div>
        <span class="reaction-name">${escHtml(reactionLabel(name))}</span>
        <span class="reaction-count">${formatNumber(counts[name] || 0)}</span>
        <div class="reaction-tools">
          <button type="button" class="reaction-tool" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="${escHtml(t('reactions.move-earlier', { name: reactionLabel(name) }))}"><span data-icon="chevron-left" class="icon-directional"></span></button>
          <button type="button" class="reaction-tool" data-remove ${set.length < 2 ? 'disabled' : ''} aria-label="${escHtml(t('reactions.remove', { name: reactionLabel(name) }))}"><span data-icon="x-small"></span></button>
          <button type="button" class="reaction-tool" data-move="1" ${i === set.length - 1 ? 'disabled' : ''} aria-label="${escHtml(t('reactions.move-later', { name: reactionLabel(name) }))}"><span data-icon="chevron-right" class="icon-directional"></span></button>
        </div>
      </div>`).join('');
    hydrateIcons(grid);
    grid.onclick = e => {
        const btn = e.target.closest('button');
        if (!btn) return;
        const name = btn.closest('[data-reaction]').dataset.reaction;
        const list = stageReactionSet(state.currentStage).slice();
        const i = list.indexOf(name);
        if (btn.hasAttribute('data-remove')) list.splice(i, 1);
        else {
            const j = i + Number(btn.dataset.move);
            if (j < 0 || j >= list.length) return;
            [list[i], list[j]] = [list[j], list[i]];
        }
        saveReactionSet(list);
    };

    const toggle = document.getElementById('rxn-audience-toggle');
    if (toggle) toggle.checked = stageAllowsAudience(state.currentStage);

    // What the audience added on top of the set.
    const extras = reactions.filter(r => r.audience && !set.includes(r.reaction_type));
    const card = document.getElementById('rxn-audience-card');
    const extraGrid = document.getElementById('reactions-audience-grid');
    card.hidden = !extras.length && !stageAllowsAudience(state.currentStage);
    extraGrid.innerHTML = extras.length ? extras.map(r => `
      <div class="reaction-btn-big is-audience" data-reaction="${escHtml(r.reaction_type)}">
        <div class="reaction-icon" data-icon="${escHtml(r.reaction_type)}"></div>
        <span class="reaction-name">${escHtml(reactionLabel(r.reaction_type))}</span>
        <span class="reaction-count">${formatNumber(r.count)}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-promote>${escHtml(t('reactions.promote'))}</button>
      </div>`).join('') : `<p class="panel-note">${escHtml(t('reactions.audience-empty'))}</p>`;
    hydrateIcons(extraGrid);
    extraGrid.onclick = e => {
        const btn = e.target.closest('[data-promote]');
        if (!btn) return;
        const list = stageReactionSet(state.currentStage);
        if (list.length >= MAX_REACTION_SET) return toast(t('reactions.set-full', { count: MAX_REACTION_SET }), 'error');
        saveReactionSet([...list, btn.closest('[data-reaction]').dataset.reaction]);
    };
}

function saveReactionSet(list) {
    return saveReactionSettings({ reactions: list });
}

async function saveReactionSettings(changes) {
    const stage = state.currentStage;
    if (!stage) return;
    try {
        const data = await apiPost('/api/stages/settings', Object.assign({ stageId: stage.id }, changes), true);
        if (data.error) return toast(data.error, 'error');
        stage.settings = data.settings;
        const cached = state.stages.find(s => s.id === stage.id);
        if (cached) cached.settings = data.settings;
        toast(t('reactions.saved'), 'success', 1800);
        loadReactions(stage);
    } catch {
        toast(t('toast.action-failed'), 'error');
    }
}

// ───── CHAT / COMMENTS ─────
async function loadChat(panel, stage) {
    try {
        const data = await apiGet(`/api/interactions/chat?stageId=${stage.id}`, true);
        const msgs = document.getElementById('chat-msgs');
        if (!msgs) return;
        msgs.innerHTML = '';
        const list = data.messages || [];
        if (!list.length) msgs.innerHTML = `<p class="wc-hint">${escHtml(t('chat.empty'))}</p>`;
        list.forEach(m => appendChatMsg(m));
    } catch {}
}

function appendChatMsg(m) {
    const msgs = document.getElementById('chat-msgs');
    if (!msgs) return;
    msgs.querySelector('.wc-hint')?.remove();
    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.innerHTML = `<div class="chat-msg-author">${escHtml(m.author_name || t('common.anonymous'))}<span class="chat-msg-time">${escHtml(timeOf(m.created_at))}</span></div><div class="chat-msg-text">${escHtml(m.message)}</div>`;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
}

async function loadComments(panel, stage) {
    try {
        const data = await apiGet(`/api/interactions/comment?stageId=${stage.id}`, true);
        renderComments(panel, data.comments || [], stage);
    } catch {}
}

function renderComments(panel, comments, stage) {
    const list = panel.querySelector('#comments-list');
    if (!list) return;
    if (!comments.length) {
        list.innerHTML = emptyPanel('comment', 'comment.empty');
        hydrateIcons(list);
        return;
    }
    list.innerHTML = '';
    comments.sort((a, b) => (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes)).forEach(c => {
        const card = document.createElement('div');
        card.className = 'panel-card';
        card.innerHTML = `
      <div class="qa-item">
        <div class="qa-votes"><span class="vote-count">${formatNumber(c.upvotes - c.downvotes)}</span></div>
        <div class="qa-content">
          <div class="qa-question-text">${escHtml(c.content)}</div>
          <div class="qa-meta"><span>${escHtml(c.author_name || t('common.anonymous'))}</span><span>${escHtml(timeOf(c.created_at))}</span></div>
        </div>
        <button class="toggle-pill danger" type="button" data-comment-id="${c.id}">${escHtml(t('common.hide'))}</button>
      </div>`;
        card.querySelector('[data-comment-id]').onclick = async () => {
            await apiPost('/api/interactions/comment', {
                action: 'hide',
                commentId: c.id,
                stageId: stage.id
            }, true);
            loadComments(panel, stage);
        };
        list.appendChild(card);
    });
}

// ───── QUIZ ─────
async function loadQuiz(panel, stage) {
    try {
        const data = await apiGet(`/api/interactions/quiz?stageId=${stage.id}`, true);
        renderQuiz(panel, data.questions || [], stage);
    } catch {}
}

function renderQuiz(panel, questions, stage) {
    const list = panel.querySelector('#quiz-list');
    if (!list) return;
    if (window.RemoteHost) RemoteHost.setData('quiz', questions);
    if (!questions.length) {
        list.innerHTML = emptyPanel('quiz', 'quiz.empty');
        hydrateIcons(list);
        return;
    }
    list.innerHTML = '';
    questions.forEach(q => {
        const card = document.createElement('div');
        card.className = 'panel-card';
        const counts = q.answer_counts || {};
        const totalAnswers = Object.values(counts).reduce((s, n) => s + n, 0);
        card.innerHTML = `
      <div class="poll-question">${escHtml(q.question)}</div>
      <div class="poll-options">${(q.options || []).map(o => {
            const n = counts[o.id] || 0;
            const pct = totalAnswers ? Math.round(n / totalAnswers * 100) : 0;
            const isCorrect = o.id === q.correct_option_id;
            return `<div class="poll-option-row ${isCorrect ? 'correct' : ''}">
              <span class="poll-option-text">${escHtml(o.text)}</span>
              ${isCorrect ? `<span class="correct-mark" data-icon="check" title="${escHtml(t('quiz.correct-answer'))}"></span>` : ''}
              <div class="poll-bar-wrap"><div class="poll-bar" style="width:${pct}%"></div></div>
              <span class="poll-count">${formatNumber(n)}</span>
            </div>`;
        }).join('')}</div>
      <div class="poll-actions"><span class="poll-meta">${escHtml(t('quiz.meta', { points: q.points, seconds: q.time_limit_seconds }))} · ${escHtml(t('quiz.answers', { count: totalAnswers }))}</span>
        <button class="toggle-pill ${q.is_active ? 'on' : ''}" type="button" aria-pressed="${!!q.is_active}" data-quiz-id="${q.id}" data-action="toggle">${escHtml(t(q.is_active ? 'common.active' : 'quiz.activate'))}</button>
      </div>`;
        hydrateIcons(card);
        card.querySelector('[data-action]').onclick = async () => {
            await apiPost('/api/interactions/quiz', {
                action: 'toggle',
                quizId: q.id,
                stageId: stage.id
            }, true);
            loadQuiz(panel, stage);
        };
        list.appendChild(card);
    });
}

function openNewQuizForm(panel, stage) {
    if (panel.querySelector('[data-creation-form]')) return;
    const form = document.createElement('div');
    form.className = 'panel-card creation-card';
    form.dataset.creationForm = '1';
    form.innerHTML = `
    <div class="form-group"><label class="form-label" for="nqz-q">${escHtml(t('quiz.question'))}</label><input class="form-input" id="nqz-q" placeholder="${escHtml(t('quiz.question-placeholder'))}" /></div>
    <div class="form-group"><label class="form-label" for="nqz-opts">${escHtml(t('poll.options'))}</label><textarea class="form-input form-textarea" id="nqz-opts" placeholder="${escHtml(t('quiz.options-placeholder'))}"></textarea></div>
    <div class="form-group"><label class="form-label" for="nqz-correct">${escHtml(t('quiz.correct'))}</label><input class="form-input" id="nqz-correct" placeholder="${escHtml(t('quiz.correct-placeholder'))}" /></div>
    <div class="form-row">
      <div class="form-group"><label class="form-label" for="nqz-pts">${escHtml(t('quiz.points'))}</label><input class="form-input" id="nqz-pts" type="number" value="10" min="1" /></div>
      <div class="form-group"><label class="form-label" for="nqz-time">${escHtml(t('quiz.time'))}</label><input class="form-input" id="nqz-time" type="number" value="30" min="5" /></div>
    </div>
    <div class="publish-actions"><button class="btn btn-secondary" type="button" id="nqz-cancel">${escHtml(t('common.cancel'))}</button><button class="btn btn-primary" type="button" id="nqz-submit">${escHtml(t('quiz.add'))}</button></div>`;
    panel.querySelector('#quiz-list').prepend(form);
    form.querySelector('#nqz-q').focus();
    form.querySelector('#nqz-cancel').onclick = () => form.remove();
    form.querySelector('#nqz-submit').onclick = async () => {
        const question = form.querySelector('#nqz-q').value.trim();
        const opts = form.querySelector('#nqz-opts').value.trim().split('\n').map(s => s.trim()).filter(Boolean);
        const correct = form.querySelector('#nqz-correct').value.trim();
        const points = parseInt(form.querySelector('#nqz-pts').value) || 10;
        const time = parseInt(form.querySelector('#nqz-time').value) || 30;
        if (!question || opts.length < 2 || !correct) return toast(t('quiz.need-fields'), 'error');
        if (!opts.includes(correct)) return toast(t('quiz.correct-must-match'), 'error');
        try {
            await apiPost('/api/interactions/quiz', {
                action: 'create',
                stageId: stage.id,
                question,
                options: opts,
                correctOption: correct,
                points,
                timeLimitSeconds: time
            }, true);
            form.remove();
            loadQuiz(panel, stage);
            toast(t('quiz.added'), 'success');
        } catch {
            toast(t('toast.action-failed'), 'error');
        }
    };
}

// ───── SURVEY ─────
async function loadSurvey(panel, stage) {
    try {
        const data = await apiGet(`/api/interactions/survey?action=list&stage_id=${stage.id}`, true);
        const surveys = data.surveys || [];
        const responseSets = await Promise.all(
            surveys.map(s => apiGet(`/api/interactions/survey?action=responses&survey_id=${s.id}`, true).then(r => r.responses || []).catch(() => []))
        );
        renderSurvey(panel, surveys, responseSets, stage);
    } catch {
        toast(t('toast.surveys-failed'), 'error');
    }
}

function renderSurvey(panel, surveys, responseSets, stage) {
    const list = panel.querySelector('#survey-list');
    if (!list) return;
    if (window.RemoteHost) RemoteHost.setData('surveys', surveys.map((s, i) => Object.assign({}, s, { responses: (responseSets[i] || []).length })));
    if (!surveys.length) {
        list.innerHTML = emptyPanel('survey', 'survey.empty');
        hydrateIcons(list);
        return;
    }
    list.innerHTML = '';
    surveys.forEach((survey, si) => {
        const responses = responseSets[si] || [];
        const qs = survey.questions || [];
        const card = document.createElement('div');
        card.className = 'panel-card';

        const responsesHtml = qs.length && responses.length ? qs.map((q, qi) => {
            const answers = responses.map(r => (r.answers || [])[qi]).filter(a => a);
            if (!answers.length) return '';
            return `<div class="survey-question-block">
              <div class="survey-question-label">${escHtml(q.question)}</div>
              ${answers.map(a => `<div class="survey-answer">${escHtml(a)}</div>`).join('')}
            </div>`;
        }).join('') : '';

        card.innerHTML = `
      <div class="poll-question">${escHtml(survey.title)}</div>
      <div class="survey-question-label">${escHtml(t('survey.questions', { count: qs.length }))} · ${escHtml(t('survey.responses', { count: responses.length }))}</div>
      ${responsesHtml ? `<div class="survey-responses">${responsesHtml}</div>` : ''}
      <div class="poll-actions">
        <button class="toggle-pill ${survey.is_active ? 'on' : ''}" type="button" aria-pressed="${!!survey.is_active}" data-survey-id="${survey.id}" data-action="toggle">${escHtml(t(survey.is_active ? 'common.active' : 'common.inactive'))}</button>
        <button class="toggle-pill danger" type="button" data-survey-id="${survey.id}" data-action="delete">${escHtml(t('common.delete'))}</button>
      </div>`;
        card.querySelector('[data-action="toggle"]').onclick = async () => {
            try {
                await apiPost('/api/interactions/survey', { action: 'toggle', survey_id: survey.id, is_active: !survey.is_active, stage_id: stage.id }, true);
                loadSurvey(panel, stage);
            } catch { toast(t('toast.action-failed'), 'error'); }
        };
        card.querySelector('[data-action="delete"]').onclick = async () => {
            if (!confirm(t('survey.delete-confirm'))) return;
            try {
                await apiPost('/api/interactions/survey', { action: 'delete', survey_id: survey.id, stage_id: stage.id }, true);
                loadSurvey(panel, stage);
            } catch { toast(t('toast.action-failed'), 'error'); }
        };
        list.appendChild(card);
    });
}

function openNewSurveyForm(panel, stage) {
    if (panel.querySelector('[data-creation-form]')) return;
    const form = document.createElement('div');
    form.className = 'panel-card creation-card';
    form.dataset.creationForm = '1';
    form.innerHTML = `
    <div class="form-group"><label class="form-label" for="nsv-title">${escHtml(t('survey.title'))}</label><input class="form-input" id="nsv-title" placeholder="${escHtml(t('survey.title-placeholder'))}" /></div>
    <div class="form-group"><label class="form-label" for="nsv-questions">${escHtml(t('survey.questions-label'))}</label><textarea class="form-input form-textarea" id="nsv-questions" placeholder="${escHtml(t('survey.questions-placeholder'))}"></textarea></div>
    <div class="publish-actions"><button class="btn btn-secondary" type="button" id="nsv-cancel">${escHtml(t('common.cancel'))}</button><button class="btn btn-primary" type="button" id="nsv-submit">${escHtml(t('survey.create'))}</button></div>`;
    panel.querySelector('#survey-list').prepend(form);
    form.querySelector('#nsv-title').focus();
    form.querySelector('#nsv-cancel').onclick = () => form.remove();
    form.querySelector('#nsv-submit').onclick = async () => {
        const title = form.querySelector('#nsv-title').value.trim();
        const questionLines = form.querySelector('#nsv-questions').value.trim().split('\n').map(s => s.trim()).filter(Boolean);
        if (!title || !questionLines.length) return toast(t('survey.need-fields'), 'error');
        const questions = questionLines.map(q => ({ question: q, type: 'text' }));
        try {
            await apiPost('/api/interactions/survey', { action: 'create', stage_id: stage.id, title, questions }, true);
            form.remove();
            loadSurvey(panel, stage);
            toast(t('survey.created'), 'success');
        } catch {
            toast(t('survey.create-failed'), 'error');
        }
    };
}

// ───── LIVE MANAGEMENT ─────
function updateLiveButtons() {
    const s = state.currentStage;
    document.getElementById('go-live-btn').hidden = s.is_live;
    document.getElementById('end-live-btn').hidden = !s.is_live;
    const linkBox = document.getElementById('live-link-box');
    if (s.is_live && s.slug) {
        linkBox.hidden = false;
        const url = `https://live.stage.uwuapps.org/${s.slug}`;
        const link = document.getElementById('live-link-url');
        link.href = url;
        link.textContent = url;
        document.getElementById('copy-link-btn').onclick = () => {
            navigator.clipboard.writeText(url);
            toast(t('toast.link-copied'), 'success');
        };
        document.getElementById('qr-code-btn').onclick = () => {
            const modal = document.getElementById('qr-modal');
            document.getElementById('qr-modal-url').textContent = url;
            const container = document.getElementById('qr-container');
            container.innerHTML = '';
            renderQr(container, url, 220);
            modal.hidden = false;
            document.getElementById('qr-modal-close').onclick = () => { modal.hidden = true; };
            modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
        };
    } else {
        linkBox.hidden = true;
    }
    bindLiveButtons();
    if (window.RemoteHost) RemoteHost.changed();
}

function renderQr(container, url, size) {
    if (typeof QRCodeStyling === 'undefined') {
        container.textContent = url;
        return;
    }
    const qrCode = new QRCodeStyling({
        width: size,
        height: size,
        data: url,
        image: '/SCL-main.png',
        qrOptions: { errorCorrectionLevel: 'H' },
        dotsOptions: { color: '#000000', type: 'square' },
        backgroundOptions: { color: '#ffffff' },
        imageOptions: { crossOrigin: 'anonymous', margin: 6, imageSize: 0.3 },
    });
    qrCode.append(container);
}

function bindLiveButtons() {
    document.getElementById('go-live-btn').onclick = () => {
        document.getElementById('slug-input').value = '';
        document.getElementById('slug-suggestions').innerHTML = '';
        document.getElementById('publish-modal').hidden = false;
        setTimeout(() => document.getElementById('slug-input').focus(), 30);
        document.getElementById('publish-confirm').onclick = confirmGoLive;
        document.getElementById('slug-input').onkeydown = e => { if (e.key === 'Enter') confirmGoLive(); };
        document.getElementById('slug-suggest-btn').onclick = suggestSlugs;
        document.getElementById('publish-cancel').onclick = () => {
            document.getElementById('publish-modal').hidden = true;
        };
        document.getElementById('publish-modal-close').onclick = () => {
            document.getElementById('publish-modal').hidden = true;
        };
        document.getElementById('publish-modal').onclick = e => {
            if (e.target === document.getElementById('publish-modal')) document.getElementById('publish-modal').hidden = true;
        };
    };
    document.getElementById('end-live-btn').onclick = () => {
        const modal = document.getElementById('end-session-modal');
        modal.hidden = false;
        const close = () => { modal.hidden = true; };
        document.getElementById('end-session-modal-close').onclick = close;
        document.getElementById('end-session-cancel').onclick = close;
        modal.onclick = e => { if (e.target === modal) close(); };
        document.getElementById('end-session-confirm').onclick = () => {
            close();
            const btn = document.getElementById('end-live-btn');
            btn.disabled = true;
            setTimeout(async () => {
                try {
                    const data = await apiPost('/api/stages/unpublish', {
                        stageId: state.currentStage.id
                    }, true);
                    btn.disabled = false;
                    if (data.error) {
                        toast(data.error, 'error');
                        return;
                    }
                    state.currentStage.is_live = false;
                    state.currentStage.slug = null;
                    updateStatusBadge();
                    updateLiveButtons();
                    toast(t('toast.session-ended'), 'success');
                } catch {
                    toast(t('toast.end-failed'), 'error');
                    btn.disabled = false;
                }
            }, 0);
        };
    };

    document.getElementById('delete-stage-btn').onclick = () => {
        const modal = document.getElementById('delete-stage-modal');
        modal.hidden = false;
        const close = () => { modal.hidden = true; };
        document.getElementById('delete-stage-modal-close').onclick = close;
        document.getElementById('delete-stage-cancel').onclick = close;
        modal.onclick = e => { if (e.target === modal) close(); };
        document.getElementById('delete-stage-confirm').onclick = () => {
            close();
            const btn = document.getElementById('delete-stage-btn');
            btn.disabled = true;
            setTimeout(async () => {
                try {
                    const data = await apiPost('/api/stages/delete', {
                        stageId: state.currentStage.id
                    }, true);
                    if (data.error) {
                        toast(data.error, 'error');
                        btn.disabled = false;
                        return;
                    }
                    toast(t('toast.stage-deleted'), 'success');
                    setTimeout(() => window.location.reload(), 800);
                } catch {
                    toast(t('toast.delete-failed'), 'error');
                    btn.disabled = false;
                }
            }, 0);
        };
    };
}

async function confirmGoLive() {
    const raw = document.getElementById('slug-input').value.trim();
    const slug = raw.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!slug) return toast(t('toast.need-slug'), 'error');
    try {
        const data = await apiPost('/api/stages/publish', {
            stageId: state.currentStage.id,
            slug
        }, true);
        if (data.error) return toast(data.error, 'error');
        state.currentStage.is_live = true;
        state.currentStage.slug = data.slug || slug;
        document.getElementById('publish-modal').hidden = true;
        updateStatusBadge();
        updateLiveButtons();
        toast(t('toast.now-live', { url: 'live.stage.uwuapps.org/' + state.currentStage.slug }), 'success');
    } catch {
        toast(t('toast.live-failed'), 'error');
    }
}

// ───── SLUG SUGGESTIONS ─────
// A friendly adjective and two nouns, from assets/slug-words.json (built from
// docs/wordlist.json by tools/make-slug-words.mjs).
let slugWords = null;

async function loadSlugWords() {
    if (slugWords) return slugWords;
    const res = await fetch('/assets/slug-words.json');
    slugWords = await res.json();
    return slugWords;
}

function randomIndex(n) {
    const limit = Math.floor(0x100000000 / n) * n;
    let x;
    do {
        [x] = crypto.getRandomValues(new Uint32Array(1));
    } while (x >= limit);
    return x % n;
}

function makeSlug(words) {
    const pick = list => list[randomIndex(list.length)];
    const first = pick(words.words);
    let second = pick(words.words);
    while (second === first) second = pick(words.words);
    return [pick(words.adjectives), first, second].join('-');
}

async function suggestSlugs() {
    const box = document.getElementById('slug-suggestions');
    try {
        const words = await loadSlugWords();
        const picks = new Set();
        while (picks.size < 3) picks.add(makeSlug(words));
        box.innerHTML = [...picks].map(s => `<button type="button" class="slug-chip" data-slug="${escHtml(s)}">${escHtml(s)}</button>`).join('');
        box.onclick = e => {
            const chip = e.target.closest('[data-slug]');
            if (!chip) return;
            const input = document.getElementById('slug-input');
            input.value = chip.dataset.slug;
            input.focus();
        };
    } catch {
        box.textContent = t('publish.suggest-failed');
    }
}

// ───── TOURS ─────
// The homepage has no tour; its demos speak for themselves.
const TOURS = {
    auth: {
        label: 'tour.page.auth',
        steps: [
            { el: '.auth-tabs', text: 'tour.auth.tabs' },
            { el: '#login-form:not([hidden]) .btn-primary, #register-form:not([hidden]) .btn-primary', text: 'tour.auth.submit' },
        ],
    },
    dashboard: {
        label: 'tour.page.dashboard',
        steps: [
            { el: '#new-stage-btn', text: 'tour.dashboard.new' },
            { el: '#stages-grid .stage-card', text: 'tour.dashboard.cards' },
            { el: '#stages-empty', text: 'tour.dashboard.empty' },
            { el: '[data-language-switcher] button', text: 'tour.common.language' },
            { el: '#tourBtn', text: 'tour.common.replay' },
        ],
    },
    editor: {
        label: 'tour.page.editor',
        steps: [
            { el: '#sidebar-nav', text: 'tour.editor.nav' },
            { el: '.editor-panel:not([hidden]) .panel-header', text: 'tour.editor.panel' },
            { el: '#go-live-btn, #end-live-btn', text: 'tour.editor.live' },
            { el: '#live-link-box', text: 'tour.editor.link' },
            { el: '#remote-btn', text: 'tour.editor.remote' },
        ],
    },
};

function initTours() {
    Tour.init({
        tours: TOURS,
        start: () => (state.user ? 'dashboard' : 'auth'),
        pages: {
            active: () => state.view,
            open: id => {
                if (id === 'editor' && !state.currentStage) return;
                if ((id === 'dashboard' || id === 'editor') && !state.user) return;
                showView(id);
            },
        },
        ready: id => (id === 'dashboard' ? stagesLoaded : true),
    });
}

// The tours this visitor can reach from where they are.
function reachableTour(id) {
    if (id === 'auth') return !state.user;
    if (id === 'dashboard') return !!state.user;
    if (id === 'editor') return !!state.currentStage && state.view === 'editor';
    return false;
}

function openTourPicks() {
    const picks = document.getElementById('tourPicks');
    picks.innerHTML = Tour.pickers(reachableTour);
    picks.onclick = e => {
        const btn = e.target.closest('[data-tour]');
        if (!btn) return;
        closeModal('tourModal');
        setTimeout(() => Tour.start(btn.dataset.tour), 300);
    };
    openModal('tourModal');
}

// ───── LANGUAGE CHANGE ─────
// Everything written by script is redrawn in place; nothing reloads.
function redrawForLanguage() {
    renderAuthChip();
    if (state.user) renderWelcome();
    if (stagesLoaded) renderStages();
    if (state.currentStage && state.view === 'editor') {
        const stage = state.currentStage;
        const active = state.activePanel;
        updateStatusBadge();
        buildSidebar(stage.features || []);
        buildPanels(stage.features || []);
        if (active) activatePanel(active, { quiet: true });
        updateLiveButtons();
    }
}

// ───── REALTIME (Supabase) ─────
// Realtime subscriptions are initialised once the Supabase client is
// available. Import the Supabase JS client in your HTML or via CDN
// and call initRealtime(stageId) after openEditor().
function initRealtime(stageId) {
    if (!window.supabase) return;
    const ch = window.supabase.channel(`stage:${stageId}`)
        .on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'uwustage_chat',
            filter: `stage_id=eq.${stageId}`
        }, payload => {
            if (payload.eventType === 'INSERT') appendChatMsg(payload.new);
        })
        .on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'uwustage_reactions',
            filter: `stage_id=eq.${stageId}`
        }, () => {
            loadReactions(state.currentStage);
        })
        .on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'uwustage_qa',
            filter: `stage_id=eq.${stageId}`
        }, () => {
            if (state.activePanel === 'qa') {
                const panel = document.querySelector('.editor-panel[data-panel="qa"]');
                if (panel) loadQA(panel, state.currentStage);
            }
        })
        .on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'uwustage_wordcloud',
            filter: `stage_id=eq.${stageId}`
        }, () => {
            if (state.activePanel === 'wordcloud') {
                const panel = document.querySelector('.editor-panel[data-panel="wordcloud"]');
                if (panel) loadWordCloud(panel, state.currentStage);
            }
        })
        .subscribe();
    state.realtimeChannels.push(ch);
}
