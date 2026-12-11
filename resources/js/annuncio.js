// Pagina di dettaglio di un annuncio (richiede common.js)

const $ = (selector) => document.querySelector(selector);
const IMG_BASE = `${SITE_BASE}resources/img/img/`;
const id = Number(new URLSearchParams(location.search).get('id'));
let ad = null;

function fact(label, value) {
    return value ? `<li><span>${label}</span><b>${escapeHtml(value)}</b></li>` : '';
}

function syncButtons() {
    const fav = getFavorites().includes(ad.id);
    $('#adFav').classList.toggle('on', fav);
    $('#adFav').setAttribute('aria-pressed', fav);
    const cmp = getCompare().includes(ad.id);
    $('#adCompare').classList.toggle('on', cmp);
    $('#adCompare').setAttribute('aria-pressed', cmp);
}

// dati strutturati per i motori di ricerca
function setStructuredData(a) {
    const tag = document.createElement('script');
    tag.type = 'application/ld+json';
    tag.textContent = JSON.stringify({
        '@context': 'https://schema.org', '@type': 'Product', name: a.name, category: a.category,
        description: a.description || a.name,
        image: new URL(imageSources(a, IMG_BASE)[0], location.href).href,
        offers: { '@type': 'Offer', priceCurrency: 'EUR', price: Number(a.price).toFixed(2), itemCondition: a.condition === 'nuovo' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition', availability: 'https://schema.org/InStock' },
    });
    document.head.appendChild(tag);
}

function show(list) {
    ad = list.find((a) => a.id === id);
    if (!ad) {
        $('#adState').innerHTML = `${icon('frown')} Annuncio non trovato. <a href="annunci.html">Torna agli annunci</a>`;
        return;
    }
    document.title = `${ad.name} — Presto.it`;
    const description = `${ad.name}, € ${formatPrice(ad.price)}${ad.city ? ` a ${ad.city}` : ''}. ${ad.category} su Presto.it.`;
    document.querySelector('meta[name="description"]').content = description;
    setStructuredData(ad);

    $('#adState').hidden = true;
    $('#adBox').hidden = false;
    $('#adCrumb').textContent = ad.category;
    $('#adCrumb').href = `annunci.html?cat=${encodeURIComponent(ad.category)}`;
    setImage($('#adImg'), ad, IMG_BASE);
    $('#adImg').alt = ad.name;
    drawGallery();
    $('#adNew').hidden = !isNew(ad);
    $('#adCat').textContent = ad.category;
    $('#adTitle').textContent = ad.name;
    $('#adPrice').textContent = `€ ${formatPrice(ad.price)}`;
    $('#adFacts').innerHTML = fact('Condizione', CONDITIONS[ad.condition]) + fact('Città', ad.city) + fact('Pubblicato', dateLabel(ad.created_at)) + fact('Codice', `#${ad.id}`);
    $('#adDesc').textContent = ad.description || 'Il venditore non ha aggiunto una descrizione. Scrivigli per saperne di più.';
    $('#adDelete').hidden = !ad.own;
    $('#adEdit').hidden = !ad.own;
    $('#adReport').hidden = !!ad.own;
    $('#adContact').hidden = !!ad.own;

    if (ad.seller && ad.seller.name) {
        $('#adSeller').href = `venditore.html?id=${ad.seller.id}`;
        $('#adSellerName').textContent = ad.seller.name;
        $('#adSellerAv').textContent = ad.seller.name.trim()[0].toUpperCase();
    } else {
        $('#adSeller').hidden = true;
    }

    const related = list.filter((a) => a.category === ad.category && a.id !== ad.id).slice(0, 4);
    $('#adMore').hidden = !related.length;
    $('#adRelated').innerHTML = related.map((a) => productCard(a, getFavorites(), adUrl(a.id))).join('');
    hydrateImages($('#adRelated'), related, IMG_BASE);
    syncButtons();
}

// galleria: miniature sotto la foto, clic per l'ingrandimento a schermo intero
let photoIndex = 0;
function drawGallery() {
    const urls = adPhotos(ad);
    photoIndex = 0;
    const box = $('#adThumbs');
    box.hidden = urls.length < 2;
    box.innerHTML = urls.map((u, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-i="${i}" aria-label="Foto ${i + 1} di ${urls.length}"><img src="${u}" alt="" loading="lazy"></button>`).join('');
}
$('#adThumbs').addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    photoIndex = Number(b.dataset.i);
    const urls = adPhotos(ad);
    $('#adImg').removeAttribute('srcset');
    $('#adImg').src = urls[photoIndex];
    $('#adThumbs').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
});
$('#adZoom').addEventListener('click', () => {
    const urls = adPhotos(ad);
    openLightbox(urls.length ? urls : [$('#adImg').currentSrc || $('#adImg').src], photoIndex, ad.name);
});
$('#adEdit').addEventListener('click', async () => {
    const saved = await openListingEditor(ad);
    if (saved) { annunciPromise = null; const list = await loadAnnunci(); show(list); toast('Annuncio aggiornato', 'check'); }
});
$('#adContact').addEventListener('click', () => contactSeller(ad));
$('#adReport').addEventListener('click', () => reportAd(ad));
$('#adFav').addEventListener('click', () => {
    const on = toggleFavorite(ad.id);
    toast(on ? 'Aggiunto ai preferiti' : 'Rimosso dai preferiti', 'heart');
    syncButtons();
});
$('#adCompare').addEventListener('click', () => { toggleCompare(ad.id); syncButtons(); });
$('#adShare').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); toast('Link copiato negli appunti', 'link'); }
    catch (e) { toast('Impossibile copiare il link', 'alert'); }
});
$('#adDelete').addEventListener('click', async () => {
    if (!confirm('Eliminare questo annuncio?')) return;
    try { await api(`/listings/${ad.id}`, { method: 'DELETE' }); } catch (error) { toast(error.message, 'alert'); return; }
    location.href = 'annunci.html';
});
document.addEventListener('favchange', () => ad && syncButtons());
document.addEventListener('comparechange', () => ad && syncButtons());
authListeners.push(() => { annunciPromise = null; loadAnnunci().then(show).catch(() => {}); });

if (!id) $('#adState').textContent = 'Annuncio non valido.';
else loadAnnunci().then(show).catch(() => { $('#adState').innerHTML = `${icon('alert')} Impossibile caricare l'annuncio. Controlla la connessione.`; });
