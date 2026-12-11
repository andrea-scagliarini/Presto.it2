// Logica condivisa da tutte le pagine: tema, menu, ricerca con suggerimenti, preferiti, annunci utente, utilità

const root = document.documentElement;
const btnTheme = document.querySelector('#btnTheme');
const SITE_BASE = document.querySelector('script[src$="common.js"]').src.replace('resources/js/common.js', '');

// ---------- storage sicuro ----------
function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}
function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
}

// ---------- icone (sprite SVG inline nella pagina) ----------
function icon(name, cls = '') {
    return `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

// ---------- tema ----------
function setTheme(theme) {
    root.dataset.theme = theme;
    btnTheme.innerHTML = icon(theme === 'dark' ? 'sun' : 'moon');
    btnTheme.setAttribute('aria-label', theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#0f0f10' : '#ffffff';
    storageSet('theme', theme);
}
const preferred = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
setTheme(storageGet('theme') || preferred);
btnTheme.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));

// ---------- menu mobile ----------
const navLinks = document.querySelector('#navLinks');
const btnMenu = document.querySelector('#btnMenu');
function setMenu(open) {
    navLinks.classList.toggle('open', open);
    btnMenu.setAttribute('aria-expanded', open);
}
btnMenu.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
navLinks.addEventListener('click', (event) => { if (event.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setMenu(false); });

// voce di categoria attiva nel menu
(function markActiveCategory() {
    const cat = new URLSearchParams(location.search).get('cat');
    navLinks.querySelectorAll('a').forEach((a) => {
        const target = new URL(a.href).searchParams.get('cat');
        if (cat && target === cat) a.classList.add('active');
    });
})();

// ---------- header e torna su ----------
const nav = document.querySelector('#nav');
const toTop = document.querySelector('#toTop');
window.addEventListener('scroll', () => {
    nav.classList.toggle('nav--scrolled', window.scrollY > 8);
    toTop.classList.toggle('show', window.scrollY > 700);
}, { passive: true });
toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// ---------- comparsa allo scroll ----------
const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            entry.target.classList.add('in');
            revealObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.1 });

function observeReveals(scope = document) {
    scope.querySelectorAll('.reveal:not(.in)').forEach((el) => revealObserver.observe(el));
}
observeReveals();

// ---------- preferiti ----------
function getFavorites() {
    try { return JSON.parse(storageGet('favorites')) || []; } catch (e) { return []; }
}

function saveFavorites(ids) {
    storageSet('favorites', JSON.stringify(ids));
    updateFavCount();
}

// salva in locale subito (veloce, anche offline) e, se si è collegati, sincronizza con il server
function toggleFavorite(id) {
    const favs = getFavorites();
    const on = !favs.includes(id);
    saveFavorites(on ? [...favs, id] : favs.filter((f) => f !== id));
    if (getToken()) api(`/favorites/${id}`, { method: on ? 'PUT' : 'DELETE' }).catch(() => {});
    return on;
}

function updateFavCount() {
    const n = getFavorites().length;
    document.querySelectorAll('[data-fav-count]').forEach((el) => {
        el.textContent = n;
        el.hidden = n === 0;
    });
}
updateFavCount();
window.addEventListener('storage', (event) => { if (event.key === 'favorites') updateFavCount(); });

// il cuore di qualsiasi scheda prodotto funziona allo stesso modo in tutte le pagine
document.addEventListener('click', (event) => {
    const button = event.target.closest('.pcard__fav');
    if (!button) return;
    event.preventDefault();
    const id = Number(button.closest('.pcard').dataset.id);
    const on = toggleFavorite(id);
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', on);
    button.classList.remove('pop');
    void button.offsetWidth;
    if (on) button.classList.add('pop');
    toast(on ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti', 'heart');
    document.dispatchEvent(new CustomEvent('favchange', { detail: { id, on } }));
});

// ---------- formattazione ----------
function formatPrice(value) {
    return Number(value).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ---------- immagini ----------
// foto dell'annuncio, poi foto della categoria, poi una foto generica
function categorySlug(category) {
    return category.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

// small = scheda nell'elenco (WebP leggero); altrimenti dettaglio (WebP grande). Il JPG resta come ripiego.
function imageSources(annuncio, imgBase, small = false) {
    const slug = categorySlug(annuncio.category);
    return [
        ...(annuncio.photo ? [annuncio.photo] : []),
        `${imgBase}categories/${slug}${small ? '-sm' : ''}.webp`,
        `${imgBase}categories/${slug}.jpg`,
        `${imgBase}property-${(annuncio.id % 6) + 1}.jpg`,
    ];
}

function setImage(img, annuncio, imgBase, small = false) {
    const sources = imageSources(annuncio, imgBase, small);
    let i = 0;
    img.classList.remove('loaded');
    // le foto di categoria hanno due misure: il browser sceglie in base a schermo e densità
    const apply = (src) => {
        const m = src.match(/^(.*categories\/[a-z0-9-]+?)(-sm)?\.webp$/);
        if (m) {
            img.sizes = img.dataset.sizes || (small ? '(max-width: 720px) 50vw, 280px' : '(max-width: 820px) 100vw, 560px');
            img.srcset = `${m[1]}-sm.webp 480w, ${m[1]}.webp 960w`;
        } else {
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
        }
        img.src = src;
    };
    img.onload = () => img.classList.add('loaded');
    img.onerror = () => {
        i += 1;
        if (i < sources.length) apply(sources[i]);
        else { img.onerror = null; img.classList.add('loaded'); }
    };
    apply(sources[0]);
}

function hydrateImages(scope, list, imgBase) {
    scope.querySelectorAll('img[data-item]').forEach((img) => {
        const annuncio = list.find((a) => String(a.id) === img.dataset.item);
        if (annuncio) setImage(img, annuncio, imgBase, true);
    });
}

// scheda prodotto condivisa (home e annunci)
function productCard(a, favs, href, options = {}) {
    const isFav = favs.includes(a.id);
    return `
        <article class="pcard" data-id="${a.id}">
            <a class="pcard__media" href="${href}" aria-label="${escapeHtml(a.name)}, € ${formatPrice(a.price)}">
                <img data-item="${a.id}" alt="${escapeHtml(a.name)}" width="400" height="400" loading="${options.eager ? 'eager' : 'lazy'}" decoding="async">
                ${a.own ? '<span class="pcard__own">Tuo</span>' : isNew(a) ? '<span class="pcard__own pcard__new">Nuovo</span>' : ''}
                <span class="pcard__quick">Vedi dettagli</span>
            </a>
            <button class="pcard__fav ${isFav ? 'on' : ''}" aria-label="Salva nei preferiti" aria-pressed="${isFav}">${icon('heart')}</button>
            <div class="pcard__info">
                <span class="pcard__cat">${escapeHtml(a.category)}</span>
                <h3 class="pcard__name">${escapeHtml(a.name)}</h3>
                <p class="pcard__price">€ ${formatPrice(a.price)}</p>
                ${a.city ? `<span class="pcard__city">${icon('pin')} ${escapeHtml(a.city)}</span>` : ''}
            </div>
        </article>`;
}

// ---------- toast ----------
function toast(message, iconName = 'check') {
    let box = document.querySelector('.toasts');
    if (!box) {
        box = document.createElement('div');
        box.className = 'toasts';
        box.setAttribute('role', 'status');
        document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${icon(iconName)} ${escapeHtml(message)}`;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 2400);
}

