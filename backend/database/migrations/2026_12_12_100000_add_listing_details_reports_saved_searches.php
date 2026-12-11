<?php

use App\Models\Listing;
use Database\Seeders\DemoListingData;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('listings', function (Blueprint $table) {
            $table->string('city', 60)->nullable()->index()->after('category');
            $table->string('condition', 20)->default('usato')->after('city');
        });

        // gli annunci già presenti ricevono città, condizione, descrizione e una data scaglionata
        foreach (Listing::whereNull('city')->get() as $listing) {
            $demo = DemoListingData::for($listing->id, $listing->name, $listing->category);
            DB::table('listings')->where('id', $listing->id)->update([
                'city' => $demo['city'],
                'condition' => $demo['condition'],
                'description' => $listing->description ?: $demo['description'],
                'created_at' => $demo['created_at'],
            ]);
        }

        Schema::create('reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('listing_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('reason', 30);
            $table->string('details', 500)->nullable();
            $table->timestamps();
            $table->unique(['listing_id', 'user_id']);
        });

        Schema::create('saved_searches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->json('filters');
            $table->unsignedBigInteger('last_seen_id')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_searches');
        Schema::dropIfExists('reports');
        Schema::table('listings', function (Blueprint $table) {
            $table->dropColumn(['city', 'condition']);
        });
    }
};
