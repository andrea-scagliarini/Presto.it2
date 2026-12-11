<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    protected $fillable = ['listing_id', 'user_id', 'reason', 'details'];
}
