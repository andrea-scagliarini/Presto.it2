<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Listing;
use App\Models\SavedSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SavedSearchController extends Controller
{
    private const KEYS = ['category', 'q', 'min', 'max', 'city', 'condition'];

    /** ricerche salvate con il numero di annunci nuovi dall'ultima visita */
    public function index(Request $request): JsonResponse
    {
        return response()->json(
            $request->user()->savedSearches()->latest('id')->get()->map(fn (SavedSearch $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'filters' => $s->filters,
                'new' => $s->newCount(),
            ])->values()
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'filters' => ['required', 'array'],
        ], ['name.required' => 'Dai un nome alla ricerca.']);

        $filters = collect($data['filters'])->only(self::KEYS)->filter(fn ($v) => $v !== null && $v !== '')->all();
        abort_if(! $filters, 422, 'Imposta almeno un filtro prima di salvare la ricerca.');
        abort_if($request->user()->savedSearches()->count() >= 20, 422, 'Hai raggiunto il limite di 20 ricerche salvate.');

        $search = $request->user()->savedSearches()->create([
            'name' => trim($data['name']),
            'filters' => $filters,
            'last_seen_id' => (int) Listing::max('id'),
        ]);

        return response()->json(['id' => $search->id, 'name' => $search->name, 'filters' => $search->filters, 'new' => 0], 201);
    }

    /** azzera l'avviso: l'utente ha visto i risultati */
    public function seen(Request $request, SavedSearch $search): JsonResponse
    {
        abort_unless($search->user_id === $request->user()->id, 403);
        $search->update(['last_seen_id' => (int) Listing::max('id')]);

        return response()->json(['ok' => true]);
    }

    public function destroy(Request $request, SavedSearch $search): JsonResponse
    {
        abort_unless($search->user_id === $request->user()->id, 403);
        $search->delete();

        return response()->json(['ok' => true]);
    }
}