// tiene il focus dentro un contenitore (modale) finché è aperto
function trapFocus(container, event) {
    if (event.key !== 'Tab') return;
    const items = container.querySelectorAll('button:not([hidden]), a[href], input, select, [tabindex]:not([tabindex="-1"])');
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
}

document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

// ---------- annunci pubblicati dall'utente (salvati nel browser) ----------
function getUserAds() {
    try { return JSON.parse(storageGet('userAds')) || []; } catch (e) { return []; }
}
function saveUserAds(ads) {
    storageSet('userAds', JSON.stringify(ads));
}

// ---------- server Laravel: accesso, token, richieste ----------
const API_BASE = storageGet('apiBase') || `http://${location.hostname || 'localhost'}:8000/api`;
const authListeners = [];
let apiOnline = false;

function getToken() { return storageGet('authToken'); }
function getUser() { try { return JSON.parse(storageGet('authUser')); } catch (e) { return null; } }

function setAuth(user, token) {
    if (user && token) { storageSet('authUser', JSON.stringify(user)); storageSet('authToken', token); }
    else { try { localStorage.removeItem('authUser'); localStorage.removeItem('authToken'); } catch (e) {} }
    renderAccount();
    authListeners.forEach((fn) => fn(user));
}

async function api(path, { method = 'GET', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (body) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    let response;
    try {
        response = await fetch(API_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    } catch (e) {
        const error = new Error('Server non raggiungibile. Avvia il backend Laravel (php artisan serve).');
        error.offline = true;
        throw error;
    }
    apiOnline = true;
    const json = await response.json().catch(() => null);
    if (!response.ok) {
        if (response.status === 401 && token) setAuth(null, null);
        const error = new Error((json && json.message) || 'Operazione non riuscita.');
        error.status = response.status;
        error.errors = (json && json.errors) || {};
        throw error;
    }
    return json;
}

// unisce i preferiti locali con quelli del server e salva il risultato ovunque
async function syncFavorites() {
    try {
        const ids = await api('/favorites/sync', { method: 'POST', body: { ids: getFavorites() } });
        saveFavorites(ids.map(Number));
        document.dispatchEvent(new CustomEvent('favchange', { detail: { id: null, on: true } }));
    } catch (e) { /* si resta con i preferiti locali */ }
}

async function refreshUnread() {
    const badge = document.querySelector('[data-msg-count]');
    if (!badge) return;
    if (!getToken()) { badge.hidden = true; return; }
    try {
        const { unread } = await api('/conversations/unread');
        badge.textContent = unread;
        badge.hidden = unread === 0;
    } catch (e) { badge.hidden = true; }
}

// pulsante account (e messaggi) nell'header, creati da JS così valgono in ogni pagina
function renderAccount() {
    const box = document.querySelector('.site__actions');
    if (!box) return;
    let acc = document.querySelector('#accountBox');
    if (!acc) {
        acc = document.createElement('div');
        acc.id = 'accountBox';
        acc.className = 'account';
        box.insertBefore(acc, box.querySelector('#btnTheme'));
    }
    const user = getToken() ? getUser() : null;
    const msgUrl = `${SITE_BASE}resources/views/messaggi.html`;
    if (!user) {
        acc.innerHTML = `<button class="hbtn account__login" id="btnLogin" aria-label="Accedi o registrati">${icon('user')}<span>Accedi</span></button>`;
    } else {
        acc.innerHTML = `
            <a class="hbtn" href="${msgUrl}" aria-label="Messaggi">${icon('message')}<span class="badge" data-msg-count hidden>0</span></a>
            <button class="hbtn account__me" id="btnAccount" aria-haspopup="true" aria-expanded="false" aria-label="Account di ${escapeHtml(user.name)}">${icon('user')}<span>${escapeHtml(user.name.split(' ')[0])}</span></button>
            <div class="account__menu" id="accountMenu" hidden>
                <p><b>${escapeHtml(user.name)}</b><small>${escapeHtml(user.email)}</small></p>
                <a href="${SITE_BASE}resources/views/miei-annunci.html">${icon('tag')} I miei annunci</a>
                <a href="${msgUrl}">${icon('message')} I miei messaggi</a>
                <a href="${SITE_BASE}resources/views/annunci.html?fav=1">${icon('heart')} Preferiti</a>
                <button type="button" id="btnLogout">${icon('logout')} Esci</button>
            </div>`;
        refreshUnread();
    }
}

document.addEventListener('click', async (event) => {
    if (event.target.closest('#btnLogin')) { openAuth(); return; }
    if (event.target.closest('#btnAccount')) {
        const menu = document.querySelector('#accountMenu');
        menu.hidden = !menu.hidden;
        document.querySelector('#btnAccount').setAttribute('aria-expanded', !menu.hidden);
        return;
    }
    if (event.target.closest('#btnLogout')) {
        try { await api('/logout', { method: 'POST' }); } catch (e) {}
        setAuth(null, null);
        toast('Hai effettuato l\'uscita', 'logout');
        return;
    }
    const menu = document.querySelector('#accountMenu');
    if (menu && !menu.hidden && !event.target.closest('#accountBox')) menu.hidden = true;
});

// ---------- modale accesso / registrazione ----------
let authModal = null;
let authResolve = null;

function buildAuthModal() {
    authModal = document.createElement('div');
    authModal.className = 'modal';
    authModal.id = 'authModal';
    authModal.setAttribute('role', 'dialog');
    authModal.setAttribute('aria-modal', 'true');
    authModal.setAttribute('aria-labelledby', 'authTitle');
    authModal.innerHTML = `
        <form class="sell" id="authForm" novalidate>
            <button type="button" class="icon-btn modal__close" id="authClose" aria-label="Chiudi">${icon('x')}</button>
            <h3 id="authTitle">Accedi a Presto.it</h3>
            <p class="sell__hint" id="authHint">Per scrivere ai venditori, pubblicare annunci e sincronizzare i preferiti.</p>
            <div class="tabs" role="tablist">
                <button type="button" role="tab" class="tabs__tab on" data-mode="login" aria-selected="true">Accedi</button>
                <button type="button" role="tab" class="tabs__tab" data-mode="register" aria-selected="false">Registrati</button>
            </div>
            <label class="sell__row" data-only="register">Nome
                <input class="field" name="name" autocomplete="name" maxlength="60">
                <small class="sell__err" data-err="name"></small>
            </label>
            <label class="sell__row">Email
                <input class="field" name="email" type="email" autocomplete="email" required>
                <small class="sell__err" data-err="email"></small>
            </label>
            <label class="sell__row">Password
                <input class="field" name="password" type="password" autocomplete="current-password" required minlength="8">
                <small class="sell__err" data-err="password"></small>
            </label>
            <label class="sell__row" data-only="register">Conferma password
                <input class="field" name="password_confirmation" type="password" autocomplete="new-password">
            </label>
            <small class="sell__err" data-err="form" role="alert"></small>
            <button class="btn btn--primary btn--block" type="submit" id="authSubmit">Accedi</button>
            <p class="sell__hint auth__demo">Prova subito: <b>giulia@presto.test</b> / <b>password</b></p>
        </form>`;
    document.body.appendChild(authModal);

    const form = authModal.querySelector('#authForm');
    let mode = 'login';
    const setMode = (next) => {
        mode = next;
        authModal.dataset.mode = next;
        authModal.querySelectorAll('.tabs__tab').forEach((t) => {
            t.classList.toggle('on', t.dataset.mode === next);
            t.setAttribute('aria-selected', t.dataset.mode === next);
        });
        authModal.querySelectorAll('[data-only]').forEach((el) => { el.hidden = el.dataset.only !== next; });
        form.elements.password.autocomplete = next === 'login' ? 'current-password' : 'new-password';
        authModal.querySelector('#authSubmit').textContent = next === 'login' ? 'Accedi' : 'Crea account';
        form.querySelectorAll('[data-err]').forEach((el) => { el.textContent = ''; });
    };
    setMode('login');
    authModal.querySelectorAll('.tabs__tab').forEach((t) => t.addEventListener('click', () => setMode(t.dataset.mode)));
    authModal.querySelector('#authClose').addEventListener('click', () => closeAuth(false));
    authModal.addEventListener('click', (event) => { if (event.target === authModal) closeAuth(false); });
    authModal.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') { event.stopPropagation(); closeAuth(false); }
        else trapFocus(authModal, event);
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        form.querySelectorAll('[data-err]').forEach((el) => { el.textContent = ''; });
        const submit = form.querySelector('#authSubmit');
        const payload = { email: form.elements.email.value.trim(), password: form.elements.password.value };
        if (mode === 'register') {
            payload.name = form.elements.name.value.trim();
            payload.password_confirmation = form.elements.password_confirmation.value;
        }
        submit.disabled = true;
        try {
            const result = await api(mode === 'login' ? '/login' : '/register', { method: 'POST', body: payload });
            setAuth(result.user, result.token);
            form.reset();
            closeAuth(true);
            toast(mode === 'login' ? `Bentornato, ${result.user.name.split(' ')[0]}!` : 'Account creato!', 'check');
            syncFavorites();
        } catch (error) {
            const fields = Object.keys(error.errors || {});
            fields.forEach((key) => {
                const slot = form.querySelector(`[data-err="${key}"]`) || form.querySelector('[data-err="form"]');
                if (slot && !slot.textContent) slot.textContent = error.errors[key][0];
            });
            if (!fields.length) form.querySelector('[data-err="form"]').textContent = error.message;
        } finally {
            submit.disabled = false;
        }
    });
}

