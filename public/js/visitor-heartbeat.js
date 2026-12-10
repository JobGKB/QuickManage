(function () {
  if (window.__visitorHeartbeatLoaded) {
    return;
  }
  window.__visitorHeartbeatLoaded = true;

  var INACTIVITY_MS =  25000;
  var HEARTBEAT_MS = 5000;
  var lastActivityAt = Date.now();
  var lastHeartbeatAt = 0;

  function currentPagePath() {
    var path = window.location.pathname || '';
    return path.replace(/^\/+/, '');
  }

  function sendHeartbeat(force) {
    var now = Date.now();

    if (document.visibilityState === 'hidden') {
      return;
    }

    if (!force && now - lastActivityAt >= INACTIVITY_MS) {
      return;
    }

    if (!force && now - lastHeartbeatAt < HEARTBEAT_MS) {
      return;
    }

    lastHeartbeatAt = now;

    var url = '/visit-heartbeat?page_url=' + encodeURIComponent(currentPagePath());

    fetch(url, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      keepalive: true,
      headers: { 'Accept': 'application/json' }
    }).catch(function () {
      // Ignore transient network failures.
    });
  }

  function onActivity() {
    lastActivityAt = Date.now();
    sendHeartbeat(false);
  }

  var ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'pointerdown'];

  function listenForActivity(target) {
    ACTIVITY_EVENTS.forEach(function (eventName) {
      target.addEventListener(eventName, onActivity, { passive: true });
    });
  }

  listenForActivity(window);

  // Events inside an iframe don't reach this window, so also listen in same-origin iframes
  // (e.g. pages that are a full-screen embedded app). Re-attached on every load of the frame.
  function watchFrame(frame) {
    function attach() {
      try {
        listenForActivity(frame.contentWindow);
      } catch (e) {
        // Cross-origin frame: its events can't be observed.
      }
    }

    frame.addEventListener('load', attach);
    attach();
  }

  Array.prototype.forEach.call(document.getElementsByTagName('iframe'), watchFrame);

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      onActivity();
    }
  });

  sendHeartbeat(true);
  setInterval(function () {
    sendHeartbeat(false);
  }, HEARTBEAT_MS);
})();
