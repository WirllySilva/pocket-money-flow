import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

export default function PwaUpdate() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const serviceWorker = navigator.serviceWorker;
    let previousController = serviceWorker.controller;
    let registration: ServiceWorkerRegistration | undefined;
    let checking = false;
    let active = true;

    function controllerChanged() {
      const controller = serviceWorker.controller;
      // The first installation is not an update. During an actual update,
      // notify instead of reloading an open transaction form unexpectedly.
      if (previousController && controller && previousController !== controller) {
        setAvailable(true);
      }
      previousController = controller;
    }

    async function checkForUpdate() {
      if (!registration || checking || !navigator.onLine) return;
      checking = true;
      try { await registration.update(); } catch { /* Offline launches remain available. */ }
      finally { checking = false; }
    }

    function onVisible() {
      if (document.visibilityState === 'visible') void checkForUpdate();
    }

    serviceWorker.addEventListener('controllerchange', controllerChanged);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);
    void serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(result => {
      if (!active) return;
      registration = result;
      void checkForUpdate();
    }).catch(error => console.error('Service worker registration failed', error));

    return () => {
      active = false;
      serviceWorker.removeEventListener('controllerchange', controllerChanged);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
    };
  }, []);

  if (!available) return null;
  return <aside className="pwa-update" role="status">
    <RefreshCw size={20} />
    <div><strong>Nova versão disponível</strong><p>Atualize quando terminar de editar.</p></div>
    <button className="primary-button compact" onClick={() => window.location.reload()}>Atualizar</button>
    <button className="icon-button" aria-label="Dispensar aviso de atualização" onClick={() => setAvailable(false)}><X size={18} /></button>
  </aside>;
}
