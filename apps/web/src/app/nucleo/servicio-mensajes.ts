import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { CrearMensajeEntrada } from '@ayde/contratos';
import type { Mensaje } from '../dominio/entidades/mensaje';
import { REPOSITORIO_MENSAJES } from '../dominio/tokens-inyeccion';
import { guardarInstantaneaIdb, leerInstantaneaIdb } from './almacen-indexeddb';
import { ServicioAutenticacion } from './servicio-autenticacion';

const CLAVE_IDB_MENSAJES = 'ayde:cache:mensajes:v1';
const VIGENCIA_CACHE_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class ServicioMensajes {
  private readonly repositorio = inject(REPOSITORIO_MENSAJES);
  private readonly autenticacion = inject(ServicioAutenticacion);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoMensajes = signal<readonly Mensaje[]>([]);
  private readonly estadoCargando = signal(false);
  private readonly estadoError = signal<string | null>(null);

  readonly mensajes = this.estadoMensajes.asReadonly();
  readonly cargando = this.estadoCargando.asReadonly();
  readonly error = this.estadoError.asReadonly();

  readonly recibidos = computed(() => {
    const uid = this.autenticacion.usuarioActual()?.id;
    if (!uid) {
      return [];
    }
    return this.estadoMensajes().filter((m) => m.destinatarioId === uid);
  });

  readonly enviados = computed(() => {
    const uid = this.autenticacion.usuarioActual()?.id;
    if (!uid) {
      return [];
    }
    return this.estadoMensajes().filter((m) => m.remitenteId === uid);
  });

  readonly noLeidos = computed(() =>
    this.recibidos().filter((m) => m.leidoEn === null && m.estado !== 'leido'),
  );

  readonly cantidadNoLeidos = computed(() => this.noLeidos().length);

  private cancelarRealtime: (() => void) | null = null;
  private relacionSuscrita: string | null = null;
  private escuchandoVisibilidad = false;
  private cargaEnCurso: Promise<void> | null = null;
  private ultimaCargaMs = 0;
  private destruido = false;

  private readonly alCambiarVisibilidad = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void this.cargar(undefined, true);
    }
  };

  constructor() {
    void this.hidratarDesdeIndexedDb();
    this.registrarRefrescoPorVisibilidad();
    this.referenciaDestruccion.onDestroy(() => {
      this.destruido = true;
      this.desconectarRealtime();
      if (this.escuchandoVisibilidad && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
      }
    });
  }

  async cargar(relacionIdOpcional?: string, forzar = false): Promise<void> {
    if (!forzar && this.cargaEnCurso) {
      return this.cargaEnCurso;
    }
    if (!forzar && this.ultimaCargaMs > 0 && Date.now() - this.ultimaCargaMs < VIGENCIA_CACHE_MS) {
      return;
    }

    const tarea = (async () => {
      if (this.estadoMensajes().length === 0) {
        this.estadoCargando.set(true);
      }
      this.estadoError.set(null);

      try {
        const lista = await this.repositorio.listarMensajes();
        this.estadoMensajes.set(lista);
        this.ultimaCargaMs = Date.now();
        await guardarInstantaneaIdb(CLAVE_IDB_MENSAJES, lista);

        const relacionId = relacionIdOpcional ?? lista[0]?.relacionId ?? null;
        if (relacionId && relacionId !== this.relacionSuscrita) {
          this.conectarRealtime(relacionId);
        }
      } catch {
        this.estadoError.set('No pudimos actualizar los mensajitos en este momento.');
      } finally {
        this.estadoCargando.set(false);
        this.cargaEnCurso = null;
      }
    })();

    this.cargaEnCurso = tarea;
    return tarea;
  }

  async enviarMensaje(entrada: CrearMensajeEntrada): Promise<Mensaje | null> {
    const remitenteId = this.autenticacion.usuarioActual()?.id ?? 'temporal-remitente';
    const previos = this.estadoMensajes();
    const ahoraIso = new Date().toISOString();

    const optimista: Mensaje = {
      id: `temporal-${crypto.randomUUID()}`,
      relacionId: previos[0]?.relacionId ?? 'pendiente',
      remitenteId,
      destinatarioId: 'pendiente',
      tipo: entrada.tipo,
      titulo: entrada.titulo ?? null,
      cuerpo: entrada.cuerpo,
      ocultarVistaPrevia: entrada.ocultarVistaPrevia,
      programadoEn: entrada.programadoEn ?? ahoraIso,
      recurrencia: entrada.recurrencia ?? null,
      estado: entrada.tipo === 'buzon' && !entrada.programadoEn ? 'borrador' : 'programado',
      intentos: 0,
      enviadoEn: null,
      leidoEn: null,
      creadoEn: ahoraIso,
    };

    this.estadoMensajes.set([optimista, ...previos]);
    this.estadoError.set(null);

    try {
      const guardado = await this.repositorio.programarMensaje(entrada);
      const actualizados = this.estadoMensajes().map((item) =>
        item.id === optimista.id ? guardado : item,
      );
      this.estadoMensajes.set(actualizados);
      await guardarInstantaneaIdb(CLAVE_IDB_MENSAJES, actualizados);
      if (guardado.relacionId && guardado.relacionId !== this.relacionSuscrita) {
        this.conectarRealtime(guardado.relacionId);
      }
      return guardado;
    } catch {
      this.estadoMensajes.set(previos);
      this.estadoError.set('No fue posible enviar este mensajito. Intenta de nuevo.');
      return null;
    }
  }

  async marcarComoLeido(mensajeId: string): Promise<boolean> {
    const previos = this.estadoMensajes();
    const objetivo = previos.find((m) => m.id === mensajeId);
    if (!objetivo || objetivo.leidoEn !== null || objetivo.estado === 'leido') {
      return true;
    }

    const ahoraIso = new Date().toISOString();
    this.estadoMensajes.set(
      previos.map((item) =>
        item.id === mensajeId ? { ...item, estado: 'leido', leidoEn: ahoraIso } : item,
      ),
    );
    this.estadoError.set(null);

    try {
      const confirmado = await this.repositorio.marcarLeido(mensajeId);
      const actualizados = this.estadoMensajes().map((item) =>
        item.id === mensajeId ? confirmado : item,
      );
      this.estadoMensajes.set(actualizados);
      await guardarInstantaneaIdb(CLAVE_IDB_MENSAJES, actualizados);
      return true;
    } catch {
      this.estadoMensajes.set(previos);
      this.estadoError.set('No pudimos confirmar la lectura en este momento.');
      return false;
    }
  }

  async eliminarMensaje(mensajeId: string): Promise<boolean> {
    const previos = this.estadoMensajes();
    const filtrados = previos.filter((m) => m.id !== mensajeId);
    this.estadoMensajes.set(filtrados);
    this.estadoError.set(null);

    try {
      await this.repositorio.eliminarMensaje(mensajeId);
      await guardarInstantaneaIdb(CLAVE_IDB_MENSAJES, filtrados);
      return true;
    } catch {
      this.estadoMensajes.set(previos);
      this.estadoError.set('No fue posible eliminar este mensajito.');
      return false;
    }
  }

  private conectarRealtime(relacionId: string): void {
    this.desconectarRealtime();
    this.relacionSuscrita = relacionId;
    this.cancelarRealtime = this.repositorio.suscribirCambios(relacionId, () => {
      void this.cargar(relacionId, true);
    });
  }

  private desconectarRealtime(): void {
    if (this.cancelarRealtime) {
      this.cancelarRealtime();
      this.cancelarRealtime = null;
    }
    this.relacionSuscrita = null;
  }

  private registrarRefrescoPorVisibilidad(): void {
    if (typeof document === 'undefined' || this.escuchandoVisibilidad) {
      return;
    }
    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
    this.escuchandoVisibilidad = true;
  }

  private async hidratarDesdeIndexedDb(): Promise<void> {
    const guardados = await leerInstantaneaIdb<readonly Mensaje[]>(CLAVE_IDB_MENSAJES);
    if (this.destruido || this.ultimaCargaMs > 0) {
      return;
    }
    if (Array.isArray(guardados) && this.estadoMensajes().length === 0) {
      this.estadoMensajes.set(guardados);
    }
  }
}
