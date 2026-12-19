import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { CrearHitoEntrada } from '@ayde/contratos';
import type { Hito } from '../dominio/entidades/hito';
import type { ResumenContador } from '../dominio/entidades/resumen-contador';
import { REPOSITORIO_HITOS, REPOSITORIO_MULTIMEDIA } from '../dominio/tokens-inyeccion';
import { guardarAlmacenLocal, leerAlmacenLocal } from './almacen-local';
import { procesarImagenEnWorker } from './procesador-imagenes';
import { ServicioAutenticacion } from './servicio-autenticacion';

const CLAVE_CACHE_CONTADOR = 'ayde:cache:contador-hitos:v1';
const VIGENCIA_CACHE_MS = 60_000;

interface InstantaneaCache {
  readonly resumen: ResumenContador | null;
  readonly hitos: readonly Hito[];
}

@Injectable({ providedIn: 'root' })
export class ServicioContadorHitos {
  private readonly repositorio = inject(REPOSITORIO_HITOS);
  private readonly repoMultimedia = inject(REPOSITORIO_MULTIMEDIA, { optional: true });
  private readonly autenticacion = inject(ServicioAutenticacion, { optional: true });
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoResumen = signal<ResumenContador | null>(null);
  private readonly estadoHitos = signal<readonly Hito[]>([]);
  private readonly estadoUrlsFotos = signal<Readonly<Record<string, string>>>({});
  private readonly estadoCargando = signal(false);
  private readonly estadoSubiendoFoto = signal(false);
  private readonly estadoError = signal<string | null>(null);

  readonly resumen = this.estadoResumen.asReadonly();
  readonly hitos = this.estadoHitos.asReadonly();
  readonly urlsFotos = this.estadoUrlsFotos.asReadonly();
  readonly cargando = this.estadoCargando.asReadonly();
  readonly subiendoFoto = this.estadoSubiendoFoto.asReadonly();
  readonly error = this.estadoError.asReadonly();

  readonly hitosDesbloqueados = computed(() =>
    this.estadoHitos().filter((hito) => hito.desbloqueadoEn !== null),
  );
  readonly hitosProximos = computed(() =>
    this.estadoHitos().filter((hito) => hito.desbloqueadoEn === null),
  );

  private cancelarRealtime: (() => void) | null = null;
  private relacionSuscrita: string | null = null;
  private cargaEnCurso: Promise<void> | null = null;
  private ultimaCargaMs = 0;
  private readonly fotosEnProceso = new Set<string>();

