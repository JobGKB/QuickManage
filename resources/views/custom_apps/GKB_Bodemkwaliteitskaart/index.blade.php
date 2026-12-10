<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GKB - Bodemkwaliteitskaart</title>
  <style>
    html, body {
      margin: 0;
      height: 100%;
      overflow: hidden;
    }

    iframe {
      display: block;
      width: 100%;
      height: 100%;
      border: 0;
    }
  </style>
</head>
<body>
  <!-- Experience Builder export in public/js/GKB_Bodemkwaliteitskaart. Loaded in an iframe because ExB derives
       its asset base path from the page URL, which only works when the URL ends in index.html or "/". -->
  <iframe
    src="{{ asset('js/GKB_Bodemkwaliteitskaart/index.html') }}"
    title="GKB - Bodemkwaliteitskaart"
    allow="geolocation; fullscreen; clipboard-write"></iframe>
</body>
</html>