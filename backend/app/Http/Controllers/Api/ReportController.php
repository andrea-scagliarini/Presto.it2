<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Listing;
use App\Models\Report;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    /** segnala un annuncio (una sola segnalazione per utente) */
    public function store(Request $request, Listing $listing): JsonResponse
    {
        abort_if($listing->user_id === $request->user()->id, 422, 'Non puoi segnalare un tuo annuncio.');

        $data = $request->validate([
            'reason' => ['required', 'in:truffa,vietato,duplicato,non_pertinente,altro'],
            'details' => ['nullable', 'string', 'max:500'],
        ], ['reason.required' => 'Scegli un motivo.', 'reason.in' => 'Motivo non valido.']);

        Report::updateOrCreate(
            ['listing_id' => $listing->id, 'user_id' => $request->user()->id],
            ['reason' => $data['reason'], 'details' => $data['details'] ?? null]
        );

        return response()->json(['ok' => true], 201);
    }
}