// apre il modale; la promessa dice se l'accesso è riuscito (utile per "accedi, poi continua")
function openAuth(hint) {
    if (!authModal) buildAuthModal();
    if (hint) authModal.querySelector('#authHint').textContent = hint;
    authModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    authModal.querySelector('[name="email"]').focus();
    return new Promise((resolve) => { authResolve = resolve; });
}

function closeAuth(ok) {
    if (!authModal || !authModal.classList.contains('open')) return;
    authModal.classList.remove('open');
    if (!document.querySelector('.modal.open')) document.body.style.overflow = '';
    if (authResolve) { authResolve(ok); authResolve = null; }
}

// serve l'accesso: se manca apre il modale, poi dice se si può proseguire
async function requireLogin(hint) {
    if (getToken()) return true;
    return openAuth(hint);
}


// ---------- dettagli annuncio ----------
const CONDITIONS = { nuovo: 'Nuovo', usato: 'Usato', ricondizionato: 'Ricondizionato' };
const REPORT_REASONS = { truffa: 'Sembra una truffa', vietato: 'Oggetto vietato', duplicato: 'Annuncio duplicato', non_pertinente: 'Categoria o foto non pertinenti', altro: 'Altro' };

// "Nuovo" = pubblicato nelle ultime 48 ore
function isNew(a) {
    return a.created_at && Date.now() - new Date(a.created_at).getTime() < 48 * 3600 * 1000;
}
function dateLabel(iso) {
    if (!iso) return '';
    const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    if (days < 1) return 'Oggi';
    if (days === 1) return 'Ieri';
    if (days < 30) return `${days} giorni fa`;
    return new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
}
function adUrl(id) { return `${SITE_BASE}resources/views/annuncio.html?id=${id}`; }

