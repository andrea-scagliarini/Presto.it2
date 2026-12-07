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

function toggleFavorite(id) {
    const favs = getFavorites();
    const next = favs.includes(id) ? favs.filter((f) => f !== id) : [...favs, id];
    storageSet('favorites', JSON.stringify(next));
    updateFavCount();
    return next.includes(id);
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

function imageSources(annuncio, imgBase) {
    return [
        ...(annuncio.photo ? [annuncio.photo] : []),
        `${imgBase}annunci/${annuncio.id}.jpg`,
        `${imgBase}categories/${categorySlug(annuncio.category)}.jpg`,
        `${imgBase}property-${(annuncio.id % 6) + 1}.jpg`,
    ];
}

function setImage(img, annuncio, imgBase) {
    const sources = imageSources(annuncio, imgBase);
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
        if (annuncio) setImage(img, annuncio, imgBase);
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

// annunci del sito + quelli dell'utente (più recenti per primi); una sola richiesta per pagina
let annunciPromise = null;
function loadAnnunci(url = `${SITE_BASE}annunci.json`) {
    if (!annunciPromise) {
        annunciPromise = fetch(url)
            .then((response) => { if (!response.ok) throw new Error(response.status); return response.json(); })
            .then((json) => [...getUserAds().slice().reverse().map((a) => ({ ...a, own: true })), ...json.map((a) => ({ ...a, id: Number(a.id) }))])
            .catch((error) => { annunciPromise = null; throw error; });
    }
    return annunciPromise;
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
