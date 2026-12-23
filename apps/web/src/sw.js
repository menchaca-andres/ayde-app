/**
 * Service Worker de AYDE.
 * Envuelve al Service Worker oficial de Angular para controlar:
 * - Notificaciones push con privacidad en pantalla de bloqueo (ocultarVistaPrevia).
 * - Enlaces profundos (deep links) al tocar una notificación.
 */
importScripts('./ngsw-worker.js');

self.addEventListener('push', (evento) => {
  if (!evento.data) {
    return;
  }

  let carga;
  try {
    carga = evento.data.json();
  } catch {
    carga = { titulo: 'AYDE', cuerpo: evento.data.text() };
  }

  // Si ya viene con el formato estándar de Angular SwPush, dejamos que ngsw-worker lo maneje.
  if (carga && carga.notification) {
    return;
  }

  const ocultarVistaPrevia = Boolean(carga.ocultarVistaPrevia);
  const titulo = ocultarVistaPrevia ? 'AYDE' : (carga.titulo || 'AYDE');
  const cuerpo = ocultarVistaPrevia
    ? 'Tienes un mensajito nuevo.'
    : (carga.cuerpo || 'Abre la aplicación para verlo.');

  const urlDestino = typeof carga.url === 'string' && carga.url.startsWith('/') ? carga.url : '/mensajes';
  const iconoValido =
    typeof carga.icono === 'string' &&
    (carga.icono.startsWith('/iconos/') ||
      carga.icono.startsWith('https://') ||
      carga.icono.startsWith('http://127.0.0.1') ||
      carga.icono.startsWith('http://localhost'))
      ? carga.icono
      : '/iconos/icono-192.png';

  const imagenValida =
    !ocultarVistaPrevia &&
    typeof carga.imagen === 'string' &&
    (carga.imagen.startsWith('https://') ||
      carga.imagen.startsWith('http://127.0.0.1') ||
      carga.imagen.startsWith('http://localhost'))
      ? carga.imagen
      : null;

  const opciones = {
    body: cuerpo,
    icon: iconoValido,
    badge: '/iconos/icono-192.png',
    tag: urlDestino,
    renotify: true,
    data: {
      url: urlDestino,
    },
  };

  if (imagenValida) {
    opciones.image = imagenValida;
  }

  evento.waitUntil(self.registration.showNotification(titulo, opciones));
});

self.addEventListener('notificationclick', (evento) => {
  const urlDestino = evento.notification?.data?.url;
  if (!urlDestino) {
    return;
  }

  evento.notification.close();

  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ventanas) => {
      for (const ventana of ventanas) {
        if ('focus' in ventana) {
          ventana.focus();
          if ('navigate' in ventana) {
            return ventana.navigate(urlDestino);
          }
          return ventana;
        }
      }
      return self.clients.openWindow(urlDestino);
    }),
  );
});
