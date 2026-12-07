// Pagina annunci: ricerca, filtri, ordinamento, vista, preferiti, dettaglio (richiede common.js)

const cardsWrapper = document.querySelector('#cardsWrapper');
const chips = document.querySelector('#chips');
const inputRange = document.querySelector('#inputRange');
const numberPrice = document.querySelector('#numberPrice');
const wordInput = document.querySelector('#wordInput');
const sortSelect = document.querySelector('#sortSelect');
const btnReset = document.querySelector('#btnReset');
const btnFavs = document.querySelector('#btnFavs');
const resultCount = document.querySelector('#resultCount');
const activeTags = document.querySelector('#activeTags');
const controls = document.querySelector('#controls');
const viewGrid = document.querySelector('#viewGrid');
const viewList = document.querySelector('#viewList');

const modal = document.querySelector('#modal');
const modalFav = document.querySelector('#modalFav');
const modalImg = document.querySelector('#modalImg');

const state = { category: 'All', onlyFavs: false, maxPrice: 0, word: '', sort: 'default', view: 'grid' };
let data = [];
let visible = [];          // lista filtrata corrente, usata anche per precedente/successivo nel dettaglio
let maxAvailable = 0;
let openedId = null;
let lastFocus = null;

const IMG_BASE = '../img/img/';

// ---------- stato <-> URL ----------
// i filtri stanno nell'URL: si possono condividere e funzionano i link dalla home
function readUrl() {
    const params = new URLSearchParams(location.search);
    state.category = params.get('cat') || 'All';
    state.word = params.get('q') || '';
    state.sort = params.get('sort') || 'default';
    state.onlyFavs = params.get('fav') === '1';
    state.view = storageGet('view') === 'list' ? 'list' : 'grid';
}

function writeUrl() {
    const params = new URLSearchParams();
    if (state.category !== 'All') params.set('cat', state.category);
    if (state.word) params.set('q', state.word);
    if (state.sort !== 'default') params.set('sort', state.sort);
    if (state.onlyFavs) params.set('fav', '1');
    if (openedId) params.set('item', openedId);
    const qs = params.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

// ---------- filtri ----------
function buildChips(categories) {
    chips.innerHTML = '';
    const counts = {};
    data.forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });

    ['All', ...categories].forEach((category) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pill';
        button.dataset.cat = category;
        const count = category === 'All' ? data.length : counts[category];
        button.innerHTML = `${category === 'All' ? 'Tutte' : escapeHtml(category)} <small>${count}</small>`;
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
        (a.name.toLowerCase().includes(word) || a.category.toLowerCase().includes(word)) &&
        (!state.onlyFavs || favs.includes(a.id))
    );

    if (state.sort === 'asc') list.sort((a, b) => a.price - b.price);
    if (state.sort === 'desc') list.sort((a, b) => b.price - a.price);
    if (state.sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name, 'it'));
    return list;
}

// filtri attivi mostrati come tag che si tolgono con un clic
function renderTags() {
    const tags = [];
    if (state.category !== 'All') tags.push({ label: state.category, clear: () => { state.category = 'All'; } });
    if (state.word.trim()) tags.push({ label: `“${state.word.trim()}”`, clear: () => { state.word = ''; } });
    if (state.maxPrice < maxAvailable) tags.push({ label: `fino a € ${formatPrice(state.maxPrice)}`, clear: () => { state.maxPrice = maxAvailable; inputRange.value = maxAvailable; } });
    if (state.onlyFavs) tags.push({ label: 'Solo preferiti', clear: () => { state.onlyFavs = false; } });

    activeTags.innerHTML = '';
    tags.forEach((tag) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'tag';
        button.innerHTML = `${escapeHtml(tag.label)} <i class="fa-solid fa-xmark" aria-hidden="true"></i>`;
        button.setAttribute('aria-label', `Rimuovi filtro ${tag.label}`);
        button.addEventListener('click', () => { tag.clear(); render(); });
        activeTags.appendChild(button);
    });
    return tags.length;
}

function cardHtml(a, favs) {
    return `
        <button class="card__fav ${favs.includes(a.id) ? 'on' : ''}" aria-label="Salva nei preferiti" aria-pressed="${favs.includes(a.id)}"><i class="fa-solid fa-heart"></i></button>
        <div class="card__img">
            ${itemImg(a)}
            <span class="card__tag">${escapeHtml(a.category)}</span>
            ${a.own ? '<span class="card__own">Tuo</span>' : ''}
        </div>
        <div class="card__body">
            <h3 class="card__title">${escapeHtml(a.name)}</h3>
            <span class="card__price">€ ${formatPrice(a.price)}</span>
        </div>`;
}