// ---------- confronto annunci (fino a 3) ----------
const COMPARE_MAX = 3;
function getCompare() { try { return JSON.parse(storageGet('compare')) || []; } catch (e) { return []; } }
function toggleCompare(id) {
    const list = getCompare();
    if (list.includes(id)) { saveCompare(list.filter((x) => x !== id)); return true; }
    if (list.length >= COMPARE_MAX) { toast(`Puoi confrontare al massimo ${COMPARE_MAX} annunci`, 'alert'); return false; }
    saveCompare([...list, id]);
    return true;
}
function saveCompare(list) {
    storageSet('compare', JSON.stringify(list));
    renderCompareTray();
    document.dispatchEvent(new CustomEvent('comparechange'));
}
function renderCompareTray() {
    let tray = document.querySelector('#compareTray');
    const list = getCompare();
    if (!list.length) { if (tray) tray.hidden = true; return; }
    if (!tray) {
        tray = document.createElement('div');
        tray.id = 'compareTray';
        tray.className = 'ctray';
        document.body.appendChild(tray);
        tray.addEventListener('click', (event) => { if (event.target.closest('[data-clear]')) saveCompare([]); });
    }
    tray.hidden = false;
    tray.innerHTML = `${icon('compare')}<span><b>${list.length}</b> da confrontare</span>
        <a class="btn btn--accent btn--sm" href="${SITE_BASE}resources/views/confronta.html" ${list.length < 2 ? 'aria-disabled="true"' : ''}>Confronta</a>
        <button class="hbtn" data-clear aria-label="Svuota il confronto">${icon('x')}</button>`;
}
renderCompareTray();

// ---------- modali condivisi: scrivi al venditore, segnala ----------
function buildDialog(id, html) {
    const el = document.createElement('div');
    el.className = 'modal';
    el.id = id;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = html;
    document.body.appendChild(el);
    const close = () => {
        el.classList.remove('open');
        if (!document.querySelector('.modal.open')) document.body.style.overflow = '';
    };
    el.addEventListener('click', (event) => { if (event.target === el || event.target.closest('[data-close]')) close(); });
    el.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') { event.stopPropagation(); close(); }
        else trapFocus(el, event);
    });
    return { el, close, open: () => { el.classList.add('open'); document.body.style.overflow = 'hidden'; } };
}

