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
            const el = entry.target;
            el.classList.add('in');
            revealObserver.unobserve(el);
            // a comparsa finita l'elemento torna libero di muoversi (effetto olografico)
            setTimeout(() => { el.classList.remove('reveal', 'in'); el.style.transitionDelay = ''; }, 1300);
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

// ---------- effetto ologramma: inclinazione 3D, riflesso iridescente e parallasse ----------
(function initHolo() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const SELECTOR = '.card, .cat, .member, .hero__media, .modal__media';
    let current = null;
    let frame = 0;

    function fxHost(el) {
        const host = el.querySelector(':scope > .card__img') || el;
        if (!host.querySelector(':scope > .holo-fx')) {
            const fx = document.createElement('span');
            fx.className = 'holo-fx';
            fx.setAttribute('aria-hidden', 'true');
            host.appendChild(fx);
        }
        return host;
    }

    function release() {
        if (!current) return;
        const el = current;
        current = null;
        cancelAnimationFrame(frame);
        el.classList.remove('holo-active');
        ['--rx', '--ry', '--tx', '--ty'].forEach((v) => el.style.setProperty(v, '0'));
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
    }

    document.addEventListener('pointermove', (event) => {
        const el = event.target.closest ? event.target.closest(SELECTOR) : null;
        if (el !== current) {
            release();
            if (el) {
                current = el;
                el._host = fxHost(el);
                // la stessa foto fa da sfondo "incavo" mentre l'immagine esce dalla cornice
                const photo = el.querySelector('img');
                if (photo && photo.currentSrc) el.style.setProperty('--img', `url("${photo.currentSrc}")`);
                el.classList.add('holo-active');
            }
        }
        if (!current) return;
        const target = current;
        const { clientX, clientY } = event;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            const r = target.getBoundingClientRect();
            const x = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
            const y = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
            const max = target.matches('.hero__media, .modal__media') ? 7 : 15;
            const h = target._host.getBoundingClientRect();
            const hx = Math.min(1, Math.max(0, (clientX - h.left) / h.width));
            const hy = Math.min(1, Math.max(0, (clientY - h.top) / h.height));
            const st = target.style;
            st.setProperty('--rx', `${((0.5 - y) * max * 2).toFixed(2)}deg`);
            st.setProperty('--ry', `${((x - 0.5) * max * 2).toFixed(2)}deg`);
            st.setProperty('--tx', ((x - 0.5) * 2).toFixed(3));
            st.setProperty('--ty', ((y - 0.5) * 2).toFixed(3));
            st.setProperty('--mx', `${(hx * 100).toFixed(1)}%`);
            st.setProperty('--my', `${(hy * 100).toFixed(1)}%`);
            st.setProperty('--bx', `${(hx * 100).toFixed(1)}%`);
            st.setProperty('--by', `${(hy * 100).toFixed(1)}%`);
        });
    }, { passive: true });

    document.addEventListener('pointerleave', release);
    document.addEventListener('pointerup', (event) => { if (event.pointerType === 'touch') release(); });
    document.addEventListener('scroll', () => { if (current && window.matchMedia('(pointer: coarse)').matches) release(); }, { passive: true });
})();

// ---------- barra di avanzamento, faro del cursore, bottoni magnetici ----------
(function initFx() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(pointer: fine)').matches;

    const bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
    const update = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    if (reduce || !fine) return;

    const light = document.createElement('div');
    light.className = 'spotlight';
    light.setAttribute('aria-hidden', 'true');
    document.body.appendChild(light);
    let raf = 0;
    document.addEventListener('pointermove', (event) => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
            light.style.setProperty('--sx', `${event.clientX}px`);
            light.style.setProperty('--sy', `${event.clientY}px`);
            light.classList.add('on');
        });
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => light.classList.remove('on'));

    // i bottoni principali seguono leggermente il cursore
    document.addEventListener('pointermove', (event) => {
        document.querySelectorAll('.btn--primary:hover, .nav__cta:hover').forEach((btn) => {
            const r = btn.getBoundingClientRect();
            const dx = (event.clientX - (r.left + r.width / 2)) * 0.18;
            const dy = (event.clientY - (r.top + r.height / 2)) * 0.28;
            btn.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
        });
    }, { passive: true });
    document.addEventListener('pointerout', (event) => {
        const btn = event.target.closest && event.target.closest('.btn--primary, .nav__cta');
        if (btn) btn.style.translate = '';
    });
})();

