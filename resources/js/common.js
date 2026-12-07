// Logica condivisa da tutte le pagine: tema, menu mobile, comparsa allo scroll, torna su

const root = document.documentElement;
const btnTheme = document.querySelector('#btnTheme');

function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
}

function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
}

function setTheme(theme) {
    root.dataset.theme = theme;
    btnTheme.innerHTML = theme === 'dark'
        ? '<i class="fa-solid fa-sun"></i>'
        : '<i class="fa-solid fa-moon"></i>';
    btnTheme.setAttribute('aria-label', theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#090c0a' : '#f4f2ea';
    storageSet('theme', theme);
}

// rispetta la preferenza del sistema se l'utente non ha ancora scelto
const preferred = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
setTheme(storageGet('theme') || preferred);

btnTheme.addEventListener('click', () => {
    setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
});

// menu mobile
const navLinks = document.querySelector('#navLinks');
const btnMenu = document.querySelector('#btnMenu');

function setMenu(open) {
    navLinks.classList.toggle('open', open);
    btnMenu.setAttribute('aria-expanded', open);
}

btnMenu.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
navLinks.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') setMenu(false); });

// nav più compatta dopo lo scroll
const nav = document.querySelector('#nav');
const toTop = document.querySelector('#toTop');
window.addEventListener('scroll', () => {
    nav.classList.toggle('nav--scrolled', window.scrollY > 40);
    toTop.classList.toggle('show', window.scrollY > 600);
}, { passive: true });

toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// comparsa degli elementi allo scroll
const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            entry.target.classList.add('in');
            revealObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.12 });

function observeReveals(scope = document) {
    scope.querySelectorAll('.reveal:not(.in)').forEach((el, i) => {
        el.style.transitionDelay = `${(i % 4) * 70}ms`;
        revealObserver.observe(el);
    });
}

observeReveals();

// preferiti condivisi tra le pagine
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
    document.querySelectorAll('[data-fav-count]').forEach((el) => {
        const n = getFavorites().length;
        el.textContent = n;
        el.hidden = n === 0;
    });
}

updateFavCount();

function formatPrice(value) {
    return Number(value).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// foto: resources/img/img/annunci/<id>.jpg per ogni annuncio, poi la foto della categoria
// (resources/img/img/categories/<categoria>.jpg) e infine una foto generica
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

// assegna la prima foto disponibile a un <img>, scorrendo i ripieghi se una manca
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

function itemImg(annuncio, imgBase) {
    return `<img data-item="${annuncio.id}" alt="${escapeHtml(annuncio.name)}" width="400" height="300" loading="lazy" decoding="async">`;
}

function hydrateImages(scope, list, imgBase) {
    scope.querySelectorAll('img[data-item]').forEach((img) => {
        setImage(img, list.find((a) => String(a.id) === img.dataset.item), imgBase);
    });
}

// notifiche rapide (toast)
function toast(message, icon = 'fa-circle-check') {
    let box = document.querySelector('.toasts');
    if (!box) {
        box = document.createElement('div');
        box.className = 'toasts';
        box.setAttribute('role', 'status');
        document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<i class="fa-solid ${icon}"></i> ${escapeHtml(message)}`;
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

// anno corrente nel footer
document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

// ---------- annunci pubblicati dall'utente (salvati nel browser) ----------
function getUserAds() {
    try { return JSON.parse(storageGet('userAds')) || []; } catch (e) { return []; }
}

function saveUserAds(ads) {
    storageSet('userAds', JSON.stringify(ads));
}

// annunci del sito + quelli pubblicati dall'utente (più recenti per primi)
function loadAnnunci(url) {
    return fetch(url)
        .then((response) => { if (!response.ok) throw new Error(response.status); return response.json(); })
        .then((json) => [...getUserAds().slice().reverse(), ...json.map((a) => ({ ...a, id: Number(a.id) }))]);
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

// i preferiti restano allineati tra schede aperte
window.addEventListener('storage', (event) => { if (event.key === 'favorites') updateFavCount(); });

// service worker: sito installabile e utilizzabile offline
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
        const base = document.querySelector('script[src$="common.js"]').src.replace('resources/js/common.js', '');
        navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
    });
}
