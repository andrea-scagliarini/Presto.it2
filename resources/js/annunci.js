// Pagina annunci: ricerca, filtri, ordinamento, scroll infinito, dettaglio, vendita (richiede common.js)

const $ = (selector) => document.querySelector(selector);

const cardsWrapper = $('#cardsWrapper');
const chips = $('#chips');
const siteSearch = $('#siteSearch');
const sortSelect = $('#sortSelect');
const minInput = $('#minPrice');
const maxInput = $('#maxPriceNum');
const favOnly = $('#favOnly');
const presetsBox = $('#presets');
const resultCount = $('#resultCount');
const activeTags = $('#activeTags');
const filters = $('#filters');
const backdrop = $('#drawerBackdrop');
const openFiltersBtn = $('#openFilters');
const filterBadge = $('#filterBadge');
const loadMore = $('#loadMore');

const modal = $('#modal');
const modalFav = $('#modalFav');
const modalImg = $('#modalImg');
const sellModal = $('#sellModal');

const IMG_BASE = '../img/img/';
const PAGE = 16;                       // schede mostrate per volta
const state = { category: 'All', onlyFavs: false, min: null, max: null, word: '', sort: 'default' };
let data = [];
let visible = [];                      // risultati filtrati (usati anche da precedente/successivo)
let shown = 0;
let maxAvailable = 0;
let openedId = null;
let lastFocus = null;

// ---------- stato <-> URL ----------
// i filtri stanno nell'URL: si possono condividere e funzionano i link dalla home
function readUrl() {
    const p = new URLSearchParams(location.search);
    state.category = p.get('cat') || 'All';
    state.word = p.get('q') || '';
    state.sort = p.get('sort') || 'default';
    state.onlyFavs = p.get('fav') === '1';
    state.min = p.get('min') ? Number(p.get('min')) : null;
    state.max = p.get('max') ? Number(p.get('max')) : null;
}

function writeUrl() {
    const p = new URLSearchParams();
    if (state.category !== 'All') p.set('cat', state.category);
    if (state.word) p.set('q', state.word);
    if (state.sort !== 'default') p.set('sort', state.sort);
    if (state.onlyFavs) p.set('fav', '1');
    if (state.min !== null) p.set('min', state.min);
    if (state.max !== null) p.set('max', state.max);
    if (openedId) p.set('item', openedId);
    const qs = p.toString();
    history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

// ---------- filtri ----------
const PRESETS = [
    { label: 'Fino a 50 €', min: null, max: 50 },
    { label: '50 – 200 €', min: 50, max: 200 },
    { label: '200 – 1.000 €', min: 200, max: 1000 },
    { label: 'Oltre 1.000 €', min: 1000, max: null },
];

function buildPresets() {
    presetsBox.innerHTML = PRESETS.map((p, i) => `<button type="button" class="preset" data-i="${i}">${p.label}</button>`).join('');
}

function buildChips() {
    const counts = {};
    data.forEach((a) => { counts[a.category] = (counts[a.category] || 0) + 1; });
    const cats = Object.keys(counts).sort((a, b) => a.localeCompare(b, 'it'));
    chips.innerHTML = ['All', ...cats].map((c) =>
        `<li><button type="button" class="fcat" data-cat="${escapeHtml(c)}">${c === 'All' ? 'Tutte le categorie' : escapeHtml(c)} <small>${c === 'All' ? data.length : counts[c]}</small></button></li>`
    ).join('');
}

function applyFilters() {
    const favs = getFavorites();
    const word = state.word.trim().toLowerCase();
    const list = data.filter((a) => {
        const price = Number(a.price);
        return (state.category === 'All' || a.category === state.category) &&
            (state.min === null || price >= state.min) &&
            (state.max === null || price <= state.max) &&
            (!word || a.name.toLowerCase().includes(word) || a.category.toLowerCase().includes(word)) &&
            (!state.onlyFavs || favs.includes(a.id));
    });
    if (state.sort === 'asc') list.sort((a, b) => a.price - b.price);
    if (state.sort === 'desc') list.sort((a, b) => b.price - a.price);
    if (state.sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name, 'it'));
    if (state.sort === 'new') list.sort((a, b) => b.id - a.id);
    return list;
}

