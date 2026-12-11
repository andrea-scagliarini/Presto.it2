<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class SavedSearch extends Model
{
    protected $fillable = ['user_id', 'name', 'filters', 'last_seen_id'];

    protected function casts(): array
    {
        return ['filters' => 'array'];
    }

    /** annunci che rispettano i filtri salvati e sono arrivati dopo l'ultima visita */
    public function newCount(): int
    {
        return Listing::filter($this->filters ?? [])->where('id', '>', $this->last_seen_id)->count();
    }
}
