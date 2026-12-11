<?php

namespace Database\Seeders;

/** dati di esempio (città, condizione, descrizione, data) per gli annunci importati dal file statico */
class DemoListingData
{
    public const CITIES = ['Milano', 'Roma', 'Torino', 'Napoli', 'Bologna', 'Firenze', 'Genova', 'Verona'];

    public const CONDITIONS = ['nuovo', 'usato', 'ricondizionato'];

    private const INTRO = [
        'Elettronica' => 'Dispositivo perfettamente funzionante, testato e pulito. Include caricatore e accessori originali.',
        'Motori' => 'Ben tenuto, tagliandi regolari e nessun problema meccanico. Visibile e provabile su appuntamento.',
        'Sport' => 'Attrezzatura in ottime condizioni, usata poche volte. Ideale per chi vuole iniziare senza spendere troppo.',
        'Immobili' => 'Soluzione luminosa e ben collegata, pronta da abitare. Disponibile per visite nei giorni feriali.',
        'Abbigliamento' => 'Capo di qualità, lavato e stirato. Nessun difetto, taglia come da etichetta.',
        'Arredamento' => 'Pezzo robusto e curato, perfetto per dare carattere alla stanza. Ritiro a mano, aiuto nel carico.',
        'Giardinaggio' => 'Ottimo per il tuo spazio verde, funziona senza problemi e si pulisce facilmente.',
        'Musica' => 'Strumento in ottimo stato, suono pulito e pronto da suonare. Possibile provarlo prima dell\'acquisto.',
    ];

    public static function for(int $id, string $name, string $category): array
    {
        return [
            'city' => self::CITIES[$id % count(self::CITIES)],
            'condition' => self::CONDITIONS[($id * 7) % 5 === 0 ? 0 : (($id % 4 === 0) ? 2 : 1)],
            'description' => $name.'. '.(self::INTRO[$category] ?? 'Annuncio curato, informazioni disponibili in chat.').' Scrivimi per qualsiasi domanda o per concordare il ritiro.',
            'created_at' => now()->subHours($id * 7),
        ];
    }
}
