// Confronto affiancato di fino a tre annunci (richiede common.js)

const $ = (selector) => document.querySelector(selector);
const IMG_BASE = `${SITE_BASE}resources/img/img/`;
let all = [];

function draw() {
    const ids = getCompare();
    const items = ids.map((id) => all.find((a) => a.id === id)).filter(Boolean);
    $('#cmpState').hidden = items.length >= 2;
    $('#cmpBox').hidden = items.length < 2;
    if (items.length < 2) {
        $('#cmpState').innerHTML = `${icon('compare')} Scegli almeno due annunci da confrontare con il pulsante <b>Confronta</b> nei dettagli. <a href="annunci.html">Vai agli annunci</a>`;
        return;
    }
    const best = Math.min(...items.map((a) => Number(a.price)));
    const rows = [
        ['Prezzo', (a) => `<b class="${Number(a.price) === best ? 'cmp__best' : ''}">€ ${formatPrice(a.price)}</b>${Number(a.price) === best ? ' <small>più basso</small>' : ''}`],
        ['Categoria', (a) => escapeHtml(a.category)],
        ['Condizione', (a) => escapeHtml(CONDITIONS[a.condition] || '—')],
        ['Città', (a) => escapeHtml(a.city || '—')],
        ['Pubblicato', (a) => escapeHtml(dateLabel(a.created_at) || '—')],
        ['Venditore', (a) => a.seller ? `<a href="venditore.html?id=${a.seller.id}">${escapeHtml(a.seller.name)}</a>` : '—'],
        ['Descrizione', (a) => `<span class="cmp__desc">${escapeHtml(a.description || '—')}</span>`],
    ];
    $('#cmpBox').style.setProperty('--cols', items.length);
    $('#cmpBox').innerHTML = `
        <div class="cmp__row cmp__row--head"><span></span>${items.map((a) => `
            <div class="cmp__cell">
                <a href="${adUrl(a.id)}"><img data-item="${a.id}" alt="${escapeHtml(a.name)}" width="300" height="220" loading="lazy"></a>
                <a class="cmp__name" href="${adUrl(a.id)}">${escapeHtml(a.name)}</a>
                <button class="btn btn--ghost btn--sm" data-remove="${a.id}">${icon('x')} Togli</button>
            </div>`).join('')}</div>
        ${rows.map(([label, fn]) => `<div class="cmp__row"><span>${label}</span>${items.map((a) => `<div class="cmp__cell">${fn(a)}</div>`).join('')}</div>`).join('')}`;
    hydrateImages($('#cmpBox'), items, IMG_BASE);
}

$('#cmpBox').addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove]');
    if (button) toggleCompare(Number(button.dataset.remove));
});
document.addEventListener('comparechange', draw);

loadAnnunci().then((list) => { all = list; draw(); })
    .catch(() => { $('#cmpState').innerHTML = `${icon('alert')} Impossibile caricare gli annunci.`; });
