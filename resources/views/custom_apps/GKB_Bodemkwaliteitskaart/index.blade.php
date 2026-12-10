<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GKB - Bodemkwaliteitskaart</title>
  <link rel="icon" type="image/x-icon" href="{{ asset('storage/fav-cm.png') }}">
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
  <!-- Experience Builder export in "public/js/GKB - Bodemkwaliteitskaart". Loaded in an iframe because ExB derives
       its asset base path from the page URL, which only works when the URL ends in index.html or "/". -->
  <iframe
    id="exb-frame"
    title="GKB - Bodemkwaliteitskaart"
    allow="geolocation; fullscreen; clipboard-write"></iframe>

  <script>
    (function () {
      // Signed in server-side with the AGOL app account. ExB asks this page for the credential
      // ("arcgis:auth:requestCredential") because the iframe URL has ?arcgis-auth-origin=..., so users don't see a login.
      var credential = @json($credential);
      var appUrl = @json(asset('js/' . rawurlencode('GKB - Bodemkwaliteitskaart') . '/index.html'));
      var tokenUrl = @json(url('/GKB-Bodemkwaliteitskaart/api/token'));
      var refreshMarginMs = 10 * 60 * 1000;
      var frame = document.getElementById('exb-frame');
      var refreshTimer = null;

      function sendCredential(target) {
        target.postMessage({ type: 'arcgis:auth:credential', credential: credential }, window.location.origin);
      }

      function scheduleRefresh() {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(refresh, Math.max(credential.expires - Date.now() - refreshMarginMs, 60 * 1000));
      }

      function refresh() {
        fetch(tokenUrl, { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
          .then(function (response) {
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return response.json();
          })
          .then(function (fresh) {
            credential = fresh;
            sendCredential(frame.contentWindow);
          })
          .catch(function (error) {
            console.warn('Vernieuwen van het ArcGIS-token is mislukt.', error);
          })
          .finally(scheduleRefresh);
      }

      if (!credential) {
        // Server-side sign-in failed: fall back to the normal ArcGIS sign-in of the experience.
        frame.src = appUrl;
        return;
      }

      window.addEventListener('message', function (event) {
        if (event.source === frame.contentWindow && event.origin === window.location.origin
            && event.data && event.data.type === 'arcgis:auth:requestCredential') {
          sendCredential(event.source);
        }
      });

      // Timers are throttled in background tabs, so also check when the tab becomes visible again.
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && credential.expires - Date.now() < refreshMarginMs) {
          refresh();
        }
      });

      scheduleRefresh();
      frame.src = appUrl + '?arcgis-auth-origin=' + encodeURIComponent(window.location.origin);
    })();
  </script>
  <script src="/js/visitor-heartbeat.js"></script>
</body>
</html>