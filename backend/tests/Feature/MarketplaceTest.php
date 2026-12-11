<?php

namespace Tests\Feature;

use App\Models\Listing;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MarketplaceTest extends TestCase
{
    use RefreshDatabase;

    private function listing(?User $owner = null): Listing
    {
        return Listing::create([
            'user_id' => ($owner ?? User::factory()->create())->id,
            'name' => 'Bicicletta', 'category' => 'Sport', 'price' => 120,
        ]);
    }

    public function test_registrazione_e_accesso(): void
    {
        $r = $this->postJson('/api/register', ['name' => 'Anna', 'email' => 'anna@example.com', 'password' => 'segretissima', 'password_confirmation' => 'segretissima']);
        $r->assertCreated()->assertJsonStructure(['user' => ['id', 'name', 'email'], 'token']);

        $this->postJson('/api/login', ['email' => 'anna@example.com', 'password' => 'sbagliata'])->assertStatus(422);
        $login = $this->postJson('/api/login', ['email' => 'anna@example.com', 'password' => 'segretissima'])->assertOk();

        $this->withToken($login->json('token'))->getJson('/api/me')->assertOk()->assertJsonPath('user.email', 'anna@example.com');
    }

    public function test_senza_token_le_rotte_private_sono_negate(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
        $this->getJson('/api/favorites')->assertUnauthorized();
        $this->getJson('/api/conversations')->assertUnauthorized();
    }

    public function test_registrazione_rifiuta_email_duplicata_e_password_corta(): void
    {
        User::factory()->create(['email' => 'a@example.com']);
        $this->postJson('/api/register', ['name' => 'A', 'email' => 'a@example.com', 'password' => 'corta', 'password_confirmation' => 'corta'])
            ->assertStatus(422)->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_elenco_pubblico_con_preferiti_e_proprieta(): void
    {
        $me = User::factory()->create();
        $mine = $this->listing($me);
        $other = $this->listing();
        $me->favorites()->attach($other->id);

        $anon = $this->getJson('/api/listings')->assertOk();
        $this->assertFalse($anon->json('0.own'));

        $auth = $this->actingAs($me, 'sanctum')->getJson('/api/listings')->assertOk();
        $byId = collect($auth->json())->keyBy('id');
        $this->assertTrue($byId[$mine->id]['own']);
        $this->assertTrue($byId[$other->id]['favorited']);
        $this->assertFalse($byId[$mine->id]['favorited']);
    }

    public function test_pubblicare_ed_eliminare_un_annuncio(): void
    {
        $me = User::factory()->create();
        $this->postJson('/api/listings', ['name' => 'X', 'category' => 'Sport', 'price' => 5])->assertUnauthorized();

        $this->actingAs($me, 'sanctum')->postJson('/api/listings', ['name' => 'Ab', 'category' => 'Sport', 'price' => 0])
            ->assertStatus(422)->assertJsonValidationErrors(['name', 'price']);

        $created = $this->actingAs($me, 'sanctum')->postJson('/api/listings', ['name' => 'Monopattino', 'category' => 'Sport', 'price' => 49.9])
            ->assertCreated()->assertJsonPath('own', true);

        $stranger = User::factory()->create();
        $this->actingAs($stranger, 'sanctum')->deleteJson('/api/listings/'.$created->json('id'))->assertForbidden();
        $this->actingAs($me, 'sanctum')->deleteJson('/api/listings/'.$created->json('id'))->assertOk();
        $this->assertDatabaseMissing('listings', ['id' => $created->json('id')]);
    }

    public function test_preferiti_sincronizzati(): void
    {
        $me = User::factory()->create();
        $a = $this->listing();
        $b = $this->listing();

        $this->actingAs($me, 'sanctum');
        $this->putJson("/api/favorites/{$a->id}")->assertOk();
        $this->putJson("/api/favorites/{$a->id}")->assertOk(); // idempotente
        $this->getJson('/api/favorites')->assertExactJson([$a->id]);

        // unione con i preferiti locali (id inesistenti ignorati)
        $this->postJson('/api/favorites/sync', ['ids' => [$b->id, 9999]])->assertOk()->assertJsonCount(2);

        $this->deleteJson("/api/favorites/{$a->id}")->assertOk();
        $this->getJson('/api/favorites')->assertExactJson([$b->id]);
    }


    public function test_flusso_completo_di_conversazione(): void
    {
        $seller = User::factory()->create();
        $buyer = User::factory()->create();
        $intruder = User::factory()->create();
        $listing = $this->listing($seller);

        $start = $this->actingAs($buyer, 'sanctum')->postJson("/api/listings/{$listing->id}/conversation", ['body' => 'È ancora disponibile?'])->assertCreated();
        $id = $start->json('id');

        // una seconda richiesta riusa la stessa conversazione
        $again = $this->postJson("/api/listings/{$listing->id}/conversation", ['body' => 'Rispondi?'])->assertCreated();
        $this->assertSame($id, $again->json('id'));
        $this->assertDatabaseCount('conversations', 1);

        $this->actingAs($intruder, 'sanctum')->getJson("/api/conversations/{$id}")->assertForbidden();
        $this->postJson("/api/conversations/{$id}/messages", ['body' => 'spia'])->assertForbidden();

        $this->actingAs($seller, 'sanctum')->getJson('/api/conversations/unread')->assertJsonPath('unread', 2);
        $this->getJson('/api/conversations')->assertOk()->assertJsonPath('0.unread', 2)->assertJsonPath('0.role', 'seller');

        $show = $this->getJson("/api/conversations/{$id}")->assertOk();
        $this->assertCount(2, $show->json('messages'));
        $this->getJson('/api/conversations/unread')->assertJsonPath('unread', 0);

        $this->postJson("/api/conversations/{$id}/messages", ['body' => 'Sì, è libero.'])->assertCreated();
        $this->postJson("/api/conversations/{$id}/messages", ['body' => '   '])->assertStatus(422);

        // il compratore vede solo i nuovi messaggi con ?after=
        $lastSeen = $show->json('messages.1.id');
        $new = $this->actingAs($buyer, 'sanctum')->getJson("/api/conversations/{$id}?after={$lastSeen}")->assertOk();
        $this->assertCount(1, $new->json('messages'));
        $this->assertFalse($new->json('messages.0.mine'));
    }
}