let composeDialog = null;
// "Contatta il venditore": serve l'accesso, poi si scrive il primo messaggio
async function contactSeller(a) {
    if (a.own) { toast('Questo è un tuo annuncio', 'alert'); return; }
    if (!(await requireLogin('Accedi per scrivere al venditore.'))) return;
    if (!composeDialog) {
        composeDialog = buildDialog('composeModal', `
            <form class="sell" novalidate>
                <button type="button" class="icon-btn modal__close" data-close aria-label="Chiudi">${icon('x')}</button>
                <h3 data-title></h3>
                <p class="sell__hint" data-about></p>
                <label class="sell__row">Messaggio
                    <textarea class="field" name="body" rows="4" maxlength="2000" required></textarea>
                    <small class="sell__err" data-err="body" role="alert"></small>
                </label>
                <button class="btn btn--primary btn--block" type="submit">${icon('send')} Invia messaggio</button>
            </form>`);
        const form = composeDialog.el.querySelector('form');
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            const err = form.querySelector('[data-err="body"]');
            const body = form.elements.body.value.trim();
            if (!body) { err.textContent = 'Scrivi un messaggio.'; return; }
            const button = form.querySelector('button[type="submit"]');
            button.disabled = true;
            try {
                const { id } = await api(`/listings/${form.dataset.id}/conversation`, { method: 'POST', body: { body } });
                composeDialog.close();
                toast('Messaggio inviato', 'send');
                setTimeout(() => { location.href = `${SITE_BASE}resources/views/messaggi.html?c=${id}`; }, 600);
            } catch (error) {
                err.textContent = (error.errors && error.errors.body && error.errors.body[0]) || error.message;
            } finally { button.disabled = false; }
        });
    }
    const form = composeDialog.el.querySelector('form');
    form.dataset.id = a.id;
    form.querySelector('[data-title]').textContent = `Scrivi a ${a.seller ? a.seller.name : 'il venditore'}`;
    form.querySelector('[data-about]').textContent = `${a.name} — € ${formatPrice(a.price)}`;
    form.elements.body.value = `Ciao, è ancora disponibile "${a.name}"?`;
    form.querySelector('[data-err="body"]').textContent = '';
    composeDialog.open();
    form.elements.body.focus();
    form.elements.body.select();
}

let reportDialog = null;
async function reportAd(a) {
    if (a.own) { toast('Non puoi segnalare un tuo annuncio', 'alert'); return; }
    if (!(await requireLogin('Accedi per segnalare un annuncio.'))) return;
    if (!reportDialog) {
        reportDialog = buildDialog('reportModal', `
            <form class="sell" novalidate>
                <button type="button" class="icon-btn modal__close" data-close aria-label="Chiudi">${icon('x')}</button>
                <h3>Segnala annuncio</h3>
                <p class="sell__hint" data-about></p>
                <label class="sell__row">Motivo
                    <select class="field" name="reason">${Object.entries(REPORT_REASONS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
                    <small class="sell__err" data-err="reason"></small>
                </label>
                <label class="sell__row">Dettagli (facoltativi)
                    <textarea class="field" name="details" rows="3" maxlength="500"></textarea>
                </label>
                <small class="sell__err" data-err="form" role="alert"></small>
                <button class="btn btn--primary btn--block" type="submit">${icon('flag')} Invia segnalazione</button>
            </form>`);
        const form = reportDialog.el.querySelector('form');
        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            form.querySelectorAll('[data-err]').forEach((el) => { el.textContent = ''; });
            try {
                await api(`/listings/${form.dataset.id}/report`, { method: 'POST', body: { reason: form.elements.reason.value, details: form.elements.details.value.trim() || null } });
                reportDialog.close();
                toast('Grazie, abbiamo ricevuto la segnalazione', 'check');
            } catch (error) {
                const reason = error.errors && error.errors.reason;
                form.querySelector(reason ? '[data-err="reason"]' : '[data-err="form"]').textContent = reason ? reason[0] : error.message;
            }
        });
    }
    const form = reportDialog.el.querySelector('form');
    form.dataset.id = a.id;
    form.reset();
    form.querySelector('[data-about]').textContent = a.name;
    reportDialog.open();
    form.elements.reason.focus();
}


// ---------- foto multiple, galleria e zoom ----------
function adPhotos(a) {
    if (a.photos && a.photos.length) return a.photos.map((p) => p.url);
    return a.photo ? [a.photo] : [];
}