function priceLabel() {
    const f = (v) => `${v.toLocaleString('it-IT')} €`;
    if (state.min !== null && state.max !== null) return `${f(state.min)} – ${f(state.max)}`;
    if (state.min !== null) return `Da ${f(state.min)}`;
    return `Fino a ${f(state.max)}`;
}

// filtri attivi come tag che si tolgono con un clic
function renderTags() {
    const tags = [];
    if (state.category !== 'All') tags.push({ label: state.category, clear: () => { state.category = 'All'; } });
    if (state.word.trim()) tags.push({ label: `“${state.word.trim()}”`, clear: () => { state.word = ''; siteSearch.value = ''; } });
    if (state.min !== null || state.max !== null) tags.push({ label: priceLabel(), clear: () => { state.min = null; state.max = null; } });
    if (state.onlyFavs) tags.push({ label: 'Solo preferiti', clear: () => { state.onlyFavs = false; } });

    activeTags.innerHTML = '';
    tags.forEach((tag) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'tag';
        button.innerHTML = `${escapeHtml(tag.label)} ${icon('x')}`;
        button.setAttribute('aria-label', `Rimuovi filtro ${tag.label}`);
        button.addEventListener('click', () => { tag.clear(); render(); });
        activeTags.appendChild(button);
    });
    filterBadge.textContent = tags.length;
    filterBadge.hidden = !tags.length;
    return tags.length;
}

// ---------- elenco ----------
function syncControls() {
    chips.querySelectorAll('.fcat').forEach((b) => {
        const on = b.dataset.cat === state.category;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
    });
    presetsBox.querySelectorAll('.preset').forEach((b) => {
        const p = PRESETS[Number(b.dataset.i)];
        b.classList.toggle('on', p.min === state.min && p.max === state.max);
    });
    sortSelect.value = state.sort;
    favOnly.checked = state.onlyFavs;
    if (document.activeElement !== minInput) minInput.value = state.min ?? '';
    if (document.activeElement !== maxInput) maxInput.value = state.max ?? '';
    if (siteSearch.value !== state.word && document.activeElement !== siteSearch) siteSearch.value = state.word;

    $('#listTitle').textContent = state.category === 'All' ? 'Tutti gli annunci' : state.category;
    $('#crumbCat').textContent = state.category === 'All' ? '' : state.category;
    document.title = `${state.category === 'All' ? 'Annunci' : state.category} — Presto.it`;
    document.querySelectorAll('.catnav a').forEach((a) => {
        const cat = new URL(a.href).searchParams.get('cat');
        a.classList.toggle('active', cat === state.category || (!cat && state.category === 'All' && !a.classList.contains('catnav__hot')));
    });
}

function drawCards(from, to) {
    const favs = getFavorites();
    const slice = visible.slice(from, to);
    const html = slice.map((a) => productCard(a, favs, `?item=${a.id}`)).join('');
    cardsWrapper.insertAdjacentHTML('beforeend', html);
    hydrateImages(cardsWrapper, slice, IMG_BASE);
}

function updateMore() {
    loadMore.hidden = shown >= visible.length;
}

function showMore() {
    if (shown >= visible.length) return;
    const next = Math.min(shown + PAGE, visible.length);
    drawCards(shown, next);
    shown = next;
    updateMore();
}

function render() {
    syncControls();
    writeUrl();
    visible = applyFilters();
    const hasFilters = renderTags();
    resultCount.innerHTML = `<b>${visible.length}</b> ${visible.length === 1 ? 'annuncio' : 'annunci'}`;
    cardsWrapper.setAttribute('aria-busy', 'false');
    cardsWrapper.innerHTML = '';
    shown = 0;

    if (!visible.length) {
        const noFavs = state.onlyFavs && !getFavorites().length;
        cardsWrapper.innerHTML = `
            <div class="empty">
                ${icon('frown')}
                <h3>Nessun risultato</h3>
                <p>${noFavs ? 'Non hai ancora salvato nessun annuncio.' : 'Prova a cambiare i filtri o a cercare un\'altra parola.'}</p>
                ${hasFilters ? `<button class="btn btn--primary" id="emptyReset">Cancella filtri</button>` : ''}
            </div>`;
        const reset = $('#emptyReset');
        if (reset) reset.addEventListener('click', resetAll);
        updateMore();
        return;
    }
    showMore();
}

