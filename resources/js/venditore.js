// Profilo pubblico del venditore (richiede common.js)

const $ = (selector) => document.querySelector(selector);
const IMG_BASE = `${SITE_BASE}resources/img/img/`;
const sellerId = Number(new URLSearchParams(location.search).get('id'));

async function start() {
    if (!sellerId) { $('#sellerState').textContent = 'Venditore non valido.'; return; }
    try {
        const seller = await api(`/sellers/${sellerId}`);
        const list = seller.listings.map(normalize);
        document.title = `${seller.name} — Presto.it`;
        $('#sellerState').hidden = true;
        $('#sellerHead').hidden = false;
        $('#sellerCrumb').textContent = seller.name;
        $('#sellerName').textContent = seller.name;
        $('#sellerAv').textContent = seller.name.trim()[0].toUpperCase();
        const since = new Date(seller.since).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
        $('#sellerMeta').textContent = `Su Presto.it da ${since} · ${seller.count} ${seller.count === 1 ? 'annuncio' : 'annunci'}`;
        $('#sellerGrid').innerHTML = list.length
            ? list.map((a) => productCard(a, getFavorites(), adUrl(a.id))).join('')
            : `<div class="empty">${icon('frown')}<h3>Nessun annuncio</h3><p>Questo venditore non ha annunci attivi.</p></div>`;
        hydrateImages($('#sellerGrid'), list, IMG_BASE);
    } catch (error) {
        $('#sellerState').innerHTML = `${icon('alert')} ${escapeHtml(error.offline ? 'Il profilo richiede il server: avvia il backend Laravel.' : 'Venditore non trovato.')}`;
    }
}
authListeners.push(start);
start();
