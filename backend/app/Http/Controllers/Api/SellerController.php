<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SellerController extends Controller
{
    /** profilo pubblico del venditore: nome, anzianità e annunci (niente email) */
    public function show(Request $request, User $user): JsonResponse
    {
        $viewer = $request->user('sanctum');
        $favorites = $viewer ? $viewer->favorites()->pluck('listings.id')->all() : [];
        $listings = $user->listings()->with('user:id,name')->latest('id')->get();
        $listingController = app(ListingController::class);

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'since' => $user->created_at?->toIso8601String(),
            'count' => $listings->count(),
            'listings' => $listings->map(fn ($l) => $listingController->payload($l, $viewer?->id, $favorites))->values(),
        ]);
    }
}