let lightbox = null;
// visore a tutto schermo: frecce, tastiera, swipe, clic per ingrandire e spostarsi col mouse
function openLightbox(urls, start = 0, alt = '') {
    if (!urls.length) return;
    if (!lightbox) {
        lightbox = document.createElement('div');
        lightbox.className = 'lightbox';
        lightbox.setAttribute('role', 'dialog');
        lightbox.setAttribute('aria-modal', 'true');
        lightbox.setAttribute('aria-label', 'Galleria foto');
        lightbox.innerHTML = `
            <button class="icon-btn lightbox__close" data-act="close" aria-label="Chiudi">${icon('x')}</button>
            <button class="icon-btn lightbox__nav lightbox__nav--prev" data-act="prev" aria-label="Foto precedente">${icon('chevron-left')}</button>
            <div class="lightbox__stage"><img alt=""></div>
            <button class="icon-btn lightbox__nav lightbox__nav--next" data-act="next" aria-label="Foto successiva">${icon('chevron-right')}</button>
            <p class="lightbox__count" aria-live="polite"></p>`;
        document.body.appendChild(lightbox);
    }
    const img = lightbox.querySelector('img');
    const stage = lightbox.querySelector('.lightbox__stage');
    let index = start;
    let zoomed = false;
    let touchX = null;

    const draw = () => {
        zoomed = false;
        stage.classList.remove('zoom');
        img.style.transformOrigin = '50% 50%';
        img.src = urls[index];
        img.alt = alt;
        lightbox.querySelector('.lightbox__count').textContent = urls.length > 1 ? `${index + 1} / ${urls.length}` : '';
        lightbox.querySelectorAll('[data-act="prev"], [data-act="next"]').forEach((b) => { b.hidden = urls.length < 2; });
    };
    const go = (d) => { index = (index + d + urls.length) % urls.length; draw(); };
    const close = () => {
        lightbox.classList.remove('open');
        document.removeEventListener('keydown', onKey, true);
        lightbox.onclick = lightbox.onmousemove = lightbox.ontouchstart = lightbox.ontouchend = null;
        if (!document.querySelector('.modal.open')) document.body.style.overflow = '';
        if (opener && document.contains(opener)) opener.focus();
    };
    const onKey = (event) => {
        if (event.key === 'Escape') { event.stopPropagation(); close(); }
        else if (event.key === 'ArrowLeft') { event.stopPropagation(); go(-1); }
        else if (event.key === 'ArrowRight') { event.stopPropagation(); go(1); }
    };
    const opener = document.activeElement;

    lightbox.onclick = (event) => {
        const act = event.target.closest('[data-act]');
        if (act) { ({ close, prev: () => go(-1), next: () => go(1) })[act.dataset.act](); return; }
        if (event.target === img) {
            zoomed = !zoomed;
            stage.classList.toggle('zoom', zoomed);
            const r = img.getBoundingClientRect();
            img.style.transformOrigin = `${((event.clientX - r.left) / r.width) * 100}% ${((event.clientY - r.top) / r.height) * 100}%`;
        } else if (event.target === lightbox || event.target === stage) close();
    };
    lightbox.onmousemove = (event) => {
        if (!zoomed) return;
        const r = img.getBoundingClientRect();
        img.style.transformOrigin = `${Math.min(100, Math.max(0, ((event.clientX - r.left) / r.width) * 100))}% ${Math.min(100, Math.max(0, ((event.clientY - r.top) / r.height) * 100))}%`;
    };
    lightbox.ontouchstart = (event) => { touchX = event.touches[0].clientX; };
    lightbox.ontouchend = (event) => {
        if (touchX === null || zoomed) return;
        const dx = event.changedTouches[0].clientX - touchX;
        touchX = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    };
    document.addEventListener('keydown', onKey, true);
    draw();
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    lightbox.querySelector('[data-act="close"]').focus();
}

// ---------- editor annuncio: pubblica o modifica (fino a 5 foto) ----------
const MAX_PHOTOS = 5;
const BASE_CATEGORIES = ['Abbigliamento', 'Arredamento', 'Elettronica', 'Giardinaggio', 'Immobili', 'Motori', 'Musica', 'Sport'];
let editorDialog = null;
let editorState = null;

