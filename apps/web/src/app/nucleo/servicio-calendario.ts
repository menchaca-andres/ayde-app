import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  esquemaGuardarEventoCalendario,
  type EstadoRecordatorioEvento,
  type GuardarEventoCalendarioEntrada,
} from '@ayde/contratos';
import type {
  EventoCalendario,
  OcurrenciaCalendario,
} from '../dominio/entidades/evento-calendario';
import {
  calcularProximoRecordatorioUtc,
  expandirEventosEnRango,
  obtenerFechaIsoEnZona,
  obtenerZonaHorariaLocal,
  sumarDiasFechaPura,
} from '../dominio/servicios/calculadora-calendario';
import { REPOSITORIO_CALENDARIO } from '../dominio/tokens-inyeccion';
import { guardarInstantaneaIdb, leerInstantaneaIdb } from './almacen-indexeddb';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioContadorHitos } from './servicio-contador-hitos';

const CLAVE_IDB_CALENDARIO = 'ayde:cache:calendario:v1';
const VIGENCIA_CACHE_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class ServicioCalendario {
  private readonly repo = inject(REPOSITORIO_CALENDARIO);
  private readonly autenticacion = inject(ServicioAutenticacion);
  private readonly contador = inject(ServicioContadorHitos);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoEventos = signal<readonly EventoCalendario[]>([]);
  private readonly estadoCargando = signal(false);
  private readonly estadoGuardando = signal(false);
  private readonly estadoError = signal<string | null>(null);

  readonly eventos = this.estadoEventos.asReadonly();
  readonly cargando = this.estadoCargando.asReadonly();
  readonly guardando = this.estadoGuardando.asReadonly();
  readonly error = this.estadoError.asReadonly();

  readonly zonaLocal = obtenerZonaHorariaLocal();

  readonly proximasOcurrencias = computed<readonly OcurrenciaCalendario[]>(() => {
    const hoyIso = obtenerFechaIsoEnZona(new Date(), this.zonaLocal);
    const finIso = sumarDiasFechaPura(hoyIso, 90);
    return expandirEventosEnRango(this.estadoEventos(), hoyIso, finIso, this.zonaLocal);
  });

  private cancelarRealtime: (() => void) | null = null;
  private relacionSuscrita: string | null = null;
  private cargaEnCurso: Promise<void> | null = null;
  private ultimaCargaMs = 0;
  private destruido = false;

  constructor() {
    void this.hidratarDesdeIndexedDb();
    this.referenciaDestruccion.onDestroy(() => {
      this.destruido = true;
      this.desconectarRealtime();
    });
  }

  async cargar(forzar = false): Promise<void> {
    if (!forzar && this.cargaEnCurso) {
      return this.cargaEnCurso;
    }
    if (!forzar && this.ultimaCargaMs > 0 && Date.now() - this.ultimaCargaMs < VIGENCIA_CACHE_MS) {
      return;
    }

    const tarea = (async () => {
      if (this.estadoEventos().length === 0) {
        this.estadoCargando.set(true);
      }
      this.estadoError.set(null);

      try {
        const lista = await this.repo.listarEventos();
        this.estadoEventos.set(lista);
        this.ultimaCargaMs = Date.now();
        await this.persistirCache(lista);

        const relacionId = lista[0]?.relacionId ?? this.contador.resumen()?.relacionId ?? null;
        if (relacionId && relacionId !== this.relacionSuscrita) {
          this.conectarRealtime(relacionId);
        }
      } catch {
        this.estadoError.set('No pudimos cargar el calendario en este momento.');
      } finally {
        this.estadoCargando.set(false);
        this.cargaEnCurso = null;
      }
    })();

    this.cargaEnCurso = tarea;
    return tarea;
  }

  async crearEvento(entrada: GuardarEventoCalendarioEntrada): Promise<EventoCalendario | null> {
    const validacion = esquemaGuardarEventoCalendario.safeParse(entrada);
    if (!validacion.success) {
      this.estadoError.set(validacion.error.issues[0]?.message ?? 'Revisa los datos del evento.');
      return null;
    }

    const autorId = this.autenticacion.usuarioActual()?.id;
    const relacionId =
      this.contador.resumen()?.relacionId ?? this.estadoEventos()[0]?.relacionId ?? null;
    if (!autorId || !relacionId) {
      this.estadoError.set('Tu sesión o relación aún no está lista.');
      return null;
    }

    const d = validacion.data;
    const proximoRecordatorioEn = calcularProximoRecordatorioUtc({
      todoElDia: d.todoElDia,
      fecha: d.fecha ?? null,
      iniciaEn: d.iniciaEn ?? null,
      zonaHoraria: d.zonaHoraria,
      minutosRecordatorio: d.minutosRecordatorio ?? null,
      rrule: d.rrule ?? null,
    });
    const estadoRecordatorio: EstadoRecordatorioEvento = proximoRecordatorioEn
      ? 'pendiente'
      : 'ninguno';

    const ahoraIso = new Date().toISOString();
    const idTemporal = `tmp-evt-${Date.now()}`;
    const optimista: EventoCalendario = {
      id: idTemporal,
      relacionId,
      creadoPor: autorId,
      titulo: d.titulo,
      descripcion: d.descripcion,
      todoElDia: d.todoElDia,
      fecha: d.todoElDia ? (d.fecha ?? null) : null,
      iniciaEn: d.todoElDia ? null : (d.iniciaEn ?? null),
      terminaEn: d.todoElDia ? null : (d.terminaEn ?? null),
      zonaHoraria: d.zonaHoraria,
      rrule: d.rrule ?? null,
      minutosRecordatorio: d.minutosRecordatorio ?? null,
      proximoRecordatorioEn,
      estadoRecordatorio,
      categoria: d.categoria,
      creadoEn: ahoraIso,
      actualizadoEn: ahoraIso,
    };

    const respaldo = this.estadoEventos();
    this.estadoEventos.set([optimista, ...respaldo]);
    this.estadoGuardando.set(true);
    this.estadoError.set(null);

    try {
      const creado = await this.repo.crearEvento({
        relacionId,
        creadoPor: autorId,
        titulo: d.titulo,
        descripcion: d.descripcion,
        todoElDia: d.todoElDia,
        fecha: optimista.fecha,
        iniciaEn: optimista.iniciaEn,
        terminaEn: optimista.terminaEn,
        zonaHoraria: d.zonaHoraria,
        rrule: optimista.rrule,
        minutosRecordatorio: optimista.minutosRecordatorio,
        proximoRecordatorioEn,
        estadoRecordatorio,
        categoria: d.categoria,
      });

      const actualizado = this.estadoEventos().map((e) => (e.id === idTemporal ? creado : e));
      this.estadoEventos.set(actualizado);
      await this.persistirCache(actualizado);
      return creado;
    } catch {
      this.estadoEventos.set(respaldo);
      this.estadoError.set('No pudimos guardar el evento. Inténtalo nuevamente.');
      return null;
    } finally {
      this.estadoGuardando.set(false);
    }
  }

  async actualizarEvento(
    eventoId: string,
    entrada: GuardarEventoCalendarioEntrada,
  ): Promise<EventoCalendario | null> {
    const validacion = esquemaGuardarEventoCalendario.safeParse(entrada);
    if (!validacion.success) {
      this.estadoError.set(validacion.error.issues[0]?.message ?? 'Revisa los datos del evento.');
      return null;
    }

    const d = validacion.data;
    const proximoRecordatorioEn = calcularProximoRecordatorioUtc({
      todoElDia: d.todoElDia,
      fecha: d.fecha ?? null,
      iniciaEn: d.iniciaEn ?? null,
      zonaHoraria: d.zonaHoraria,
      minutosRecordatorio: d.minutosRecordatorio ?? null,
      rrule: d.rrule ?? null,
    });
    const estadoRecordatorio: EstadoRecordatorioEvento = proximoRecordatorioEn
      ? 'pendiente'
      : 'ninguno';

    const respaldo = this.estadoEventos();
    const optimistas = respaldo.map((e) =>
      e.id === eventoId
        ? {
            ...e,
            titulo: d.titulo,
            descripcion: d.descripcion,
            todoElDia: d.todoElDia,
            fecha: d.todoElDia ? (d.fecha ?? null) : null,
            iniciaEn: d.todoElDia ? null : (d.iniciaEn ?? null),
            terminaEn: d.todoElDia ? null : (d.terminaEn ?? null),
            zonaHoraria: d.zonaHoraria,
            rrule: d.rrule ?? null,
            minutosRecordatorio: d.minutosRecordatorio ?? null,
            proximoRecordatorioEn,
            estadoRecordatorio,
            categoria: d.categoria,
            actualizadoEn: new Date().toISOString(),
          }
        : e,
    );

    this.estadoEventos.set(optimistas);
    this.estadoGuardando.set(true);
    this.estadoError.set(null);

    try {
      const guardado = await this.repo.actualizarEvento(eventoId, {
        titulo: d.titulo,
        descripcion: d.descripcion,
        todoElDia: d.todoElDia,
        fecha: d.todoElDia ? (d.fecha ?? null) : null,
        iniciaEn: d.todoElDia ? null : (d.iniciaEn ?? null),
        terminaEn: d.todoElDia ? null : (d.terminaEn ?? null),
        zonaHoraria: d.zonaHoraria,
        rrule: d.rrule ?? null,
        minutosRecordatorio: d.minutosRecordatorio ?? null,
        proximoRecordatorioEn,
        estadoRecordatorio,
        categoria: d.categoria,
      });

      const lista = this.estadoEventos().map((e) => (e.id === eventoId ? guardado : e));
      this.estadoEventos.set(lista);
      await this.persistirCache(lista);
      return guardado;
    } catch {
      this.estadoEventos.set(respaldo);
      this.estadoError.set('No pudimos actualizar este evento.');
      return null;
    } finally {
      this.estadoGuardando.set(false);
    }
  }

  async eliminarEvento(eventoId: string): Promise<boolean> {
    const respaldo = this.estadoEventos();
    const restantes = respaldo.filter((e) => e.id !== eventoId);
    this.estadoEventos.set(restantes);
    this.estadoError.set(null);

    try {
      await this.repo.eliminarEvento(eventoId);
      await this.persistirCache(restantes);
      return true;
    } catch {
      this.estadoEventos.set(respaldo);
      this.estadoError.set('No pudimos eliminar este evento.');
      return false;
    }
  }

  private conectarRealtime(relacionId: string): void {
    this.desconectarRealtime();
    this.relacionSuscrita = relacionId;
    this.cancelarRealtime = this.repo.suscribirCambios(relacionId, () => {
      void this.cargar(true);
    });
  }

  private desconectarRealtime(): void {
    this.cancelarRealtime?.();
    this.cancelarRealtime = null;
    this.relacionSuscrita = null;
  }

  private async hidratarDesdeIndexedDb(): Promise<void> {
    const guardado = await leerInstantaneaIdb<readonly EventoCalendario[]>(CLAVE_IDB_CALENDARIO);
    if (this.destruido || this.ultimaCargaMs > 0) {
      return;
    }
    if (guardado && guardado.length > 0 && this.estadoEventos().length === 0) {
      this.estadoEventos.set(guardado);
    }
  }

  private async persistirCache(eventos: readonly EventoCalendario[]): Promise<void> {
    await guardarInstantaneaIdb(CLAVE_IDB_CALENDARIO, eventos);
  }
}
