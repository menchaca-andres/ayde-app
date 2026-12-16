import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { CrearCuentoEntrada, GuardarCapituloEntrada } from '@ayde/contratos';
import type { CapituloCuento, Cuento, RecursoMultimedia } from '../dominio/entidades/cuento';
import { REPOSITORIO_CUENTOS, REPOSITORIO_MULTIMEDIA } from '../dominio/tokens-inyeccion';
import { guardarInstantaneaIdb, leerInstantaneaIdb } from './almacen-indexeddb';
import { procesarImagenEnWorker } from './procesador-imagenes';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioContadorHitos } from './servicio-contador-hitos';

const CLAVE_IDB_CUENTOS = 'ayde:cache:cuentos:v1';
const VIGENCIA_CACHE_MS = 60_000;

interface CacheCuentos {
  readonly cuentos: readonly Cuento[];
  readonly capitulosPorCuento: Record<string, readonly CapituloCuento[]>;
}

@Injectable({ providedIn: 'root' })
export class ServicioCuentos {
  private readonly repoCuentos = inject(REPOSITORIO_CUENTOS);
  private readonly repoMultimedia = inject(REPOSITORIO_MULTIMEDIA);
  private readonly autenticacion = inject(ServicioAutenticacion);
  private readonly contador = inject(ServicioContadorHitos);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoCuentos = signal<readonly Cuento[]>([]);
  private readonly estadoCapitulos = signal<Record<string, readonly CapituloCuento[]>>({});
  private readonly estadoUrlsMedios = signal<Record<string, string>>({});
  private readonly estadoCargando = signal(false);
  private readonly estadoSubiendoImagen = signal(false);
  private readonly estadoError = signal<string | null>(null);

  readonly cuentos = this.estadoCuentos.asReadonly();
  readonly capitulosPorCuento = this.estadoCapitulos.asReadonly();
  readonly urlsMedios = this.estadoUrlsMedios.asReadonly();
  readonly cargando = this.estadoCargando.asReadonly();
  readonly subiendoImagen = this.estadoSubiendoImagen.asReadonly();
  readonly error = this.estadoError.asReadonly();

  readonly publicados = computed(() =>
    this.estadoCuentos().filter((c) => c.estado === 'publicado'),
  );

  readonly borradoresPropios = computed(() => {
    const uid = this.autenticacion.usuarioActual()?.id;
    return this.estadoCuentos().filter((c) => c.estado === 'borrador' && (!uid || c.autorId === uid));
  });

  private cancelarRealtime: (() => void) | null = null;
  private relacionSuscrita: string | null = null;
  private readonly recursosEnProceso = new Set<string>();
  private cargaEnCurso: Promise<void> | null = null;
  private ultimaCargaMs = 0;
  private destruido = false;
  private readonly capitulosCargadosMs = new Map<string, number>();

