// Logica della home (richiede common.js)

// contatori
function countUp(el) {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    const prefix = el.dataset.prefix || '';
    const duration = 1600;
    const start = performance.now();

    function tick(now) {
        const p = Math.min((now - start) / duration, 1);
        el.textContent = prefix + Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
        if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

const countObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            countUp(entry.target);
            countObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.6 });

// le statistiche arrivano dai dati reali, il conteggio parte quando sono disponibili
function setStats(data) {
    const values = {
        total: data.length,
        categories: new Set(data.map((a) => a.category)).size,
        average: Math.round(data.reduce((sum, a) => sum + Number(a.price), 0) / data.length),
    };
    document.querySelectorAll('[data-stat]').forEach((el) => {
        el.dataset.count = values[el.dataset.stat];
        countObserver.observe(el);
    });
    document.querySelectorAll('[data-total]').forEach((el) => { el.textContent = values.total; });
}

// ultimi annunci + conteggio categorie
const wrapper = document.querySelector('#lastCardsWrapper');
const categoryGrid = document.querySelector('#categoryGrid');

const categoryIcons = {
    Elettronica: 'fa-microchip',
    Motori: 'fa-car-side',
    Sport: 'fa-futbol',
    Immobili: 'fa-house',
    Abbigliamento: 'fa-shirt',
    Arredamento: 'fa-couch',
    Giardinaggio: 'fa-seedling',
    Musica: 'fa-music',
};

function shuffle(array) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

fetch('annunci.json')
    .then((response) => response.json())
    .then((data) => {
        setStats(data);

        // categorie
        const counts = {};
        data.forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });

        Object.keys(categoryIcons).forEach((category) => {
            const link = document.createElement('a');
            link.className = 'cat reveal';
            link.href = `resources/views/annunci.html?cat=${encodeURIComponent(category)}`;
            link.innerHTML = `
                <i class="fa-solid ${categoryIcons[category]}"></i>
                <b>${category}</b>
                <span>${counts[category] || 0} annunci</span>`;
            categoryGrid.appendChild(link);
        });

        // ultimi annunci
        shuffle(data).slice(0, 6).forEach((annuncio, index) => {
            const card = document.createElement('article');
            card.className = 'card reveal';
            card.innerHTML = `
                <a href="resources/views/annunci.html?q=${encodeURIComponent(annuncio.name)}" class="card__img">
                    <img src="resources/img/img/property-${index + 1}.jpg" alt="${escapeHtml(annuncio.name)}" loading="lazy">
                    <span class="card__tag">${escapeHtml(annuncio.category)}</span>
                </a>
                <div class="card__body">
                    <h3 class="card__title">${escapeHtml(annuncio.name)}</h3>
                    <span class="card__price">€ ${formatPrice(annuncio.price)}</span>
                </div>`;
            wrapper.appendChild(card);
        });

        observeReveals();
    })
    .catch(() => {
        wrapper.innerHTML = '<p class="link">Impossibile caricare gli annunci. Apri il sito tramite un server locale.</p>';
    });

// newsletter (solo conferma lato interfaccia)
const newsletter = document.querySelector('#newsletter');
newsletter.addEventListener('submit', (event) => {
    event.preventDefault();
    newsletter.innerHTML = '<p class="newsletter__ok"><i class="fa-solid fa-circle-check"></i> Iscrizione confermata, grazie!</p>';
});
