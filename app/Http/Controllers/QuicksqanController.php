<?php

namespace App\Http\Controllers;

class QuicksqanController extends Controller
{
    public function index()
    {
        $experienceId = config('services.arcgis.quicksqan_experience_id');

        return view('custom_apps.quicksqan_exp.index', [
            'experienceUrl' => 'https://experience.arcgis.com/experience/' . rawurlencode($experienceId) . '/',
        ]);
    }
}