function resetAll() {
    Object.assign(state, { category: 'All', onlyFavs: false, min: null, max: null, word: '', sort: 'default' });
    siteSearch.value = '';
    render();
}

// scroll infinito: quando la fine dell'elenco si avvicina, carica altre schede
const sentinelObserver = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) showMore();
}, { rootMargin: '600px 0px' });
sentinelObserver.observe($('#sentinel'));
loadMore.addEventListener('click', showMore);

// ---------- visti di recente ----------
function getRecent() { try { return JSON.parse(storageGet('recent')) || []; } catch (e) { return []; } }
function pushRecent(id) { storageSet('recent', JSON.stringify([id, ...getRecent().filter((x) => x !== id)].slice(0, 8))); }

function renderRecent() {
    const items = getRecent().map(findAnnuncio).filter(Boolean);
    $('#recent').hidden = !items.length;
    $('#recentList').innerHTML = items.map((a) =>
        `<button class="recent__item" data-id="${a.id}"><b>${escapeHtml(a.name)}</b><span>€ ${formatPrice(a.price)}</span></button>`
    ).join('');
}
$('#recentList').addEventListener('click', (event) => {
    const item = event.target.closest('.recent__item');
    if (item) openModal(findAnnuncio(Number(item.dataset.id)));
});

// ---------- dettaglio ----------
function findAnnuncio(id) { return data.find((a) => a.id === id); }

function fillModal(annuncio) {
    openedId = annuncio.id;
    setImage(modalImg, annuncio, IMG_BASE);
    modalImg.alt = annuncio.name;
    $('#modalCat').textContent = annuncio.category;
    $('#modalTitle').textContent = annuncio.name;
    $('#modalPrice').textContent = `€ ${formatPrice(annuncio.price)}`;
    syncModalFav();
    $('#modalDelete').hidden = !annuncio.own;

    const related = data.filter((a) => a.category === annuncio.category && a.id !== annuncio.id).slice(0, 3);
    $('#related').hidden = !related.length;
    $('#relatedList').innerHTML = related.map((a) =>
        `<button class="related__item" data-id="${a.id}"><span>${escapeHtml(a.name)}</span><span>€ ${formatPrice(a.price)}</span></button>`
    ).join('');

    const many = visible.length > 1 && visible.some((a) => a.id === annuncio.id);
    $('#modalPrev').hidden = !many;
    $('#modalNext').hidden = !many;
    writeUrl();
}

function openModal(annuncio) {
    if (!annuncio) return;
    pushRecent(annuncio.id);
    renderRecent();
    lastFocus = document.activeElement;
    fillModal(annuncio);
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
    $('#modalClose').focus();
}

function closeModal() {
    if (!modal.classList.contains('open')) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
    openedId = null;
    writeUrl();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}

function step(direction) {
    const index = visible.findIndex((a) => a.id === openedId);
    if (index === -1 || visible.length < 2) return;
    fillModal(visible[(index + direction + visible.length) % visible.length]);
}

function syncModalFav() {
    const isFav = getFavorites().includes(openedId);
    modalFav.classList.toggle('on', isFav);
    modalFav.setAttribute('aria-pressed', isFav);
}