  constructor() {
    this.hidratarDesdeCacheLocal();
    this.referenciaDestruccion.onDestroy(() => {
      this.desconectarRealtime();
      for (const url of Object.values(this.estadoUrlsFotos())) {
        if (typeof URL !== 'undefined' && url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      }
    });
  }

  async cargar(zonaHoraria = this.detectarZonaHoraria(), forzar = false): Promise<void> {
    if (!forzar && this.cargaEnCurso) {
      return this.cargaEnCurso;
    }
    if (!forzar && this.ultimaCargaMs > 0 && Date.now() - this.ultimaCargaMs < VIGENCIA_CACHE_MS) {
      return;
    }

    const tarea = (async () => {
      if (!this.estadoResumen()) {
        this.estadoCargando.set(true);
      }
      this.estadoError.set(null);

      try {
        const [resumen, hitos] = await Promise.all([
          this.repositorio.obtenerResumenContador(zonaHoraria),
          this.repositorio.listarHitos(),
        ]);

        this.estadoResumen.set(resumen);
        this.estadoHitos.set(hitos);
        this.ultimaCargaMs = Date.now();
        this.guardarEnCacheLocal({ resumen, hitos });
        this.resolverFotosDeHitos(hitos);

        if (resumen && resumen.relacionId !== this.relacionSuscrita) {
          this.conectarRealtime(resumen.relacionId, zonaHoraria);
        }
      } catch {
        this.estadoError.set('No pudimos actualizar el contador en este momento.');
      } finally {
        this.estadoCargando.set(false);
        this.cargaEnCurso = null;
      }
    })();

    this.cargaEnCurso = tarea;
    return tarea;
  }

  async crearHitoPersonalizado(entrada: CrearHitoEntrada): Promise<boolean> {
    const resumenActual = this.estadoResumen();
    if (!resumenActual) {
      return false;
    }

    const hoyIso = new Date().toISOString().slice(0, 10);
    const yaVivido = Boolean(entrada.fechaObjetivo && entrada.fechaObjetivo <= hoyIso);

    const previos = this.estadoHitos();
    const hitoOptimista: Hito = {
      id: `temporal-${crypto.randomUUID()}`,
      relacionId: resumenActual.relacionId,
      tipo: 'personalizado',
      titulo: entrada.titulo,
      descripcion: entrada.descripcion ?? null,
      umbralDias: entrada.umbralDias ?? null,
      fechaObjetivo: entrada.fechaObjetivo ?? null,
      desbloqueadoEn: yaVivido ? new Date().toISOString() : null,
      icono: entrada.icono,
      fotoRecursoId: entrada.fotoRecursoId ?? null,
      temaId: 'romantico',
      creadoEn: new Date().toISOString(),
    };

    this.estadoHitos.set([hitoOptimista, ...previos]);
    this.estadoError.set(null);

    try {
      const guardado = await this.repositorio.crearHitoPersonalizado(
        resumenActual.relacionId,
        entrada,
      );
      const actualizados = this.estadoHitos().map((item) =>
        item.id === hitoOptimista.id ? guardado : item,
      );
      this.estadoHitos.set(actualizados);
      this.guardarEnCacheLocal({ resumen: resumenActual, hitos: actualizados });
      if (guardado.fotoRecursoId) {
        void this.resolverFotoOffline(guardado.fotoRecursoId);
      }
      return true;
    } catch {
      this.estadoHitos.set(previos);
      this.estadoError.set('No fue posible guardar este momento especial. Intenta de nuevo.');
      return false;
    }
  }

  async subirFotoRecuerdo(archivo: File): Promise<string | null> {
    const relacionId = this.estadoResumen()?.relacionId;
    const usuarioId = this.autenticacion?.usuarioActual()?.id;
    if (!this.repoMultimedia || !relacionId || !usuarioId) {
      this.estadoError.set('No pudimos preparar la subida de imagen en este momento.');
      return null;
    }

    this.estadoSubiendoFoto.set(true);
    this.estadoError.set(null);

    try {
      const procesada = await procesarImagenEnWorker(archivo);
      const recurso = await this.repoMultimedia.subirImagenConVariantes({
        relacionId,
        propietarioId: usuarioId,
        anchoOriginal: procesada.anchoOriginal,
        altoOriginal: procesada.altoOriginal,
        blurhash: procesada.blurhash,
        variantes: procesada.variantes,
      });
      const variante = procesada.variantes[0];
      if (variante && typeof URL !== 'undefined') {
        const urlLocal = URL.createObjectURL(variante.blob);
        this.estadoUrlsFotos.update((actual) => ({ ...actual, [recurso.id]: urlLocal }));
      }
      return recurso.id;
    } catch {
      this.estadoError.set('No fue posible procesar y subir esta fotografía.');
      return null;
    } finally {
      this.estadoSubiendoFoto.set(false);
    }
  }

  async actualizarFotoHito(hitoId: string, archivo: File): Promise<boolean> {
    if (!this.repositorio.actualizarFotoHito) {
      return false;
    }

    const fotoRecursoId = await this.subirFotoRecuerdo(archivo);
    if (!fotoRecursoId) {
      return false;
    }

    try {
      const actualizado = await this.repositorio.actualizarFotoHito(hitoId, fotoRecursoId);
      const lista = this.estadoHitos().map((item) => (item.id === hitoId ? actualizado : item));
      this.estadoHitos.set(lista);
      this.guardarEnCacheLocal({ resumen: this.estadoResumen(), hitos: lista });
      return true;
    } catch {
      this.estadoError.set('No fue posible asociar la fotografía a este recuerdo.');
      return false;
    }
  }

  private resolverFotosDeHitos(hitos: readonly Hito[]): void {
    for (const hito of hitos) {
      if (hito.fotoRecursoId) {
        void this.resolverFotoOffline(hito.fotoRecursoId);
      }
    }
  }

  private async resolverFotoOffline(recursoId: string): Promise<void> {
    if (
      !this.repoMultimedia ||
      this.estadoUrlsFotos()[recursoId] ||
      this.fotosEnProceso.has(recursoId)
    ) {
      return;
    }
    this.fotosEnProceso.add(recursoId);

    try {
      const recurso = await this.repoMultimedia.obtenerRecurso(recursoId);
      if (!recurso) {
        return;
      }
      const blob =
        (await this.repoMultimedia.descargarBlobOfflineSeguro(recurso, 640)) ??
        (await this.repoMultimedia.descargarBlobOfflineSeguro(recurso, 320));
      if (blob && typeof URL !== 'undefined') {
        const urlObjeto = URL.createObjectURL(blob);
        this.estadoUrlsFotos.update((actual) => ({ ...actual, [recursoId]: urlObjeto }));
      }
    } finally {
      this.fotosEnProceso.delete(recursoId);
    }
  }

  private conectarRealtime(relacionId: string, zonaHoraria: string): void {
    this.desconectarRealtime();
    this.relacionSuscrita = relacionId;
    this.cancelarRealtime = this.repositorio.suscribirCambios(relacionId, () => {
      void this.cargar(zonaHoraria, true);
    });
  }

  private desconectarRealtime(): void {
    if (this.cancelarRealtime) {
      this.cancelarRealtime();
      this.cancelarRealtime = null;
    }
    this.relacionSuscrita = null;
  }

  private detectarZonaHoraria(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  private hidratarDesdeCacheLocal(): void {
    try {
      const texto = leerAlmacenLocal(CLAVE_CACHE_CONTADOR);
      if (!texto) {
        return;
      }
      const datos = JSON.parse(texto) as Partial<InstantaneaCache>;
      if (datos.resumen) {
        this.estadoResumen.set(datos.resumen);
      }
      if (Array.isArray(datos.hitos)) {
        this.estadoHitos.set(datos.hitos);
        this.resolverFotosDeHitos(datos.hitos);
      }
    } catch {
      // Ignorar JSON corrupto en caché local.
    }
  }

  private guardarEnCacheLocal(instantanea: InstantaneaCache): void {
    guardarAlmacenLocal(CLAVE_CACHE_CONTADOR, JSON.stringify(instantanea));
  }
}
