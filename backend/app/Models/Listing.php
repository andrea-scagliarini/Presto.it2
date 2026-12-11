<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Listing extends Model
{
    protected $fillable = ['user_id', 'name', 'category', 'city', 'condition', 'price', 'description', 'photo'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2'];
    }

    /** filtri condivisi tra elenco e ricerche salvate: category, q, min, max, city, condition */
    public function scopeFilter(Builder $query, array $f): Builder
    {
        return $query
            ->when(! empty($f['category']), fn ($q) => $q->where('category', $f['category']))
            ->when(! empty($f['city']), fn ($q) => $q->where('city', $f['city']))
            ->when(! empty($f['condition']), fn ($q) => $q->where('condition', $f['condition']))
            ->when(isset($f['min']) && $f['min'] !== '', fn ($q) => $q->where('price', '>=', (float) $f['min']))
            ->when(isset($f['max']) && $f['max'] !== '', fn ($q) => $q->where('price', '<=', (float) $f['max']))
            ->when(! empty($f['q']), fn ($q) => $q->where(fn ($w) => $w
                ->where('name', 'like', '%'.$f['q'].'%')->orWhere('category', 'like', '%'.$f['q'].'%')));
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(ListingPhoto::class)->orderBy('position')->orderBy('id');
    }

    public function favoritedBy(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(User::class, 'favorites');
    }

    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }
}