// promessa: l'annuncio salvato dal server, oppure null se l'utente chiude senza salvare
async function openListingEditor(ad = null) {
    if (!(await requireLogin(ad ? 'Accedi per modificare il tuo annuncio.' : 'Accedi per pubblicare un annuncio.'))) return null;
    const known = await loadAnnunci().catch(() => []);
    const categories = [...new Set([...BASE_CATEGORIES, ...known.map((a) => a.category)])].sort((a, b) => a.localeCompare(b, 'it'));

    if (!editorDialog) {
        editorDialog = buildDialog('editorModal', `
            <form class="sell" novalidate>
                <button type="button" class="icon-btn modal__close" data-close aria-label="Chiudi">${icon('x')}</button>
                <h3 data-title></h3>
                <p class="sell__hint">L'annuncio sarà visibile a tutti gli utenti. Ci metti meno di un minuto.</p>
                <label class="sell__row">Titolo
                    <input class="field" name="name" maxlength="80" required placeholder="Es. Bicicletta da corsa">
                    <small class="sell__err" data-err="name"></small>
                </label>
                <div class="sell__split">
                    <label class="sell__row">Categoria<select class="field" name="category" required></select></label>
                    <label class="sell__row">Prezzo (€)
                        <input class="field" name="price" type="number" inputmode="decimal" min="0" step="0.01" required placeholder="0,00">
                        <small class="sell__err" data-err="price"></small>
                    </label>
                </div>
                <div class="sell__split">
                    <label class="sell__row">Città<input class="field" name="city" maxlength="60" placeholder="Es. Milano" autocomplete="address-level2"></label>
                    <label class="sell__row">Condizione
                        <select class="field" name="condition"><option value="usato">Usato</option><option value="nuovo">Nuovo</option><option value="ricondizionato">Ricondizionato</option></select>
                    </label>
                </div>
                <label class="sell__row">Descrizione (facoltativa)
                    <textarea class="field" name="description" rows="3" maxlength="1000" placeholder="Stato, dotazione, modalità di ritiro…"></textarea>
                    <small class="sell__err" data-err="description"></small>
                </label>
                <div class="sell__row">Foto <span class="sell__count" data-count></span>
                    <div class="thumbs" data-thumbs></div>
                    <label class="sell__photo sell__photo--add" data-add>
                        <input type="file" accept="image/*" multiple data-file>
                        <span>${icon('camera')} Aggiungi foto</span>
                    </label>
                    <small class="sell__err" data-err="photos"></small>
                </div>
                <small class="sell__err" data-err="form" role="alert"></small>
                <button class="btn btn--primary btn--block" type="submit" data-submit></button>
            </form>`);
        const form = editorDialog.el.querySelector('form');

        const total = () => editorState.existing.length + editorState.added.length;
        editorDialog.refreshThumbs = () => {
            const st = editorState;
            form.querySelector('[data-thumbs]').innerHTML = [
                ...st.existing.map((p, i) => `<figure class="thumb"><img src="${p.url}" alt="Foto ${i + 1}"><button type="button" data-rm-old="${p.id}" aria-label="Rimuovi foto">${icon('x')}</button></figure>`),
                ...st.added.map((u, i) => `<figure class="thumb"><img src="${u}" alt="Nuova foto ${i + 1}"><button type="button" data-rm-new="${i}" aria-label="Rimuovi foto">${icon('x')}</button></figure>`),
            ].join('');
            form.querySelector('[data-count]').textContent = `(${total()}/${MAX_PHOTOS})`;
            form.querySelector('[data-add]').hidden = total() >= MAX_PHOTOS;
        };
        form.addEventListener('click', (event) => {
            const old = event.target.closest('[data-rm-old]');
            const neu = event.target.closest('[data-rm-new]');
            if (old) {
                const id = Number(old.dataset.rmOld);
                editorState.existing = editorState.existing.filter((p) => p.id !== id);
                editorState.removed.push(id);
            } else if (neu) editorState.added.splice(Number(neu.dataset.rmNew), 1);
            else return;
            editorDialog.refreshThumbs();
        });
        form.querySelector('[data-file]').addEventListener('change', async (event) => {
            const files = [...event.target.files].slice(0, MAX_PHOTOS - total());
            event.target.value = '';
            for (const file of files) {
                try { editorState.added.push(await readPhoto(file)); } catch (e) { toast('Una foto non è valida', 'alert'); }
            }
            editorDialog.refreshThumbs();
        });

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            form.querySelectorAll('[data-err]').forEach((el) => { el.textContent = ''; });
            const name = form.elements.name.value.trim();
            const price = Number(form.elements.price.value);
            const errs = {
                name: name.length < 3 ? 'Inserisci un titolo di almeno 3 caratteri.' : '',
                price: !(price > 0) ? 'Inserisci un prezzo maggiore di zero.' : '',
            };
            Object.entries(errs).forEach(([k, v]) => { form.querySelector(`[data-err="${k}"]`).textContent = v; });
            if (errs.name || errs.price) { form.elements[errs.name ? 'name' : 'price'].focus(); return; }

            const body = {
                name, category: form.elements.category.value, price: price.toFixed(2),
                city: form.elements.city.value.trim() || null, condition: form.elements.condition.value,
                description: form.elements.description.value.trim() || null,
                photos: editorState.added,
            };
            const submit = form.querySelector('[data-submit]');
            submit.disabled = true;
            try {
                const saved = editorState.ad
                    ? await api(`/listings/${editorState.ad.id}`, { method: 'PUT', body: { ...body, remove_photos: editorState.removed } })
                    : await api('/listings', { method: 'POST', body });
                editorDialog.close();
                editorState.done(normalize(saved));
            } catch (error) {
                const fields = Object.keys(error.errors || {});
                fields.forEach((k) => {
                    const slot = form.querySelector(`[data-err="${k.split('.')[0]}"]`) || form.querySelector('[data-err="form"]');
                    if (!slot.textContent) slot.textContent = error.errors[k][0];
                });
                if (!fields.length) form.querySelector('[data-err="form"]').textContent = error.message;
            } finally { submit.disabled = false; }
        });
        // chiudendo senza salvare la promessa si risolve con null
        editorDialog.el.addEventListener('click', (event) => {
            if ((event.target === editorDialog.el || event.target.closest('[data-close]')) && editorState && editorState.done) editorState.done(null);
        });
        editorDialog.el.addEventListener('keydown', (event) => { if (event.key === 'Escape' && editorState && editorState.done) editorState.done(null); });
    }

    const form = editorDialog.el.querySelector('form');
    form.reset();
    form.querySelectorAll('[data-err]').forEach((el) => { el.textContent = ''; });
    form.elements.category.innerHTML = categories.map((c) => `<option>${escapeHtml(c)}</option>`).join('');
    form.querySelector('[data-title]').textContent = ad ? 'Modifica annuncio' : 'Pubblica un annuncio';
    form.querySelector('[data-submit]').innerHTML = ad ? `${icon('check')} Salva modifiche` : `${icon('bolt')} Pubblica ora`;
    if (ad) {
        form.elements.name.value = ad.name;
        form.elements.category.value = ad.category;
        form.elements.price.value = Number(ad.price).toFixed(2);
        form.elements.city.value = ad.city || '';
        form.elements.condition.value = ad.condition || 'usato';
        form.elements.description.value = ad.description || '';
    }
    return new Promise((resolve) => {
        editorState = { ad, existing: ad && ad.photos ? [...ad.photos] : [], added: [], removed: [], done: (result) => { editorState.done = null; resolve(result); } };
        editorDialog.refreshThumbs();
        editorDialog.open();
        form.elements.name.focus();
    });
}