function render() {
    // sincronizza i controlli con lo stato
    chips.querySelectorAll('.pill').forEach((p) => {
        const on = p.dataset.cat === state.category;
        p.classList.toggle('on', on);
        p.setAttribute('aria-pressed', on);
    });
    btnFavs.classList.toggle('on', state.onlyFavs);
    btnFavs.setAttribute('aria-pressed', state.onlyFavs);
    sortSelect.value = state.sort;
    if (wordInput.value !== state.word) wordInput.value = state.word;
    numberPrice.textContent = `€ ${formatPrice(state.maxPrice)}`;
    cardsWrapper.classList.toggle('cards--list', state.view === 'list');
    viewGrid.setAttribute('aria-pressed', state.view === 'grid');
    viewList.setAttribute('aria-pressed', state.view === 'list');
    writeUrl();

    visible = applyFilters();
    const favs = getFavorites();
    const hasFilters = renderTags();
    resultCount.innerHTML = `<b>${visible.length}</b> ${visible.length === 1 ? 'annuncio' : 'annunci'}`;
    cardsWrapper.setAttribute('aria-busy', 'false');

    if (!visible.length) {
        cardsWrapper.innerHTML = `
            <div class="empty">
                <i class="fa-regular fa-face-frown"></i>
                <h3>Nessun risultato</h3>
                <p>${state.onlyFavs && !favs.length ? 'Non hai ancora salvato nessun annuncio.' : 'Prova a cambiare i filtri o a cercare un\'altra parola.'}</p>
                ${hasFilters ? '<button class="btn btn--primary" id="emptyReset">Azzera i filtri</button>' : ''}
            </div>`;
        const reset = document.querySelector('#emptyReset');
        if (reset) reset.addEventListener('click', resetAll);
        return;
    }

    cardsWrapper.innerHTML = '';
    const fragment = document.createDocumentFragment();
    visible.forEach((a) => {
        const card = document.createElement('article');
        card.className = 'card card--click reveal';
        card.dataset.id = a.id;
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `${a.name}, € ${formatPrice(a.price)}. Apri dettaglio`);
        card.innerHTML = cardHtml(a, favs);
        fragment.appendChild(card);
    });
    cardsWrapper.appendChild(fragment);
    hydrateImages(cardsWrapper, visible, IMG_BASE);
    observeReveals(cardsWrapper);
}

function resetAll() {
    Object.assign(state, { category: 'All', onlyFavs: false, maxPrice: maxAvailable, word: '', sort: 'default' });
    inputRange.value = maxAvailable;
    render();
}

// ---------- dettaglio ----------
function findAnnuncio(id) { return data.find((a) => a.id === id); }

function fillModal(annuncio) {
    openedId = annuncio.id;
    setImage(modalImg, annuncio, IMG_BASE);
    modalImg.alt = annuncio.name;
    document.querySelector('#modalCat').textContent = annuncio.category;
    document.querySelector('#modalTitle').textContent = annuncio.name;
    document.querySelector('#modalPrice').textContent = `€ ${formatPrice(annuncio.price)}`;
    syncModalFav();
    document.querySelector('#modalDelete').hidden = !annuncio.own;

    // altri annunci della stessa categoria
    const related = data.filter((a) => a.category === annuncio.category && a.id !== annuncio.id).slice(0, 3);
    const box = document.querySelector('#related');
    box.hidden = !related.length;
    document.querySelector('#relatedList').innerHTML = related.map((a) =>
        `<button class="related__item" data-id="${a.id}"><span>${escapeHtml(a.name)}</span><span>€ ${formatPrice(a.price)}</span></button>`
    ).join('');

    const many = visible.length > 1 && visible.some((a) => a.id === annuncio.id);
    document.querySelector('#modalPrev').hidden = !many;
    document.querySelector('#modalNext').hidden = !many;
    writeUrl();
}

// annunci visti di recente (salvati nel browser)
function getRecent() { try { return JSON.parse(storageGet('recent')) || []; } catch (e) { return []; } }

function pushRecent(id) {
    storageSet('recent', JSON.stringify([id, ...getRecent().filter((x) => x !== id)].slice(0, 6)));
}

function renderRecent() {
    const items = getRecent().map(findAnnuncio).filter(Boolean);
    document.querySelector('#recent').hidden = !items.length;
    document.querySelector('#recentList').innerHTML = items.map((a) =>
        `<button class="recent__item" data-id="${a.id}"><b>${escapeHtml(a.name)}</b><span>€ ${formatPrice(a.price)}</span></button>`
    ).join('');
}

document.querySelector('#recentList').addEventListener('click', (event) => {
    const item = event.target.closest('.recent__item');
    if (item) openModal(findAnnuncio(Number(item.dataset.id)));
});

function openModal(annuncio) {
    if (!annuncio) return;
    pushRecent(annuncio.id);
    renderRecent();
    lastFocus = document.activeElement;
    fillModal(annuncio);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.querySelector('#modalClose').focus();
}

