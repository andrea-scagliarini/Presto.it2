<?php

namespace Database\Seeders;

use App\Models\Listing;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /** importa i 48 annunci di annunci.json, assegnandoli a quattro venditori di prova */
    public function run(): void
    {
        $sellers = collect([
            ['Giulia Bianchi', 'giulia@presto.test'],
            ['Marco Rossi', 'marco@presto.test'],
            ['Sara Conti', 'sara@presto.test'],
            ['Luca Ferri', 'luca@presto.test'],
        ])->map(fn ($s) => User::firstOrCreate(
            ['email' => $s[1]],
            ['name' => $s[0], 'password' => Hash::make('password')]
        ))->values();

        $file = base_path('../annunci.json');
        if (! is_file($file)) {
            return;
        }

        foreach (json_decode(file_get_contents($file), true) as $row) {
            $id = (int) $row['id'];
            $demo = DemoListingData::for($id, $row['name'], $row['category']);
            $listing = Listing::updateOrCreate(['id' => $id], [
                'user_id' => $sellers[$id % 4]->id,
                'name' => $row['name'],
                'category' => $row['category'],
                'price' => $row['price'],
                'city' => $demo['city'],
                'condition' => $demo['condition'],
                'description' => $demo['description'],
            ]);
            $listing->forceFill(['created_at' => $demo['created_at']])->save();
        }
    }
}
