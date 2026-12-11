<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Listing;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FavoriteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json($request->user()->favorites()->pluck('listings.id')->values());
    }

    public function store(Request $request, Listing $listing): JsonResponse
    {
        $request->user()->favorites()->syncWithoutDetaching([$listing->id]);

        return response()->json(['ok' => true, 'favorited' => true]);
    }

    public function destroy(Request $request, Listing $listing): JsonResponse
    {
        $request->user()->favorites()->detach($listing->id);

        return response()->json(['ok' => true, 'favorited' => false]);
    }

    /** unisce i preferiti salvati in locale (prima dell'accesso) con quelli dell'account */
    public function sync(Request $request): JsonResponse
    {
        $data = $request->validate(['ids' => ['present', 'array', 'max:500'], 'ids.*' => ['integer']]);

        $existing = Listing::whereIn('id', $data['ids'])->pluck('id')->all();
        $request->user()->favorites()->syncWithoutDetaching($existing);

        return response()->json($request->user()->favorites()->pluck('listings.id')->values());
    }
}
