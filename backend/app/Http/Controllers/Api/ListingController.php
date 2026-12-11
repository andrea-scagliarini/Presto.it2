<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Listing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ListingController extends Controller
{
    private const MAX_PHOTOS = 5;

    /** elenco pubblico; se la richiesta porta un token, indica anche annunci propri e preferiti */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user('sanctum');
        $favorites = $user ? $user->favorites()->pluck('listings.id')->all() : [];

        $items = Listing::with(['user:id,name', 'photos'])->withCount(['favoritedBy as favorites_count', 'conversations as conversations_count'])->orderBy('id')->get()
            ->map(fn (Listing $l) => $this->payload($l, $user?->id, $favorites));

        return response()->json($items);
    }

    /** un singolo annuncio (pagina di dettaglio) */
    public function show(Request $request, Listing $listing): JsonResponse
    {
        $user = $request->user('sanctum');
        $favorites = $user ? $user->favorites()->pluck('listings.id')->all() : [];

        return response()->json($this->payload($listing->load(['user:id,name,created_at', 'photos'])->loadCount(['favoritedBy as favorites_count', 'conversations as conversations_count']), $user?->id, $favorites));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:80'],
            'category' => ['required', 'string', 'max:40'],
            'price' => ['required', 'numeric', 'gt:0', 'max:9999999'],
            'description' => ['nullable', 'string', 'max:1000'],
            'city' => ['nullable', 'string', 'max:60'],
            'condition' => ['nullable', 'in:nuovo,usato,ricondizionato'],
            'photo' => ['nullable', 'string'],
            'photos' => ['nullable', 'array', 'max:'.self::MAX_PHOTOS],
            'photos.*' => ['string'],
        ], [
            'name.min' => 'Inserisci un titolo di almeno 3 caratteri.',
            'price.gt' => 'Inserisci un prezzo maggiore di zero.',
        ]);

        $uploads = $data['photos'] ?? (isset($data['photo']) ? [$data['photo']] : []);
        $paths = array_map(fn ($u) => $this->storePhoto($u), $uploads);

        $listing = $request->user()->listings()->create([
            'name' => trim($data['name']),
            'category' => $data['category'],
            'price' => $data['price'],
            'description' => $data['description'] ?? null,
            'city' => isset($data['city']) ? trim($data['city']) ?: null : null,
            'condition' => $data['condition'] ?? 'usato',
            'photo' => $paths[0] ?? null,
        ]);
        foreach ($paths as $i => $path) {
            $listing->photos()->create(['path' => $path, 'position' => $i]);
        }

        return response()->json($this->payload($listing->load(['user:id,name', 'photos']), $request->user()->id, []), 201);
    }

    /** modifica di un proprio annuncio; remove_photos = id delle foto da togliere, photos = nuove foto (data URL) */
    public function update(Request $request, Listing $listing): JsonResponse
    {
        abort_unless($listing->user_id === $request->user()->id, 403, 'Puoi modificare solo i tuoi annunci.');

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'min:3', 'max:80'],
            'category' => ['sometimes', 'required', 'string', 'max:40'],
            'price' => ['sometimes', 'required', 'numeric', 'gt:0', 'max:9999999'],
            'description' => ['nullable', 'string', 'max:1000'],
            'city' => ['nullable', 'string', 'max:60'],
            'condition' => ['nullable', 'in:nuovo,usato,ricondizionato'],
            'photos' => ['nullable', 'array', 'max:'.self::MAX_PHOTOS],
            'photos.*' => ['string'],
            'remove_photos' => ['nullable', 'array'],
            'remove_photos.*' => ['integer'],
        ], [
            'name.min' => 'Inserisci un titolo di almeno 3 caratteri.',
            'price.gt' => 'Inserisci un prezzo maggiore di zero.',
        ]);

        $remove = $listing->photos()->whereIn('id', $data['remove_photos'] ?? [])->get();
        $remaining = $listing->photos()->count() - $remove->count();
        abort_if($remaining + count($data['photos'] ?? []) > self::MAX_PHOTOS, 422, 'Un annuncio può avere al massimo '.self::MAX_PHOTOS.' foto.');

        $added = array_map(fn ($u) => $this->storePhoto($u), $data['photos'] ?? []);
        foreach ($remove as $photo) {
            Storage::disk('public')->delete($photo->path);
            $photo->delete();
        }
        $next = (int) $listing->photos()->max('position') + 1;
        foreach ($added as $i => $path) {
            $listing->photos()->create(['path' => $path, 'position' => $next + $i]);
        }

        $listing->fill(collect($data)->only(['name', 'category', 'price', 'description', 'city', 'condition'])->all());
        $listing->photo = $listing->photos()->first()?->path;
        $listing->save();

        return response()->json($this->payload(
            $listing->load(['user:id,name', 'photos'])->loadCount(['favoritedBy as favorites_count', 'conversations as conversations_count']),
            $request->user()->id,
            $request->user()->favorites()->pluck('listings.id')->all()
        ));
    }

    public function destroy(Request $request, Listing $listing): JsonResponse
    {
        abort_unless($listing->user_id === $request->user()->id, 403, 'Puoi eliminare solo i tuoi annunci.');

        foreach ($listing->photos as $photo) {
            Storage::disk('public')->delete($photo->path);
        }
        if ($listing->photo) {
            Storage::disk('public')->delete($listing->photo);
        }
        $listing->delete();

        return response()->json(['ok' => true]);
    }

    /** accetta una foto come data URL (jpeg/png/webp, max ~2,5 MB) e la salva su disco */
    private function storePhoto(string $dataUrl): ?string
    {
        if (! preg_match('#^data:image/(jpeg|png|webp);base64,(.+)$#s', $dataUrl, $m)) {
            abort(422, 'Formato foto non valido.');
        }
        $binary = base64_decode($m[2], true);
        if ($binary === false || strlen($binary) > 2_500_000 || @getimagesizefromstring($binary) === false) {
            abort(422, 'Foto non valida o troppo grande.');
        }
        $path = 'listings/'.Str::uuid().'.'.($m[1] === 'jpeg' ? 'jpg' : $m[1]);
        Storage::disk('public')->put($path, $binary);

        return $path;
    }

    public function payload(Listing $l, ?int $userId, array $favorites): array
    {
        return [
            'id' => $l->id,
            'name' => $l->name,
            'category' => $l->category,
            'price' => number_format((float) $l->price, 2, '.', ''),
            'description' => $l->description,
            'city' => $l->city,
            'condition' => $l->condition,
            'photo' => $l->photo ? asset('storage/'.$l->photo) : null,
            'photos' => $l->relationLoaded('photos')
                ? $l->photos->map(fn ($p) => ['id' => $p->id, 'url' => asset('storage/'.$p->path)])->values()->all()
                : [],
            'seller' => ['id' => $l->user_id, 'name' => $l->user?->name],
            'own' => $userId !== null && $l->user_id === $userId,
            'favorited' => in_array($l->id, $favorites, true),
            'created_at' => $l->created_at?->toIso8601String(),
        ] + ($userId !== null && $l->user_id === $userId ? [
            'stats' => ['favorites' => (int) ($l->favorites_count ?? 0), 'conversations' => (int) ($l->conversations_count ?? 0)],
        ] : []);
    }
}
