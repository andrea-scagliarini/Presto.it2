<?php

namespace Tests\Feature;

use App\Models\Listing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ExtrasTest extends TestCase
{
    use RefreshDatabase;

    private function listing(User $owner, array $extra = []): Listing
    {
        return Listing::create($extra + ['user_id' => $owner->id, 'name' => 'Bici', 'category' => 'Sport', 'price' => 100, 'city' => 'Roma', 'condition' => 'usato']);
    }

    public function test_dettaglio_annuncio_con_nuovi_campi_e_profilo_venditore(): void
    {
        $seller = User::factory()->create(['name' => 'Giulia Bianchi']);
        $l = $this->listing($seller, ['description' => 'Ottima']);

        $this->getJson("/api/listings/{$l->id}")->assertOk()
            ->assertJsonPath('city', 'Roma')->assertJsonPath('condition', 'usato')->assertJsonPath('description', 'Ottima');
        $this->getJson("/api/sellers/{$seller->id}")->assertOk()
            ->assertJsonPath('name', 'Giulia Bianchi')->assertJsonPath('count', 1)->assertJsonMissingPath('email');
    }

    public function test_pubblicazione_con_citta_e_condizione(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/listings', ['name' => 'Chitarra', 'category' => 'Musica', 'price' => 80, 'city' => 'Torino', 'condition' => 'nuovo'])
            ->assertCreated()->assertJsonPath('city', 'Torino')->assertJsonPath('condition', 'nuovo');
        $this->postJson('/api/listings', ['name' => 'Chitarra', 'category' => 'Musica', 'price' => 80, 'condition' => 'rotto'])->assertStatus(422);
    }

    public function test_segnalazione(): void
    {
        $seller = User::factory()->create();
        $l = $this->listing($seller);
        $this->postJson("/api/listings/{$l->id}/report", ['reason' => 'truffa'])->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create());
        $this->postJson("/api/listings/{$l->id}/report", ['reason' => 'boh'])->assertStatus(422);
        $this->postJson("/api/listings/{$l->id}/report", ['reason' => 'truffa', 'details' => 'sospetto'])->assertCreated();
        $this->postJson("/api/listings/{$l->id}/report", ['reason' => 'duplicato'])->assertCreated();
        $this->assertDatabaseCount('reports', 1);

        Sanctum::actingAs($seller);
        $this->postJson("/api/listings/{$l->id}/report", ['reason' => 'truffa'])->assertStatus(422);
    }

    public function test_ricerche_salvate_con_avviso_nuovi_annunci(): void
    {
        $seller = User::factory()->create();
        $this->listing($seller);
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->postJson('/api/saved-searches', ['name' => 'x', 'filters' => []])->assertStatus(422);
        $id = $this->postJson('/api/saved-searches', ['name' => 'Sport a Roma', 'filters' => ['category' => 'Sport', 'city' => 'Roma', 'max' => 200]])
            ->assertCreated()->assertJsonPath('new', 0)->json('id');

        $this->listing($seller, ['name' => 'Pallone']);            // corrisponde
        $this->listing($seller, ['category' => 'Musica']);         // non corrisponde
        $this->listing($seller, ['price' => 900]);                 // troppo caro

        $this->getJson('/api/saved-searches')->assertOk()->assertJsonPath('0.new', 1);
        $this->postJson("/api/saved-searches/{$id}/seen")->assertOk();
        $this->getJson('/api/saved-searches')->assertJsonPath('0.new', 0);

        Sanctum::actingAs(User::factory()->create());
        $this->deleteJson("/api/saved-searches/{$id}")->assertForbidden();
        Sanctum::actingAs($user);
        $this->deleteJson("/api/saved-searches/{$id}")->assertOk();
    }

    private function png(): string
    {
        return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    }

    public function test_piu_foto_modifica_e_statistiche(): void
    {
        \Illuminate\Support\Facades\Storage::fake('public');
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $res = $this->postJson('/api/listings', ['name' => 'Bici', 'category' => 'Sport', 'price' => 100, 'photos' => [$this->png(), $this->png()]])
            ->assertCreated()->assertJsonCount(2, 'photos');
        $id = $res->json('id');
        $first = $res->json('photos.0.id');

        $this->postJson('/api/listings', ['name' => 'Bici', 'category' => 'Sport', 'price' => 100, 'photos' => array_fill(0, 6, $this->png())])->assertStatus(422);

        $this->putJson("/api/listings/{$id}", ['name' => 'Bici da corsa', 'price' => 150, 'remove_photos' => [$first], 'photos' => [$this->png()]])
            ->assertOk()->assertJsonPath('name', 'Bici da corsa')->assertJsonCount(2, 'photos')->assertJsonPath('stats.favorites', 0);

        // altro utente: negato
        Sanctum::actingAs(User::factory()->create());
        $this->putJson("/api/listings/{$id}", ['name' => 'Rubata'])->assertForbidden();

        // più di 5 foto in totale: rifiutato
        Sanctum::actingAs($user);
        $this->putJson("/api/listings/{$id}", ['photos' => array_fill(0, 5, $this->png())])->assertStatus(422);
    }
}