function closeModal() {
    if (!modal.classList.contains('open')) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
    openedId = null;
    writeUrl();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}

// passa all'annuncio precedente/successivo della lista filtrata
function step(direction) {
    const index = visible.findIndex((a) => a.id === openedId);
    if (index === -1 || visible.length < 2) return;
    fillModal(visible[(index + direction + visible.length) % visible.length]);
}

function syncModalFav() {
    const isFav = getFavorites().includes(openedId);
    modalFav.classList.toggle('on', isFav);
    modalFav.setAttribute('aria-pressed', isFav);
    modalFav.innerHTML = `<i class="fa-solid fa-heart"></i> ${isFav ? 'Salvato' : 'Salva'}`;
}

function toggleFav(id, button) {
    const on = toggleFavorite(id);
    toast(on ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti', on ? 'fa-heart' : 'fa-heart-crack');
    if (button) {
        button.classList.toggle('on', on);
        button.setAttribute('aria-pressed', on);
        button.classList.remove('pop');
        void button.offsetWidth;
        if (on) button.classList.add('pop');
    }
    return on;
}

cardsWrapper.addEventListener('click', (event) => {
    const card = event.target.closest('.card');
    if (!card) return;
    const id = Number(card.dataset.id);
    const favButton = event.target.closest('.card__fav');

    if (favButton) {
        const on = toggleFav(id, favButton);
        if (state.onlyFavs && !on) render();
        return;
    }
    openModal(findAnnuncio(id));
});

// le card sono navigabili da tastiera
cardsWrapper.addEventListener('keydown', (event) => {
    const card = event.target.closest('.card');
    if (!card || event.target !== card) return;
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openModal(findAnnuncio(Number(card.dataset.id)));
    }
});

