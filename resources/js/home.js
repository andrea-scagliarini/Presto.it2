// Logica della home (richiede common.js)

const IMG_BASE = 'resources/img/img/';
const LISTING = 'resources/views/annunci.html';

const categoryIcons = {
    Elettronica: 'chip', Motori: 'car', Sport: 'ball', Immobili: 'home',
    Abbigliamento: 'shirt', Arredamento: 'couch', Giardinaggio: 'sprout', Musica: 'music',
};

// ---------- slider hero ----------
(function initSlider() {
    const slider = document.querySelector('#slider');
    if (!slider) return;
    const slides = [...slider.querySelectorAll('.slide')];
    const dots = document.querySelector('#sliderDots');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let index = 0;
    let timer = null;

    slides.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-label', `Diapositiva ${i + 1}`);
        dot.addEventListener('click', () => { go(i); restart(); });
        dots.appendChild(dot);
    });

    function go(next) {
        index = (next + slides.length) % slides.length;
        slides.forEach((slide, i) => {
            slide.classList.toggle('is-active', i === index);
            slide.setAttribute('aria-hidden', i !== index);
            // la foto delle diapositive successive si carica solo quando serve
            const img = slide.querySelector('img');
            if (i === index && img) img.loading = 'eager';
        });
        [...dots.children].forEach((dot, i) => dot.setAttribute('aria-selected', i === index));
    }

    function restart() {
        clearInterval(timer);
        if (!reduce) timer = setInterval(() => go(index + 1), 6500);
    }

    slider.querySelector('.slider__nav--prev').addEventListener('click', () => { go(index - 1); restart(); });
    slider.querySelector('.slider__nav--next').addEventListener('click', () => { go(index + 1); restart(); });
    slider.addEventListener('mouseenter', () => clearInterval(timer));
    slider.addEventListener('mouseleave', restart);
    slider.addEventListener('focusin', () => clearInterval(timer));
    slider.addEventListener('focusout', restart);
    document.addEventListener('visibilitychange', () => { document.hidden ? clearInterval(timer) : restart(); });

    // swipe su touch
    let startX = null;
    slider.addEventListener('pointerdown', (event) => { startX = event.clientX; });
    slider.addEventListener('pointerup', (event) => {
        if (startX === null) return;
        const dx = event.clientX - startX;
        startX = null;
        if (Math.abs(dx) > 50) { go(index + (dx < 0 ? 1 : -1)); restart(); }
    });

    go(0);
    restart();
    // a pagina caricata, le altre diapositive si scaricano in background (niente lampi neri al cambio)
    window.addEventListener('load', () => slides.forEach((s) => { const i = s.querySelector('img'); if (i) i.loading = 'eager'; }));
})();

// ---------- carosello di schede con frecce ----------
function initRail(rail) {
    const track = rail.querySelector('.rail__track');
    const prev = rail.querySelector('.rail__btn--prev');
    const next = rail.querySelector('.rail__btn--next');
    const step = () => Math.max(track.clientWidth * 0.85, 200);

    function update() {
        prev.disabled = track.scrollLeft <= 4;
        next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    }

    prev.addEventListener('click', () => track.scrollBy({ left: -step() }));
    next.addEventListener('click', () => track.scrollBy({ left: step() }));
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    setTimeout(update, 300);
}

function fillRail(id, list) {
    const track = document.querySelector(id);
    const favs = getFavorites();
    track.innerHTML = list.map((a) => productCard(a, favs, `${LISTING}?item=${a.id}`)).join('');
    hydrateImages(track, list, IMG_BASE);
    initRail(track.closest('.rail'));
}

// ---------- contatori ----------
function countUp(el) {
    const target = Number(el.dataset.count);
    const duration = 1200;
    const start = performance.now();
    function tick(now) {
        const p = Math.min((now - start) / duration, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString('it-IT');
        if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

// ---------- dati ----------
loadAnnunci()
    .then((data) => {
        // categorie con conteggio reale
        const counts = {};
        data.forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });

        const grid = document.querySelector('#categoryGrid');
        grid.innerHTML = Object.keys(categoryIcons).map((category) => `
            <a class="tile" href="${LISTING}?cat=${encodeURIComponent(category)}">
                <img src="${IMG_BASE}categories/${categorySlug(category)}-sm.webp" alt="" width="330" height="410" loading="lazy" decoding="async" onerror="this.remove()">
                ${icon(categoryIcons[category])}
                <b>${category}</b>
                <span>${counts[category] || 0} annunci</span>
            </a>`).join('');

        // ultimi annunci (id più alti) e più economici
        const newest = [...data].sort((a, b) => b.id - a.id).slice(0, 10);
        const cheapest = [...data].sort((a, b) => Number(a.price) - Number(b.price)).slice(0, 10);
        fillRail('#lastCardsWrapper', newest);
        fillRail('#cheapCardsWrapper', cheapest);
    })
    .catch(() => {
        const message = '<p class="empty" style="grid-column:auto">Impossibile caricare gli annunci. Apri il sito tramite un server locale.</p>';
        document.querySelector('#lastCardsWrapper').innerHTML = message;
        document.querySelector('#cheapCardsWrapper').innerHTML = '';
        document.querySelector('#categoryGrid').innerHTML = '';
    });

// newsletter (solo conferma lato interfaccia)
const newsletter = document.querySelector('#newsletter');
newsletter.addEventListener('submit', (event) => {
    event.preventDefault();
    newsletter.innerHTML = `<p class="newsletter__ok" role="status">${icon('check')} Iscrizione confermata, grazie!</p>`;
});
