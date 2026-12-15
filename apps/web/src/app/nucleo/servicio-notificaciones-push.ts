import { Injectable, computed, inject, signal } from '@angular/core';
import { esquemaSuscripcionPushEntrada } from '@ayde/contratos';
import { REPOSITORIO_NOTIFICACIONES } from '../dominio/tokens-inyeccion';
import { obtenerConfiguracionEntorno } from './entorno';
import { ServicioAutenticacion } from './servicio-autenticacion';

export type EstadoPermisoPush =
  | 'disponible'
  | 'activado'
  | 'denegado'
  | 'requiere-instalacion-ios'
  | 'sin-clave-vapid'
  | 'no-soportado';

export function convertirBase64UrlAUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const relleno = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + relleno).replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(base64);
  const buffer = new ArrayBuffer(binario.length);
  const salida = new Uint8Array(buffer);
  for (let i = 0; i < binario.length; i++) {
    salida[i] = binario.charCodeAt(i);
  }
  return salida;
}

export function esDispositivoIosSinInstalar(agenteUsuario: string, esModoStandalone: boolean): boolean {
  const esIos = /iPad|iPhone|iPod/i.test(agenteUsuario);
  return esIos && !esModoStandalone;
}

@Injectable({ providedIn: 'root' })
export class ServicioNotificacionesPush {
  private readonly repositorio = inject(REPOSITORIO_NOTIFICACIONES);
  private readonly autenticacion = inject(ServicioAutenticacion);

  private readonly estadoActual = signal<EstadoPermisoPush>('disponible');
  private readonly estadoProcesando = signal(false);
  private readonly estadoAviso = signal<string | null>(null);

  readonly estado = this.estadoActual.asReadonly();
  readonly procesando = this.estadoProcesando.asReadonly();
  readonly aviso = this.estadoAviso.asReadonly();
  readonly estaActivado = computed(() => this.estadoActual() === 'activado');

  async verificarEstado(): Promise<EstadoPermisoPush> {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      this.estadoActual.set('no-soportado');
      return 'no-soportado';
    }

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (esDispositivoIosSinInstalar(navigator.userAgent, standalone)) {
      this.estadoActual.set('requiere-instalacion-ios');
      return 'requiere-instalacion-ios';
    }

    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      this.estadoActual.set('no-soportado');
      return 'no-soportado';
    }

    if (Notification.permission === 'denied') {
      this.estadoActual.set('denegado');
      return 'denegado';
    }

    const { vapidClavePublica } = obtenerConfiguracionEntorno();
    if (!vapidClavePublica.trim()) {
      this.estadoActual.set('sin-clave-vapid');
      return 'sin-clave-vapid';
    }

    const usuario = this.autenticacion.usuarioActual();
    if (Notification.permission === 'granted' && usuario) {
      const registro = await navigator.serviceWorker.getRegistration();
      const suscripcion = await registro?.pushManager.getSubscription();
      if (suscripcion) {
        this.estadoActual.set('activado');
        return 'activado';
      }
      const activaEnServidor = await this.repositorio.tieneSuscripcionActiva(usuario.id);
      if (activaEnServidor) {
        this.estadoActual.set('activado');
        return 'activado';
      }
    }

    this.estadoActual.set('disponible');
    return 'disponible';
  }

  async activarEnEsteDispositivo(): Promise<boolean> {
    const estadoPrevio = await this.verificarEstado();
    if (
      estadoPrevio === 'no-soportado' ||
      estadoPrevio === 'requiere-instalacion-ios' ||
      estadoPrevio === 'denegado' ||
      estadoPrevio === 'sin-clave-vapid'
    ) {
      return false;
    }

    const usuario = this.autenticacion.usuarioActual();
    if (!usuario) {
      this.estadoAviso.set('Inicia sesión antes de activar las notificaciones.');
      return false;
    }

    this.estadoProcesando.set(true);
    this.estadoAviso.set(null);

    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') {
        this.estadoActual.set(permiso === 'denied' ? 'denegado' : 'disponible');
        this.estadoAviso.set('No se otorgó permiso para mostrar notificaciones.');
        return false;
      }

      const registro = await navigator.serviceWorker.ready;
      const { vapidClavePublica } = obtenerConfiguracionEntorno();
      const existente = await registro.pushManager.getSubscription();
      const suscripcion =
        existente ??
        (await registro.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertirBase64UrlAUint8Array(vapidClavePublica),
        }));

      const json = suscripcion.toJSON();
      const validado = esquemaSuscripcionPushEntrada.safeParse({
        endpoint: json.endpoint,
        p256dh: json.keys?.['p256dh'],
        auth: json.keys?.['auth'],
        agenteUsuario: navigator.userAgent.slice(0, 300),
      });

      if (!validado.success) {
        this.estadoAviso.set('El navegador devolvió una suscripción incompleta.');
        return false;
      }

      await this.repositorio.guardarSuscripcion(usuario.id, validado.data);
      this.estadoActual.set('activado');
      this.estadoAviso.set('Notificaciones activadas en este dispositivo.');
      return true;
    } catch {
      this.estadoAviso.set('No fue posible activar las notificaciones ahora. Intenta de nuevo.');
      return false;
    } finally {
      this.estadoProcesando.set(false);
    }
  }

  async desactivarEnEsteDispositivo(): Promise<void> {
    const usuario = this.autenticacion.usuarioActual();
    if (!usuario || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    this.estadoProcesando.set(true);
    this.estadoAviso.set(null);

    try {
      const registro = await navigator.serviceWorker.getRegistration();
      const suscripcion = await registro?.pushManager.getSubscription();
      if (suscripcion) {
        await this.repositorio.eliminarSuscripcionPorEndpoint(usuario.id, suscripcion.endpoint);
        await suscripcion.unsubscribe();
      }
      this.estadoActual.set('disponible');
      this.estadoAviso.set('Notificaciones desactivadas en este dispositivo.');
    } catch {
      this.estadoAviso.set('No fue posible desactivar las notificaciones.');
    } finally {
      this.estadoProcesando.set(false);
    }
  }
}
