// "I miei annunci": elenco, modifica, eliminazione e statistiche (richiede common.js)

const $ = (selector) => document.querySelector(selector);
const IMG_BASE = `${SITE_BASE}resources/img/img/`;
let mine = [];

function draw() {
    $('#mineState').hidden = mine.length > 0;
    if (!mine.length) $('#mineState').innerHTML = `${icon('tag')} Non hai ancora pubblicato annunci. <button class="btn btn--primary btn--sm" id="mineEmpty">Pubblica il primo</button>`;
    $('#mineList').innerHTML = mine.map((a) => `
        <article class="mrow" data-id="${a.id}">
            <a class="mrow__img" href="${adUrl(a.id)}"><img data-item="${a.id}" alt="${escapeHtml(a.name)}" width="120" height="120" loading="lazy"></a>
            <div class="mrow__main">
                <a class="mrow__name" href="${adUrl(a.id)}">${escapeHtml(a.name)}</a>
                <span class="mrow__meta">${escapeHtml(a.category)} · ${escapeHtml(a.city || 'città non indicata')} · ${escapeHtml(CONDITIONS[a.condition] || '')} · ${escapeHtml(dateLabel(a.created_at))}</span>
                <b>€ ${formatPrice(a.price)}</b>
            </div>
            <ul class="mrow__stats" aria-label="Statistiche">
                <li>${icon('heart')} <b>${a.stats ? a.stats.favorites : 0}</b> preferiti</li>
                <li>${icon('message')} <b>${a.stats ? a.stats.conversations : 0}</b> contatti</li>
            </ul>
            <div class="mrow__actions">
                <button class="btn btn--ghost btn--sm" data-edit="${a.id}">${icon('sliders')} Modifica</button>
                <button class="btn btn--ghost btn--sm" data-del="${a.id}" aria-label="Elimina ${escapeHtml(a.name)}">${icon('trash')}</button>
            </div>
        </article>`).join('');
    hydrateImages($('#mineList'), mine, IMG_BASE);
}

async function start() {
    const logged = !!getToken();
    $('#mineGate').hidden = logged;
    $('#mineNew').hidden = !logged;
    $('#mineState').hidden = !logged;
    $('#mineList').innerHTML = '';
    if (!logged) return;
    try {
        annunciPromise = null;
        mine = (await loadAnnunci()).filter((a) => a.own);
        draw();
    } catch (e) { $('#mineState').innerHTML = `${icon('alert')} Impossibile caricare i tuoi annunci.`; }
}

async function create() {
    const ad = await openListingEditor();
    if (ad) { toast('Annuncio pubblicato!', 'bolt'); start(); }
}

$('#mineNew').addEventListener('click', create);
$('#mineLogin').addEventListener('click', () => openAuth('Accedi per gestire i tuoi annunci.'));
document.addEventListener('click', async (event) => {
    if (event.target.closest('#mineEmpty')) { create(); return; }
    const edit = event.target.closest('[data-edit]');
    const del = event.target.closest('[data-del]');
    if (edit) {
        const saved = await openListingEditor(mine.find((a) => String(a.id) === edit.dataset.edit));
        if (saved) { toast('Annuncio aggiornato', 'check'); start(); }
    } else if (del) {
        if (!confirm('Eliminare questo annuncio?')) return;
        try { await api(`/listings/${del.dataset.del}`, { method: 'DELETE' }); toast('Annuncio eliminato', 'trash'); start(); }
        catch (error) { toast(error.message, 'alert'); }
    }
});
authListeners.push(start);
start();