// clic su una scheda: apre il dettaglio senza ricaricare la pagina
cardsWrapper.addEventListener('click', (event) => {
    const media = event.target.closest('.pcard__media');
    if (!media || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    openModal(findAnnuncio(Number(media.closest('.pcard').dataset.id)));
});

// se si toglie un preferito mentre si guardano solo i preferiti, l'elenco si aggiorna
document.addEventListener('favchange', (event) => {
    syncModalFav();
    if (event.detail.id === null) { // preferiti ricaricati dal server
        document.querySelectorAll('.pcard').forEach((card) => {
            const on = getFavorites().includes(Number(card.dataset.id));
            const b = card.querySelector('.pcard__fav');
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', on);
        });
        if (state.onlyFavs) render();
        return;
    }
    if (state.onlyFavs && !event.detail.on) render();
});

// dopo accesso o uscita l'elenco si ricarica (campi "tuo" e preferiti dipendono dall'utente)
authListeners.push(() => {
    annunciPromise = null;
    loadAnnunci().then((list) => {
        data = list;
        afterDataChange();
        render();
        if (openedId) { const a = findAnnuncio(openedId); if (a) fillModal(a); }
    }).catch(() => {});
});

modalFav.addEventListener('click', () => {
    const on = toggleFavorite(openedId);
    toast(on ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti', 'heart');
    syncModalFav();
    const card = cardsWrapper.querySelector(`.pcard[data-id="${openedId}"] .pcard__fav`);
    if (card) { card.classList.toggle('on', on); card.setAttribute('aria-pressed', on); }
    if (state.onlyFavs && !on) render();
});
// contatta il venditore: serve l'accesso, poi si scrive il primo messaggio
$('#modalContact').addEventListener('click', async () => {
    const a = findAnnuncio(openedId);
    if (a.own) { toast('Questo è un tuo annuncio', 'alert'); return; }
    if (!(await requireLogin('Accedi per scrivere al venditore.'))) return;
    openCompose(a);
});

const composeModal = $('#composeModal');
const composeForm = $('#composeForm');
function openCompose(a) {
    composeForm.dataset.id = a.id;
    $('#composeTitle').textContent = `Scrivi a ${a.seller ? a.seller.name : 'il venditore'}`;
    $('#composeAbout').textContent = `${a.name} — € ${formatPrice(a.price)}`;
    composeForm.elements.body.value = `Ciao, è ancora disponibile "${a.name}"?`;
    $('[data-err="compose"]').textContent = '';
    composeModal.classList.add('open');
    document.body.style.overflow = 'hidden';
    composeForm.elements.body.focus();
    composeForm.elements.body.select();
}
function closeCompose() {
    composeModal.classList.remove('open');
    document.body.style.overflow = modal.classList.contains('open') ? 'hidden' : '';
}
$('#composeClose').addEventListener('click', closeCompose);
composeModal.addEventListener('click', (event) => { if (event.target === composeModal) closeCompose(); });
composeForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = composeForm.elements.body.value.trim();
    const err = $('[data-err="compose"]');
    if (!body) { err.textContent = 'Scrivi un messaggio.'; return; }
    const button = composeForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const { id } = await api(`/listings/${composeForm.dataset.id}/conversation`, { method: 'POST', body: { body } });
        closeCompose();
        toast('Messaggio inviato', 'send');
        setTimeout(() => { location.href = `messaggi.html?c=${id}`; }, 600);
    } catch (error) {
        err.textContent = (error.errors && error.errors.body && error.errors.body[0]) || error.message;
    } finally {
        button.disabled = false;
    }
});
$('#modalShare').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(`${location.origin}${location.pathname}?item=${openedId}`);
        toast('Link copiato negli appunti', 'link');
    } catch (e) {
        toast('Impossibile copiare il link', 'alert');
    }
});
$('#relatedList').addEventListener('click', (event) => {
    const item = event.target.closest('.related__item');
    if (item) fillModal(findAnnuncio(Number(item.dataset.id)));
});
$('#modalPrev').addEventListener('click', () => step(-1));
$('#modalNext').addEventListener('click', () => step(1));
$('#modalClose').addEventListener('click', closeModal);
modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });

// ---------- pubblica annuncio ----------
const sellForm = $('#sellForm');
const sellPhoto = $('#sellPhoto');
const sellPreview = $('#sellPreview');
const sellPhotoText = $('#sellPhotoText');
let photoData = null;

function openSell() {
    lastFocus = document.activeElement;
    const select = $('#sellCategory');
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

async function startSell() {
    if (await requireLogin('Accedi per pubblicare un annuncio.')) openSell();
}
$('#btnSell').addEventListener('click', (event) => { event.preventDefault(); startSell(); });
$('#sellClose').addEventListener('click', closeSell);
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
        toast('Foto non valida', 'alert');
    }
});