modalFav.addEventListener('click', () => {
    toggleFav(openedId, null);
    syncModalFav();
    render();
});
document.querySelector('#modalContact').addEventListener('click', () => {
    const a = findAnnuncio(openedId);
    location.href = `mailto:info@presto.it?subject=${encodeURIComponent('Annuncio: ' + a.name)}`;
});
document.querySelector('#modalShare').addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}?item=${openedId}`;
    try {
        await navigator.clipboard.writeText(url);
        toast('Link copiato negli appunti', 'fa-link');
    } catch (e) {
        toast('Impossibile copiare il link', 'fa-triangle-exclamation');
    }
});
document.querySelector('#relatedList').addEventListener('click', (event) => {
    const item = event.target.closest('.related__item');
    if (item) fillModal(findAnnuncio(Number(item.dataset.id)));
});
document.querySelector('#modalPrev').addEventListener('click', () => step(-1));
document.querySelector('#modalNext').addEventListener('click', () => step(1));
document.querySelector('#modalClose').addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });

document.addEventListener('keydown', (event) => {
    if (sellModal.classList.contains('open')) {
        if (event.key === 'Escape') closeSell();
        else trapFocus(sellModal, event);
        return;
    }
    if (modal.classList.contains('open')) {
        if (event.key === 'Escape') closeModal();
        else if (event.key === 'ArrowLeft') step(-1);
        else if (event.key === 'ArrowRight') step(1);
        else trapFocus(modal, event);
        return;
    }
    // "/" porta il focus sulla ricerca
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (event.key === '/' && !typing) {
        event.preventDefault();
        wordInput.focus();
    }
});

// ---------- pubblica annuncio ----------
const sellModal = document.querySelector('#sellModal');
const sellForm = document.querySelector('#sellForm');
const sellPhoto = document.querySelector('#sellPhoto');
const sellPreview = document.querySelector('#sellPreview');
const sellPhotoText = document.querySelector('#sellPhotoText');
let photoData = null;

function openSell() {
    lastFocus = document.activeElement;
    const select = document.querySelector('#sellCategory');
    if (!select.options.length) {
        const cats = [...new Set(data.map((a) => a.category))].sort((a, b) => a.localeCompare(b, 'it'));
        select.innerHTML = cats.map((c) => `<option>${escapeHtml(c)}</option>`).join('');
    }
    sellModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    sellForm.elements.name.focus();
}

function closeSell() {
    if (!sellModal.classList.contains('open')) return;
    sellModal.classList.remove('open');
    document.body.style.overflow = '';
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}

function resetSell() {
    sellForm.reset();
    photoData = null;
    sellPreview.hidden = true;
    sellPhotoText.hidden = false;
    sellForm.querySelectorAll('[data-err]').forEach((el) => { el.textContent = ''; });
}

document.querySelector('#btnSell').addEventListener('click', (event) => { event.preventDefault(); openSell(); });
document.querySelector('#sellClose').addEventListener('click', closeSell);
sellModal.addEventListener('click', (event) => { if (event.target === sellModal) closeSell(); });

sellPhoto.addEventListener('change', async () => {
    const file = sellPhoto.files[0];
    if (!file) return;
    try {
        photoData = await readPhoto(file);
        sellPreview.src = photoData;
        sellPreview.hidden = false;
        sellPhotoText.hidden = true;
    } catch (e) {
        toast('Foto non valida', 'fa-triangle-exclamation');
    }
});

sellForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = sellForm.elements.name.value.trim();
    const price = Number(sellForm.elements.price.value);
    const errors = {
        name: name.length < 3 ? 'Inserisci un titolo di almeno 3 caratteri.' : '',
        price: !(price > 0) ? 'Inserisci un prezzo maggiore di zero.' : '',
    };
    Object.entries(errors).forEach(([key, text]) => { sellForm.querySelector(`[data-err="${key}"]`).textContent = text; });
    if (errors.name || errors.price) {
        sellForm.querySelector(errors.name ? '[name="name"]' : '[name="price"]').focus();
        return;
    }

    const ad = { id: Date.now(), name, category: sellForm.elements.category.value, price: price.toFixed(2), own: true };
    if (photoData) ad.photo = photoData;
    saveUserAds([...getUserAds(), ad]);
    data = [ad, ...data];
    refreshBounds(true);
    closeSell();
    resetSell();
    state.category = 'All';
    state.word = '';
    render();
    toast('Annuncio pubblicato!', 'fa-bolt');
});

document.querySelector('#modalDelete').addEventListener('click', () => {
    if (!confirm('Eliminare questo annuncio?')) return;
    saveUserAds(getUserAds().filter((a) => a.id !== openedId));
    data = data.filter((a) => a.id !== openedId);
    closeModal();
    refreshBounds(false);
    render();
    toast('Annuncio eliminato', 'fa-trash');
});

// ricalcola prezzo massimo e filtri dopo una modifica all'elenco
function refreshBounds(keepAtMax) {
    const atMax = keepAtMax || state.maxPrice >= maxAvailable;
    maxAvailable = Math.ceil(Math.max(...data.map((a) => Number(a.price))));
    inputRange.max = maxAvailable;
    inputRange.step = Math.max(1, Math.round(maxAvailable / 200));
    if (atMax || state.maxPrice > maxAvailable) state.maxPrice = maxAvailable;
    inputRange.value = state.maxPrice;
    buildChips([...new Set(data.map((a) => a.category))].sort((a, b) => a.localeCompare(b, 'it')));
    const select = document.querySelector('#sellCategory');
    select.innerHTML = '';
}

// ---------- controlli ----------
let debounce;
wordInput.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => { state.word = wordInput.value; render(); }, 200);
});
wordInput.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && wordInput.value) { wordInput.value = ''; state.word = ''; render(); }
});
inputRange.addEventListener('input', () => { state.maxPrice = Number(inputRange.value); render(); });
sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; render(); });
btnFavs.addEventListener('click', () => { state.onlyFavs = !state.onlyFavs; render(); });
btnReset.addEventListener('click', resetAll);

[[viewGrid, 'grid'], [viewList, 'list']].forEach(([button, view]) => {
    button.addEventListener('click', () => { state.view = view; storageSet('view', view); render(); });
});

// ombra/bordo sulla barra filtri quando resta agganciata
window.addEventListener('scroll', () => {
    controls.classList.toggle('stuck', controls.getBoundingClientRect().top <= 78);
}, { passive: true });

// ---------- avvio ----------
readUrl();
const requestedItem = Number(new URLSearchParams(location.search).get('item')) || null;

loadAnnunci('../../annunci.json')
    .then((list) => {
        data = list;
        maxAvailable = Math.ceil(Math.max(...data.map((a) => Number(a.price))));
        inputRange.max = maxAvailable;
        inputRange.step = Math.max(1, Math.round(maxAvailable / 200));
        inputRange.value = maxAvailable;
        state.maxPrice = maxAvailable;

        buildChips([...new Set(data.map((a) => a.category))].sort((a, b) => a.localeCompare(b, 'it')));
        render();
        renderRecent();

        // link diretto a un annuncio (?item=ID)
        if (requestedItem) openModal(findAnnuncio(requestedItem));
        else if (new URLSearchParams(location.search).get('new') === '1') { openSell(); history.replaceState(null, '', location.pathname); }
    })
    .catch(() => {
        cardsWrapper.setAttribute('aria-busy', 'false');
        cardsWrapper.innerHTML = '<div class="empty"><i class="fa-solid fa-plug-circle-xmark"></i><h3>Impossibile caricare gli annunci</h3><p>Apri il sito tramite un server locale.</p></div>';
    });
