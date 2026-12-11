<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ConversationController;
use App\Http\Controllers\Api\FavoriteController;
use App\Http\Controllers\Api\ListingController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\SavedSearchController;
use App\Http\Controllers\Api\SellerController;
use Illuminate\Support\Facades\Route;

// pubbliche
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:6,1');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::get('/listings', [ListingController::class, 'index']);
Route::get('/listings/{listing}', [ListingController::class, 'show'])->whereNumber('listing');
Route::get('/sellers/{user}', [SellerController::class, 'show'])->whereNumber('user');

// con account
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::post('/listings', [ListingController::class, 'store'])->middleware('throttle:20,1');
    Route::put('/listings/{listing}', [ListingController::class, 'update'])->middleware('throttle:30,1');
    Route::delete('/listings/{listing}', [ListingController::class, 'destroy']);

    Route::post('/listings/{listing}/report', [ReportController::class, 'store'])->middleware('throttle:10,1');

    Route::get('/saved-searches', [SavedSearchController::class, 'index']);
    Route::post('/saved-searches', [SavedSearchController::class, 'store'])->middleware('throttle:30,1');
    Route::post('/saved-searches/{search}/seen', [SavedSearchController::class, 'seen']);
    Route::delete('/saved-searches/{search}', [SavedSearchController::class, 'destroy']);

    Route::get('/favorites', [FavoriteController::class, 'index']);
    Route::post('/favorites/sync', [FavoriteController::class, 'sync']);
    Route::put('/favorites/{listing}', [FavoriteController::class, 'store']);
    Route::delete('/favorites/{listing}', [FavoriteController::class, 'destroy']);

    Route::get('/conversations', [ConversationController::class, 'index']);
    Route::get('/conversations/unread', [ConversationController::class, 'unread']);
    Route::post('/listings/{listing}/conversation', [ConversationController::class, 'start'])->middleware('throttle:30,1');
    Route::get('/conversations/{conversation}', [ConversationController::class, 'show']);
    Route::post('/conversations/{conversation}/messages', [ConversationController::class, 'send'])->middleware('throttle:60,1');
});
