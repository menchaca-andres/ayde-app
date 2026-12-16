import {
  convertirBase64UrlAUint8Array,
  esDispositivoIosSinInstalar,
} from './servicio-notificaciones-push';

describe('Utilidades Web Push', () => {
  it('convierte una clave pública VAPID base64url a Uint8Array', () => {
    const bytes = convertirBase64UrlAUint8Array('SG9sYQ');
    expect(Array.from(bytes)).toEqual([72, 111, 108, 97]);
  });

  it('detecta iOS Safari sin instalar y permite iOS en modo standalone', () => {
    const uaIphone =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
    const uaAndroid =
      'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/125.0.0.0 Mobile';

    expect(esDispositivoIosSinInstalar(uaIphone, false)).toBe(true);
    expect(esDispositivoIosSinInstalar(uaIphone, true)).toBe(false);
    expect(esDispositivoIosSinInstalar(uaAndroid, false)).toBe(false);
  });
});
