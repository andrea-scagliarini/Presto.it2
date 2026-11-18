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