// ---------- ricerca rapida (Ctrl/Cmd + K) ----------
(function initPalette() {
    const base = document.querySelector('script[src$="common.js"]').src.replace('resources/js/common.js', '');
    let box = null;
    let input;
    let list;
    let items = [];
    let active = 0;
    let ads = null;
    let lastFocus = null;

    const pages = () => [
        { icon: 'fa-house', label: 'Home', hint: 'Pagina', run: () => { location.href = `${base}index.html`; } },
        { icon: 'fa-list', label: 'Tutti gli annunci', hint: 'Pagina', run: () => { location.href = `${base}resources/views/annunci.html`; } },
        { icon: 'fa-heart', label: 'I miei preferiti', hint: 'Pagina', run: () => { location.href = `${base}resources/views/annunci.html?fav=1`; } },
        { icon: 'fa-plus', label: 'Pubblica un annuncio', hint: 'Azione', run: () => { location.href = `${base}resources/views/annunci.html?new=1`; } },
        { icon: 'fa-circle-half-stroke', label: 'Cambia tema', hint: 'Azione', run: () => btnTheme.click() },
    ];

    function build() {
        box = document.createElement('div');
        box.className = 'palette';
        box.setAttribute('role', 'dialog');
        box.setAttribute('aria-modal', 'true');
        box.setAttribute('aria-label', 'Ricerca rapida');
        box.innerHTML = `
            <div class="palette__box">
                <label class="palette__search"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                    <input class="palette__input" placeholder="Cerca annunci, categorie, pagine…" aria-label="Ricerca rapida" autocomplete="off"></label>
                <ul class="palette__list" role="listbox"></ul>
                <div class="palette__foot"><span><kbd>↑</kbd><kbd>↓</kbd> naviga</span><span><kbd>↵</kbd> apri</span><span><kbd>esc</kbd> chiudi</span></div>
            </div>`;
        document.body.appendChild(box);
        input = box.querySelector('input');
        list = box.querySelector('ul');
        input.addEventListener('input', () => { active = 0; draw(); });
        box.addEventListener('click', (event) => {
            if (event.target === box) close();
            const li = event.target.closest('li');
            if (li) pick(Number(li.dataset.i));
        });
        box.addEventListener('pointermove', (event) => {
            const li = event.target.closest('li');
            if (li && Number(li.dataset.i) !== active) { active = Number(li.dataset.i); mark(); }
        });
    }

    function draw() {
        const q = input.value.trim().toLowerCase();
        const found = (ads || []).filter((a) => !q || a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)).slice(0, q ? 8 : 4)
            .map((a) => ({ icon: 'fa-tag', label: a.name, hint: `${a.category} · € ${formatPrice(a.price)}`, run: () => { location.href = `${base}resources/views/annunci.html?item=${a.id}`; } }));
        const nav = pages().filter((p) => !q || p.label.toLowerCase().includes(q));
        items = [...found, ...nav];
        list.innerHTML = items.length
            ? items.map((it, i) => `<li role="option" data-i="${i}"><i class="fa-solid ${it.icon}" aria-hidden="true"></i><span>${escapeHtml(it.label)}</span><small>${escapeHtml(it.hint)}</small></li>`).join('')
            : '<li class="palette__none">Nessun risultato</li>';
        mark();
    }

    function mark() {
        list.querySelectorAll('li[data-i]').forEach((li) => {
            const on = Number(li.dataset.i) === active;
            li.classList.toggle('on', on);
            li.setAttribute('aria-selected', on);
            if (on) li.scrollIntoView({ block: 'nearest' });
        });
    }

    function pick(i) { const it = items[i]; if (it) { close(); it.run(); } }

    function open() {
        if (!box) build();
        lastFocus = document.activeElement;
        box.classList.add('open');
        document.body.style.overflow = 'hidden';
        input.value = '';
        active = 0;
        draw();
        input.focus();
        if (!ads) loadAnnunci(`${base}annunci.json`).then((list2) => { ads = list2; draw(); }).catch(() => { ads = []; });
    }

    function close() {
        if (!box || !box.classList.contains('open')) return;
        box.classList.remove('open');
        document.body.style.overflow = '';
        if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
    }

    document.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            box && box.classList.contains('open') ? close() : open();
            return;
        }
        if (!box || !box.classList.contains('open')) return;
        if (event.key === 'Escape') close();
        else if (event.key === 'ArrowDown') { event.preventDefault(); active = (active + 1) % Math.max(items.length, 1); mark(); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); active = (active - 1 + items.length) % Math.max(items.length, 1); mark(); }
        else if (event.key === 'Enter') { event.preventDefault(); pick(active); }
        else if (event.key === 'Tab') event.preventDefault();
    }, true);

    // pulsante nella barra di navigazione
    const button = document.createElement('button');
    button.className = 'icon-btn';
    button.setAttribute('aria-label', 'Ricerca rapida (Ctrl K)');
    button.title = 'Ricerca rapida (Ctrl K)';
    button.innerHTML = '<i class="fa-solid fa-magnifying-glass"></i>';
    button.addEventListener('click', open);
    btnTheme.before(button);
})();