// ---------- annunci: dal server se disponibile, altrimenti dal file statico ----------
let annunciPromise = null;
function normalize(a) {
    return { ...a, id: Number(a.id), price: Number(a.price) };
}

function loadAnnunci(url = `${SITE_BASE}annunci.json`) {
    if (!annunciPromise) {
        annunciPromise = api('/listings')
            .then((list) => {
                // con l'accesso, i preferiti del server diventano quelli locali
                if (getToken()) {
                    const favIds = list.filter((a) => a.favorited).map((a) => a.id);
                    const merged = [...new Set([...getFavorites(), ...favIds])];
                    if (merged.length !== favIds.length) syncFavorites();
                    else saveFavorites(favIds);
                }
                return list.map(normalize);
            })
            .catch((error) => {
                if (!error.offline) throw error;
                apiOnline = false;
                return fetch(url)
                    .then((response) => { if (!response.ok) throw new Error(response.status); return response.json(); })
                    .then((json) => [...getUserAds().slice().reverse().map((a) => ({ ...a, own: true })), ...json.map(normalize)]);
            })
            .catch((error) => { annunciPromise = null; throw error; });
    }
    return annunciPromise;
}

renderAccount();
if (getToken() && !getUser()) {
    api('/me').then((user) => { storageSet('authUser', JSON.stringify(user.user || user)); renderAccount(); }).catch(() => {});
}

// ridimensiona una foto scelta dall'utente così occupa poco spazio nel browser
function readPhoto(file, maxSide = 720) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
            const img = new Image();
            img.onerror = reject;
            img.onload = () => {
                const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL('image/jpeg', 0.78));
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

// ---------- ricerca nell'header con suggerimenti ----------
(function initSearch() {
    const form = document.querySelector('#siteSearchForm');
    const input = document.querySelector('#siteSearch');
    const list = document.querySelector('#suggest');
    if (!form) return;
    const listingUrl = new URL(form.getAttribute('action'), location.href).href;
    let active = -1;
    let rows = [];

    function close() {
        list.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        active = -1;
    }

    function mark() {
        list.querySelectorAll('li').forEach((li, i) => {
            li.classList.toggle('on', i === active);
            li.setAttribute('aria-selected', i === active);
        });
    }

    function draw(ads) {
        const q = input.value.trim().toLowerCase();
        if (!q) { close(); return; }
        const found = ads.filter((a) => a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)).slice(0, 6);
        rows = [
            ...found.map((a) => ({ html: `${icon('tag')}<span>${escapeHtml(a.name)}</span><small>${escapeHtml(a.category)} · € ${formatPrice(a.price)}</small>`, href: adUrl(a.id) })),
            { html: `${icon('search')}<span>Cerca “${escapeHtml(input.value.trim())}” in tutti gli annunci</span>`, href: `${listingUrl}?q=${encodeURIComponent(input.value.trim())}`, all: true },
        ];
        list.innerHTML = rows.map((r, i) => `<li role="option" data-i="${i}" class="${r.all ? 'hsearch__all' : ''}">${r.html}</li>`).join('');
        list.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        active = -1;
    }

    input.addEventListener('input', () => { loadAnnunci().then(draw).catch(close); });
    input.addEventListener('focus', () => { if (input.value.trim()) loadAnnunci().then(draw).catch(close); });
    input.addEventListener('keydown', (event) => {
        if (list.hidden) return;
        if (event.key === 'ArrowDown') { event.preventDefault(); active = (active + 1) % rows.length; mark(); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); active = (active - 1 + rows.length) % rows.length; mark(); }
        else if (event.key === 'Enter' && active >= 0) { event.preventDefault(); location.href = rows[active].href; }
        else if (event.key === 'Escape') close();
    });
    list.addEventListener('mousedown', (event) => {
        const li = event.target.closest('li');
        if (li) { event.preventDefault(); location.href = rows[Number(li.dataset.i)].href; }
    });
    document.addEventListener('click', (event) => { if (!form.contains(event.target)) close(); });
    form.addEventListener('submit', close);

    // "/" porta il focus sulla ricerca
    document.addEventListener('keydown', (event) => {
        if (event.key !== '/' || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
        if (document.querySelector('.modal.open')) return;
        event.preventDefault();
        input.focus();
    });
})();

// ---------- service worker: sito installabile e utilizzabile offline ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register(`${SITE_BASE}sw.js`).catch(() => {});
    });
}
