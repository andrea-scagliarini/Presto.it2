<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Listing;
use App\Models\Message;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConversationController extends Controller
{
    /** elenco delle conversazioni dell'utente, dalla più recente */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $items = Conversation::with(['listing:id,name,category,photo', 'buyer:id,name', 'seller:id,name'])
            ->where(fn ($q) => $q->where('buyer_id', $user->id)->orWhere('seller_id', $user->id))
            ->withCount(['messages as unread' => fn ($q) => $q->where('sender_id', '!=', $user->id)->whereNull('read_at')])
            ->orderByDesc('last_message_at')
            ->get()
            ->map(function (Conversation $c) use ($user) {
                $last = $c->messages()->latest('id')->first();

                return $this->summary($c, $user) + [
                    'unread' => (int) $c->unread,
                    'last' => $last ? ['body' => $last->body, 'mine' => $last->sender_id === $user->id, 'at' => $last->created_at->toIso8601String()] : null,
                ];
            });

        return response()->json($items);
    }

    /** l'acquirente scrive al venditore di un annuncio (crea la conversazione se non esiste) */
    public function start(Request $request, Listing $listing): JsonResponse
    {
        $user = $request->user();
        abort_if($listing->user_id === $user->id, 422, 'Non puoi scrivere a te stesso: questo è un tuo annuncio.');

        $data = $request->validate(['body' => ['required', 'string', 'max:2000']]);

        $conversation = Conversation::firstOrCreate(
            ['listing_id' => $listing->id, 'buyer_id' => $user->id],
            ['seller_id' => $listing->user_id]
        );
        $this->addMessage($conversation, $user, $data['body']);

        return response()->json(['id' => $conversation->id], 201);
    }

    /** messaggi di una conversazione; ?after=ID restituisce solo i nuovi (per l'aggiornamento periodico) */
    public function show(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();
        abort_unless($conversation->includes($user), 403);

        $conversation->messages()->where('sender_id', '!=', $user->id)->whereNull('read_at')->update(['read_at' => now()]);

        $messages = $conversation->messages()
            ->when($request->integer('after'), fn ($q, $after) => $q->where('id', '>', $after))
            ->orderBy('id')->get()
            ->map(fn (Message $m) => [
                'id' => $m->id,
                'body' => $m->body,
                'mine' => $m->sender_id === $user->id,
                'at' => $m->created_at->toIso8601String(),
                'read' => $m->read_at !== null,
            ]);

        $conversation->load(['listing:id,name,category,photo', 'buyer:id,name', 'seller:id,name']);

        return response()->json(['conversation' => $this->summary($conversation, $user), 'messages' => $messages]);
    }

    public function send(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();
        abort_unless($conversation->includes($user), 403);

        $data = $request->validate(['body' => ['required', 'string', 'max:2000']]);
        $message = $this->addMessage($conversation, $user, $data['body']);

        return response()->json(['id' => $message->id, 'body' => $message->body, 'mine' => true, 'at' => $message->created_at->toIso8601String(), 'read' => false], 201);
    }

    public function unread(Request $request): JsonResponse
    {
        $user = $request->user();
        $count = Message::whereNull('read_at')->where('sender_id', '!=', $user->id)
            ->whereHas('conversation', fn ($q) => $q->where('buyer_id', $user->id)->orWhere('seller_id', $user->id))
            ->count();

        return response()->json(['unread' => $count]);
    }

    private function addMessage(Conversation $conversation, User $sender, string $body): Message
    {
        $message = $conversation->messages()->create(['sender_id' => $sender->id, 'body' => trim($body)]);
        $conversation->update(['last_message_at' => now()]);

        return $message;
    }

    private function summary(Conversation $c, User $user): array
    {
        $other = $user->id === $c->buyer_id ? $c->seller : $c->buyer;

        return [
            'id' => $c->id,
            'listing' => ['id' => $c->listing->id, 'name' => $c->listing->name, 'category' => $c->listing->category],
            'other' => ['id' => $other->id, 'name' => $other->name],
            'role' => $user->id === $c->buyer_id ? 'buyer' : 'seller',
        ];
    }
}
