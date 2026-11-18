// Pagina annunci: ricerca, filtri, ordinamento, preferiti, dettaglio (richiede common.js)

const cardsWrapper = document.querySelector('#cardsWrapper');
const chips = document.querySelector('#chips');
const inputRange = document.querySelector('#inputRange');
const numberPrice = document.querySelector('#numberPrice');
const wordInput = document.querySelector('#wordInput');
const sortSelect = document.querySelector('#sortSelect');
const btnReset = document.querySelector('#btnReset');
const btnFavs = document.querySelector('#btnFavs');
const resultCount = document.querySelector('#resultCount');

const modal = document.querySelector('#modal');
const modalFav = document.querySelector('#modalFav');

const state = { category: 'All', onlyFavs: false, maxPrice: 0, word: '', sort: 'default' };
let data = [];
let maxAvailable = 0;
let openedId = null;

const imageFor = (annuncio) => `../img/img/property-${(annuncio.id % 6) + 1}.jpg`;

// stato <-> URL, così i filtri si possono condividere e funzionano i link dalla home
function readUrl() {
    const params = new URLSearchParams(location.search);
    state.category = params.get('cat') || 'All';
    state.word = params.get('q') || '';
    state.sort = params.get('sort') || 'default';
    state.onlyFavs = params.get('fav') === '1';
}

function writeUrl() {
    const params = new URLSearchParams();
    if (state.category !== 'All') params.set('cat', state.category);
    if (state.word) params.set('q', state.word);
    if (state.sort !== 'default') params.set('sort', state.sort);
    if (state.onlyFavs) params.set('fav', '1');
    const qs = params.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

function buildChips(categories) {
    chips.innerHTML = '';
    ['All', ...categories].forEach((category) => {
        const button = document.createElement('button');
        button.className = 'pill';
        button.dataset.cat = category;
        button.textContent = category === 'All' ? 'Tutte' : category;
        button.addEventListener('click', () => {
            state.category = category;
            render();
        });
        chips.appendChild(button);
    });
}

function applyFilters() {
    const favs = getFavorites();
    const word = state.word.trim().toLowerCase();

    const list = data.filter((a) =>
        (state.category === 'All' || a.category === state.category) &&
        Number(a.price) <= state.maxPrice &&
        a.name.toLowerCase().includes(word) &&
        (!state.onlyFavs || favs.includes(a.id))
    );

    if (state.sort === 'asc') list.sort((a, b) => a.price - b.price);
    if (state.sort === 'desc') list.sort((a, b) => b.price - a.price);
    if (state.sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name, 'it'));
    return list;
}

function render() {
    // sincronizza i controlli con lo stato
    chips.querySelectorAll('.pill').forEach((p) => p.classList.toggle('on', p.dataset.cat === state.category));
    btnFavs.classList.toggle('on', state.onlyFavs);
    sortSelect.value = state.sort;
    if (wordInput.value !== state.word) wordInput.value = state.word;
    numberPrice.textContent = `€ ${formatPrice(state.maxPrice)}`;
    writeUrl();

    const list = applyFilters();
    const favs = getFavorites();
    resultCount.innerHTML = `<b>${list.length}</b> ${list.length === 1 ? 'annuncio' : 'annunci'}`;

    if (!list.length) {
        cardsWrapper.innerHTML = `
            <div class="empty">
                <i class="fa-regular fa-face-frown"></i>
                <h3>Nessun risultato</h3>
                <p>Prova a cambiare i filtri o a cercare un'altra parola.</p>
            </div>`;
        return;
    }

    cardsWrapper.innerHTML = '';
    list.forEach((a) => {
        const card = document.createElement('article');
        card.className = 'card reveal';
        card.dataset.id = a.id;
        card.innerHTML = `
            <button class="card__fav ${favs.includes(a.id) ? 'on' : ''}" aria-label="Salva nei preferiti"><i class="fa-solid fa-heart"></i></button>
            <div class="card__img">
                <img src="${imageFor(a)}" alt="${escapeHtml(a.name)}" loading="lazy">
                <span class="card__tag">${escapeHtml(a.category)}</span>
            </div>
            <div class="card__body">
                <h3 class="card__title">${escapeHtml(a.name)}</h3>
                <span class="card__price">€ ${formatPrice(a.price)}</span>
            </div>`;
        cardsWrapper.appendChild(card);
    });
    observeReveals(cardsWrapper);
}

// dettaglio
function openModal(annuncio) {
    openedId = annuncio.id;
    document.querySelector('#modalImg').src = imageFor(annuncio);
    document.querySelector('#modalImg').alt = annuncio.name;
    document.querySelector('#modalCat').textContent = annuncio.category;
    document.querySelector('#modalTitle').textContent = annuncio.name;
    document.querySelector('#modalPrice').textContent = `€ ${formatPrice(annuncio.price)}`;
    syncModalFav();
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.querySelector('#modalClose').focus();
}

function closeModal() {
    modal.classList.remove('open');
    document.body.style.overflow = '';
}

function syncModalFav() {
    const isFav = getFavorites().includes(openedId);
    modalFav.classList.toggle('on', isFav);
    modalFav.innerHTML = `<i class="fa-solid fa-heart"></i> ${isFav ? 'Salvato' : 'Salva'}`;
}

cardsWrapper.addEventListener('click', (event) => {
    const card = event.target.closest('.card');
    if (!card) return;
    const id = Number(card.dataset.id);

    if (event.target.closest('.card__fav')) {
        const on = toggleFavorite(id);
        if (state.onlyFavs && !on) render();
        else event.target.closest('.card__fav').classList.toggle('on', on);
        return;
    }
    openModal(data.find((a) => a.id === id));
});

modalFav.addEventListener('click', () => {
    toggleFavorite(openedId);
    syncModalFav();
    render();
});
document.querySelector('#modalContact').addEventListener('click', () => {
    const a = data.find((x) => x.id === openedId);
    location.href = `mailto:info@presto.it?subject=${encodeURIComponent('Annuncio: ' + a.name)}`;
});
document.querySelector('#modalClose').addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeModal(); });

// controlli
let debounce;
wordInput.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.word = wordInput.value; render(); }, 250);
});
inputRange.addEventListener('input', () => { state.maxPrice = Number(inputRange.value); render(); });
sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; render(); });
btnFavs.addEventListener('click', () => { state.onlyFavs = !state.onlyFavs; render(); });
btnReset.addEventListener('click', () => {
    Object.assign(state, { category: 'All', onlyFavs: false, maxPrice: maxAvailable, word: '', sort: 'default' });
    inputRange.value = maxAvailable;
    render();
});

readUrl();

fetch('../../annunci.json')
    .then((response) => response.json())
    .then((json) => {
        data = json;
        maxAvailable = Math.ceil(Math.max(...data.map((a) => Number(a.price))));
        inputRange.max = maxAvailable;
        inputRange.step = Math.max(1, Math.round(maxAvailable / 200));
        inputRange.value = maxAvailable;
        state.maxPrice = maxAvailable;

        buildChips([...new Set(data.map((a) => a.category))].sort((a, b) => a.localeCompare(b, 'it')));
        render();
    })
    .catch(() => {
        cardsWrapper.innerHTML = '<div class="empty"><i class="fa-solid fa-plug-circle-xmark"></i><h3>Impossibile caricare gli annunci</h3><p>Apri il sito tramite un server locale.</p></div>';
    });