  constructor() {
    void this.hidratarDesdeIndexedDb();
    this.referenciaDestruccion.onDestroy(() => {
      this.destruido = true;
      this.desconectarRealtime();
      for (const url of Object.values(this.estadoUrlsMedios())) {
        if (typeof URL !== 'undefined' && url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      }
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
      if (this.estadoCuentos().length === 0) {
        this.estadoCargando.set(true);
      }
      this.estadoError.set(null);

      try {
        const lista = await this.repoCuentos.listarCuentos();
        this.estadoCuentos.set(lista);
        this.ultimaCargaMs = Date.now();
        await this.persistirCache();

        const relacionId = lista[0]?.relacionId ?? this.contador.resumen()?.relacionId ?? null;
        if (relacionId && relacionId !== this.relacionSuscrita) {
          this.conectarRealtime(relacionId);
        }
      } catch {
        this.estadoError.set('No pudimos cargar los cuentos en este momento.');
      } finally {
        this.estadoCargando.set(false);
        this.cargaEnCurso = null;
      }
    })();

    this.cargaEnCurso = tarea;
    return tarea;
  }

  async cargarCapitulos(cuentoId: string, forzar = false): Promise<readonly CapituloCuento[]> {
    const ultima = this.capitulosCargadosMs.get(cuentoId) ?? 0;
    const existentes = this.estadoCapitulos()[cuentoId];
    if (!forzar && existentes && ultima > 0 && Date.now() - ultima < VIGENCIA_CACHE_MS) {
      return existentes;
    }

    try {
      const capitulos = await this.repoCuentos.listarCapitulos(cuentoId);
      this.estadoCapitulos.update((mapa) => ({ ...mapa, [cuentoId]: capitulos }));
      this.capitulosCargadosMs.set(cuentoId, Date.now());
      await this.persistirCache();
      return capitulos;
    } catch {
      return this.estadoCapitulos()[cuentoId] ?? [];
    }
  }

  async crearBorrador(entrada: CrearCuentoEntrada): Promise<Cuento | null> {
    const autorId = this.autenticacion.usuarioActual()?.id;
    const relacionId =
      this.contador.resumen()?.relacionId ?? this.estadoCuentos()[0]?.relacionId ?? null;

    if (!autorId || !relacionId) {
      this.estadoError.set('Inicia sesión y carga tu relación antes de crear un cuento.');
      return null;
    }

    this.estadoError.set(null);
    try {
      const nuevo = await this.repoCuentos.crearCuento(relacionId, autorId, entrada);
      this.estadoCuentos.update((lista) => [nuevo, ...lista]);
      this.estadoCapitulos.update((mapa) => ({ ...mapa, [nuevo.id]: [] }));
      await this.persistirCache();
      return nuevo;
    } catch {
      this.estadoError.set('No fue posible crear el borrador del cuento.');
      return null;
    }
  }

  async guardarCapitulo(
    cuentoId: string,
    entrada: GuardarCapituloEntrada,
    capituloId?: string,
  ): Promise<CapituloCuento | null> {
    this.estadoError.set(null);
    try {
      const guardado = await this.repoCuentos.guardarCapitulo(cuentoId, entrada, capituloId);
      this.estadoCapitulos.update((mapa) => {
        const existentes = mapa[cuentoId] ?? [];
        const yaExiste = existentes.some((c) => c.id === guardado.id);
        const actualizados = yaExiste
          ? existentes.map((c) => (c.id === guardado.id ? guardado : c))
          : [...existentes, guardado];
        actualizados.sort((a, b) => a.posicion - b.posicion);
        return { ...mapa, [cuentoId]: actualizados };
      });
      await this.persistirCache();
      return guardado;
    } catch {
      this.estadoError.set('No fue posible guardar el capítulo.');
      return null;
    }
  }

  async publicarCuento(cuentoId: string): Promise<Cuento | null> {
    this.estadoError.set(null);
    try {
      const publicado = await this.repoCuentos.publicarCuento(cuentoId);
      this.estadoCuentos.update((lista) =>
        lista.map((c) => (c.id === publicado.id ? publicado : c)),
      );
      await this.persistirCache();
      return publicado;
    } catch (error) {
      this.estadoError.set(
        error instanceof Error ? error.message : 'No fue posible publicar el cuento.',
      );
      return null;
    }
  }

  async subirFotoParaCuento(archivo: File, cuentoId?: string): Promise<RecursoMultimedia | null> {
    const propietarioId = this.autenticacion.usuarioActual()?.id;
    const relacionId =
      this.contador.resumen()?.relacionId ?? this.estadoCuentos()[0]?.relacionId ?? null;

    if (!propietarioId || !relacionId) {
      this.estadoError.set('No encontramos tu sesión activa para subir esta fotografía.');
      return null;
    }

    this.estadoSubiendoImagen.set(true);
    this.estadoError.set(null);

    try {
      const procesada = await procesarImagenEnWorker(archivo);
      const recurso = await this.repoMultimedia.subirImagenConVariantes({
        relacionId,
        propietarioId,
        anchoOriginal: procesada.anchoOriginal,
        altoOriginal: procesada.altoOriginal,
        blurhash: procesada.blurhash,
        variantes: procesada.variantes,
      });

      const principalBlob = procesada.variantes[procesada.variantes.length - 1]?.blob;
      if (principalBlob && typeof URL !== 'undefined') {
        const urlLocal = URL.createObjectURL(principalBlob);
        this.estadoUrlsMedios.update((mapa) => ({ ...mapa, [recurso.id]: urlLocal }));
      }

      if (cuentoId) {
        const objetivo = this.estadoCuentos().find((c) => c.id === cuentoId);
        if (objetivo && !objetivo.portadaRecursoId) {
          await this.repoCuentos.actualizarPortada(cuentoId, recurso.id);
          this.estadoCuentos.update((lista) =>
            lista.map((c) => (c.id === cuentoId ? { ...c, portadaRecursoId: recurso.id } : c)),
          );
        }
      }

      return recurso;
    } catch {
      this.estadoError.set('No fue posible procesar o subir la fotografía.');
      return null;
    } finally {
      this.estadoSubiendoImagen.set(false);
    }
  }

  async resolverUrlImagenOffline(recursoId: string): Promise<string | null> {
    const existente = this.estadoUrlsMedios()[recursoId];
    if (existente) {
      return existente;
    }
    if (this.recursosEnProceso.has(recursoId)) {
      return null;
    }
    this.recursosEnProceso.add(recursoId);

    try {
      const recurso = await this.repoMultimedia.obtenerRecurso(recursoId);
      if (!recurso) {
        return null;
      }
      const blob = await this.repoMultimedia.descargarBlobOfflineSeguro(recurso, 1280);
      if (!blob || typeof URL === 'undefined') {
        return null;
      }
      const urlLocal = URL.createObjectURL(blob);
      this.estadoUrlsMedios.update((mapa) => ({ ...mapa, [recursoId]: urlLocal }));
      return urlLocal;
    } finally {
      this.recursosEnProceso.delete(recursoId);
    }
  }

  private conectarRealtime(relacionId: string): void {
    this.desconectarRealtime();
    this.relacionSuscrita = relacionId;
    this.cancelarRealtime = this.repoCuentos.suscribirCambios(relacionId, () => {
      void this.cargar(true);
    });
  }

  private desconectarRealtime(): void {
    if (this.cancelarRealtime) {
      this.cancelarRealtime();
      this.cancelarRealtime = null;
    }
    this.relacionSuscrita = null;
  }

  private async hidratarDesdeIndexedDb(): Promise<void> {
    const cache = await leerInstantaneaIdb<CacheCuentos>(CLAVE_IDB_CUENTOS);
    if (this.destruido || this.ultimaCargaMs > 0 || !cache) {
      return;
    }
    if (Array.isArray(cache.cuentos) && this.estadoCuentos().length === 0) {
      this.estadoCuentos.set(cache.cuentos);
    }
    if (cache.capitulosPorCuento && Object.keys(this.estadoCapitulos()).length === 0) {
      this.estadoCapitulos.set(cache.capitulosPorCuento);
    }
  }

  private async persistirCache(): Promise<void> {
    await guardarInstantaneaIdb<CacheCuentos>(CLAVE_IDB_CUENTOS, {
      cuentos: this.estadoCuentos(),
      capitulosPorCuento: this.estadoCapitulos(),
    });
  }
}