sellForm.addEventListener('submit', async (event) => {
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

    const payload = { name, category: sellForm.elements.category.value, price: price.toFixed(2) };
    if (photoData) payload.photo = photoData;
    let ad;
    const submit = sellForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
        ad = normalize(await api('/listings', { method: 'POST', body: payload }));
    } catch (error) {
        submit.disabled = false;
        Object.entries(error.errors || {}).forEach(([key, msgs]) => {
            const slot = sellForm.querySelector(`[data-err="${key}"]`);
            if (slot) slot.textContent = msgs[0];
        });
        if (!Object.keys(error.errors || {}).length) toast(error.message, 'alert');
        return;
    }
    submit.disabled = false;
    data = [ad, ...data];
    afterDataChange();
    closeSell();
    resetSell();
    Object.assign(state, { category: 'All', word: '', min: null, max: null, sort: 'new' });
    siteSearch.value = '';
    render();
    toast('Annuncio pubblicato!', 'bolt');
});

$('#modalDelete').addEventListener('click', async () => {
    if (!confirm('Eliminare questo annuncio?')) return;
    try {
        await api(`/listings/${openedId}`, { method: 'DELETE' });
    } catch (error) {
        toast(error.message, 'alert');
        return;
    }
    data = data.filter((a) => a.id !== openedId);
    closeModal();
    afterDataChange();
    render();
    toast('Annuncio eliminato', 'trash');
});

function afterDataChange() {
    maxAvailable = Math.ceil(Math.max(...data.map((a) => Number(a.price))));
    buildChips();
    $('#sellCategory').innerHTML = '';
    renderRecent();
}

// ---------- controlli ----------
chips.addEventListener('click', (event) => {
    const button = event.target.closest('.fcat');
    if (!button) return;
    state.category = button.dataset.cat;
    render();
});
presetsBox.addEventListener('click', (event) => {
    const button = event.target.closest('.preset');
    if (!button) return;
    const p = PRESETS[Number(button.dataset.i)];
    const same = p.min === state.min && p.max === state.max;
    state.min = same ? null : p.min;
    state.max = same ? null : p.max;
    render();
});

let debounce;
function readPriceInputs() {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
        state.min = minInput.value === '' ? null : Math.max(0, Number(minInput.value));
        state.max = maxInput.value === '' ? null : Math.max(0, Number(maxInput.value));
        render();
    }, 350);
}
minInput.addEventListener('input', readPriceInputs);
maxInput.addEventListener('input', readPriceInputs);
sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; render(); });
favOnly.addEventListener('change', () => { state.onlyFavs = favOnly.checked; render(); });
$('#btnReset').addEventListener('click', resetAll);

// la ricerca dell'header filtra l'elenco senza lasciare la pagina
let searchTimer;
siteSearch.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.word = siteSearch.value; render(); }, 220);
});
$('#siteSearchForm').addEventListener('submit', (event) => {
    event.preventDefault();
    state.word = siteSearch.value;
    render();
});

// pannello filtri su mobile
function setDrawer(open) {
    filters.classList.toggle('open', open);
    backdrop.hidden = !open;
    openFiltersBtn.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
}
openFiltersBtn.addEventListener('click', () => setDrawer(true));
$('#closeFilters').addEventListener('click', () => setDrawer(false));
$('#applyFilters').addEventListener('click', () => setDrawer(false));
backdrop.addEventListener('click', () => setDrawer(false));

document.addEventListener('keydown', (event) => {
    if (document.querySelector('#authModal.open')) return;
    if (composeModal.classList.contains('open')) {
        if (event.key === 'Escape') closeCompose();
        else trapFocus(composeModal, event);
        return;
    }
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
    if (event.key === 'Escape') setDrawer(false);
});

// ---------- avvio ----------
readUrl();
siteSearch.value = state.word;
const params = new URLSearchParams(location.search);
const requestedItem = Number(params.get('item')) || null;

loadAnnunci(`${SITE_BASE}annunci.json`)
    .then((list) => {
        data = list;
        maxAvailable = Math.ceil(Math.max(...data.map((a) => Number(a.price))));
        buildChips();
        buildPresets();
        render();
        renderRecent();

        if (requestedItem) openModal(findAnnuncio(requestedItem));
        else if (params.get('new') === '1') { startSell(); history.replaceState(null, '', location.pathname); }
    })
    .catch(() => {
        cardsWrapper.setAttribute('aria-busy', 'false');
        cardsWrapper.innerHTML = `<div class="empty">${icon('alert')}<h3>Impossibile caricare gli annunci</h3><p>Apri il sito tramite un server locale.</p></div>`;
    });
