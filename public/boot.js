// Dimuat sebagai skrip klasik di <head> (dipindah dari <script> inline di index.html, H3).
// Harus berjalan sinkron sebelum count.js GoatCounter dimuat, jadi bukan modul.
(function () {
  // Ignore sanitized cross-origin noise (extensions / external frames) that carries no filename, line, or Error object;
  // real same-origin app errors always include filename/lineno/error and remain fully visible.
  window.addEventListener(
    'error',
    function (event) {
      if (
        event &&
        event.message === 'Script error.' &&
        !event.filename &&
        event.lineno === 0 &&
        !event.error
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
  try {
    if (window.self !== window.top) {
      window.goatcounter = Object.assign(window.goatcounter || {}, {
        no_onload: true,
        no_events: true,
      });
    } else {
      void window.localStorage;
    }
  } catch (_err) {
    window.goatcounter = Object.assign(window.goatcounter || {}, {
      no_onload: true,
      no_events: true,
    });
  }
})();
