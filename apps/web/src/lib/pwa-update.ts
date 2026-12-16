import { registerSW } from "virtual:pwa-register";

let started = false;

/**
 * Registra o SW em modo autoUpdate: quando um build novo é detectado, o
 * service worker novo assume (skipWaiting + clientsClaim no Workbox) e a
 * página recarrega uma vez para servir HTML/CSS/JS da mesma versão.
 * Sem isso, visitantes recorrentes ficavam presos em assets antigos do
 * precache até aceitarem manualmente um prompt de atualização.
 */
export function startPwaUpdateWatcher() {
  if (started || !import.meta.env.PROD || typeof window === "undefined") return;
  started = true;
  if (!("serviceWorker" in navigator)) return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Primeira instalação (sem controlador anterior) não recarrega:
    // a página já está na versão atual.
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });

  registerSW({
    immediate: true,
    onRegistered(registration) {
      if (!registration) return;
      const check = () => {
        void registration.update().catch(() => undefined);
      };
      check();
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
      window.addEventListener("focus", check);
      window.setInterval(check, 60 * 60_000);
    }
  });
}
