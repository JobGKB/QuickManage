<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="icon" type="image/x-icon" href="{{ asset('storage/fav-cm.png') }}">

    <title>Exporteer QuickSqan - {{ config('app.name', 'QuickManage') }}</title>

    <link rel="stylesheet" href="{{ asset('css/quicksqan.css') }}">
</head>
<body>
    {{-- Not sandboxed: a non-public Experience signs in to ArcGIS Online via a popup. --}}
    <iframe
        class="experience-frame"
        src="{{ $experienceUrl }}"
        title="Exporteer QuickSqan"
        allow="geolocation; fullscreen; clipboard-read; clipboard-write"
        allowfullscreen
    ></iframe>
</body>
</html>