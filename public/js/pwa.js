// Service worker registration, offline banner and install help (pwa-essentials skill).

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

const banner = document.getElementById("offline-banner");
const sync = () => { if (banner) banner.hidden = navigator.onLine; };
addEventListener("online", sync);
addEventListener("offline", sync);
sync();

// Install help: Android/Chrome gets a button; iPhone gets "Share → Add to Home Screen".
const card = document.getElementById("install-card");
if (card) {
  const text = document.getElementById("install-text");
  const btn = document.getElementById("install-btn");
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!standalone && ios) {
    text.textContent = "On iPhone: tap the Share button, then \"Add to Home Screen\". It works offline after that.";
    card.hidden = false;
  }
  let deferred = null;
  addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    text.textContent = "Install Tidemark Recovery so it's one tap away, even with weak signal.";
    btn.hidden = false;
    card.hidden = false;
  });
  btn.addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice.catch(() => null);
    deferred = null;
    card.hidden = true;
  });
  addEventListener("appinstalled", () => { card.hidden = true; });
}
