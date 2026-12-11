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
    img.onload = () => img.classList.add('loaded');
    img.onerror = () => {
        i += 1;
        if (i < sources.length) img.src = sources[i];
        else { img.onerror = null; img.classList.add('loaded'); }
    };
    img.src = sources[0];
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
                ${a.own ? '<span class="pcard__own">Tuo</span>' : ''}
                <span class="pcard__quick">Vedi dettagli</span>
            </a>
            <button class="pcard__fav ${isFav ? 'on' : ''}" aria-label="Salva nei preferiti" aria-pressed="${isFav}">${icon('heart')}</button>
            <div class="pcard__info">
                <span class="pcard__cat">${escapeHtml(a.category)}</span>
                <h3 class="pcard__name">${escapeHtml(a.name)}</h3>
                <p class="pcard__price">€ ${formatPrice(a.price)}</p>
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
if (getToken()) {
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
            ...found.map((a) => ({ html: `${icon('tag')}<span>${escapeHtml(a.name)}</span><small>${escapeHtml(a.category)} · € ${formatPrice(a.price)}</small>`, href: `${listingUrl}?item=${a.id}` })),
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
