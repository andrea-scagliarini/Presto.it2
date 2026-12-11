// Pagina messaggi: elenco conversazioni, thread con aggiornamento periodico (richiede common.js)

const $ = (selector) => document.querySelector(selector);
const convList = $('#convList');
const layout = $('#msgLayout');
const gate = $('#msgGate');
const threadBody = $('#threadBody');
const threadForm = $('#threadForm');

let conversations = [];
let openId = null;
let lastMessageId = 0;
let pollTimer = null;

function timeLabel(iso) {
    const d = new Date(iso);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    return sameDay
        ? d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
        : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}

function renderList() {
    if (!conversations.length) {
        convList.innerHTML = '<p class="msgs__none">Nessuna conversazione. Apri un annuncio e scrivi al venditore.</p>';
        return;
    }
    convList.innerHTML = conversations.map((c) => `
        <button class="conv ${c.id === openId ? 'on' : ''}" data-id="${c.id}">
            <span class="conv__top"><b>${escapeHtml(c.other.name)}</b>${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</span>
            <span class="conv__ad">${escapeHtml(c.listing.name)} · ${c.role === 'buyer' ? 'stai acquistando' : 'stai vendendo'}</span>
            <span class="conv__last">${c.last ? (c.last.mine ? 'Tu: ' : '') + escapeHtml(c.last.body) : ''}</span>
        </button>`).join('');
}

async function loadList() {
    conversations = await api('/conversations');
    renderList();
    refreshUnread();
}

function bubble(m) {
    return `<div class="bubble ${m.mine ? 'bubble--me' : ''}" data-id="${m.id}"><p>${escapeHtml(m.body)}</p><small>${timeLabel(m.at)}${m.mine && m.read ? ' · letto' : ''}</small></div>`;
}

function atBottom() {
    return threadBody.scrollHeight - threadBody.scrollTop - threadBody.clientHeight < 80;
}

async function openConversation(id) {
    openId = id;
    clearTimeout(pollTimer);
    const { conversation, messages } = await api(`/conversations/${id}`);
    $('#threadEmpty').hidden = true;
    $('#threadHead').hidden = false;
    threadBody.hidden = false;
    threadForm.hidden = false;
    $('#threadWho').textContent = conversation.other.name;
    const ad = $('#threadAd');
    ad.textContent = conversation.listing.name;
    ad.href = `annunci.html?item=${conversation.listing.id}`;
    threadBody.innerHTML = messages.map(bubble).join('');
    lastMessageId = messages.length ? messages[messages.length - 1].id : 0;
    threadBody.scrollTop = threadBody.scrollHeight;
    layout.classList.add('msgs__layout--thread');
    history.replaceState(null, '', `?c=${id}`);
    const known = conversations.find((c) => c.id === id);
    if (known) known.unread = 0;
    renderList();
    refreshUnread();
    schedulePoll();
}

function schedulePoll() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(poll, 4000);
}

// ogni pochi secondi chiede solo i messaggi nuovi
async function poll() {
    if (!openId || document.hidden) { schedulePoll(); return; }
    try {
        const { messages } = await api(`/conversations/${openId}?after=${lastMessageId}`);
        if (messages.length) {
            const stick = atBottom();
            threadBody.insertAdjacentHTML('beforeend', messages.map(bubble).join(''));
            lastMessageId = messages[messages.length - 1].id;
            if (stick) threadBody.scrollTop = threadBody.scrollHeight;
            loadList();
        }
    } catch (e) { /* riprova al prossimo giro */ }
    schedulePoll();
}

convList.addEventListener('click', (event) => {
    const item = event.target.closest('.conv');
    if (item) openConversation(Number(item.dataset.id)).catch((e) => toast(e.message, 'alert'));
});

$('#threadBack').addEventListener('click', () => {
    layout.classList.remove('msgs__layout--thread');
    openId = null;
    clearTimeout(pollTimer);
    renderList();
});

threadForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = threadForm.elements.body;
    const body = input.value.trim();
    if (!body || !openId) return;
    input.disabled = true;
    try {
        const m = await api(`/conversations/${openId}/messages`, { method: 'POST', body: { body } });
        threadBody.insertAdjacentHTML('beforeend', bubble(m));
        lastMessageId = m.id;
        threadBody.scrollTop = threadBody.scrollHeight;
        input.value = '';
        loadList();
    } catch (error) {
        toast(error.message, 'alert');
    } finally {
        input.disabled = false;
        input.focus();
    }
});

async function start() {
    if (!getToken()) {
        layout.hidden = true;
        gate.hidden = false;
        return;
    }
    gate.hidden = true;
    layout.hidden = false;
    try {
        await loadList();
        const wanted = Number(new URLSearchParams(location.search).get('c'));
        if (wanted) await openConversation(wanted);
    } catch (error) {
        convList.innerHTML = `<p class="msgs__none">${escapeHtml(error.message)}</p>`;
    }
}

$('#msgLogin').addEventListener('click', () => openAuth('Accedi per vedere i tuoi messaggi.'));
authListeners.push(() => { openId = null; clearTimeout(pollTimer); start(); });
start();
