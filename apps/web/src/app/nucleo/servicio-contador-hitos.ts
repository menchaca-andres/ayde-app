import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { CrearHitoEntrada } from '@ayde/contratos';
import type { Hito } from '../dominio/entidades/hito';
import type { ResumenContador } from '../dominio/entidades/resumen-contador';
import { REPOSITORIO_HITOS } from '../dominio/tokens-inyeccion';

const CLAVE_CACHE_CONTADOR = 'ayde:cache:contador-hitos:v1';

interface InstantaneaCache {
  readonly resumen: ResumenContador | null;
  readonly hitos: readonly Hito[];
}

@Injectable({ providedIn: 'root' })
export class ServicioContadorHitos {
  private readonly repositorio = inject(REPOSITORIO_HITOS);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoResumen = signal<ResumenContador | null>(null);
  private readonly estadoHitos = signal<readonly Hito[]>([]);
  private readonly estadoCargando = signal(false);
  private readonly estadoError = signal<string | null>(null);

  readonly resumen = this.estadoResumen.asReadonly();
  readonly hitos = this.estadoHitos.asReadonly();
  readonly cargando = this.estadoCargando.asReadonly();
  readonly error = this.estadoError.asReadonly();

  readonly hitosDesbloqueados = computed(() =>
    this.estadoHitos().filter((hito) => hito.desbloqueadoEn !== null),
  );
  readonly hitosProximos = computed(() =>
    this.estadoHitos().filter((hito) => hito.desbloqueadoEn === null),
  );

  private cancelarRealtime: (() => void) | null = null;

  constructor() {
    this.hidratarDesdeCacheLocal();
    this.referenciaDestruccion.onDestroy(() => this.desconectarRealtime());
  }

  async cargar(zonaHoraria = this.detectarZonaHoraria()): Promise<void> {
    this.estadoCargando.set(true);
    this.estadoError.set(null);

    try {
      const [resumen, hitos] = await Promise.all([
        this.repositorio.obtenerResumenContador(zonaHoraria),
        this.repositorio.listarHitos(),
      ]);

      this.estadoResumen.set(resumen);
      this.estadoHitos.set(hitos);
      this.guardarEnCacheLocal({ resumen, hitos });

      if (resumen) {
        this.conectarRealtime(resumen.relacionId, zonaHoraria);
      }
    } catch {
      this.estadoError.set('No pudimos actualizar el contador en este momento.');
    } finally {
      this.estadoCargando.set(false);
    }
  }

  async crearHitoPersonalizado(entrada: CrearHitoEntrada): Promise<boolean> {
    const resumenActual = this.estadoResumen();
    if (!resumenActual) {
      return false;
    }

    const previos = this.estadoHitos();
    const hitoOptimista: Hito = {
      id: `temporal-${crypto.randomUUID()}`,
      relacionId: resumenActual.relacionId,
      tipo: 'personalizado',
      titulo: entrada.titulo,
      descripcion: entrada.descripcion ?? null,
      umbralDias: entrada.umbralDias ?? null,
      fechaObjetivo: entrada.fechaObjetivo ?? null,
      desbloqueadoEn: null,
      icono: entrada.icono,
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
      return true;
    } catch {
      this.estadoHitos.set(previos);
      this.estadoError.set('No fue posible guardar este momento especial. Intenta de nuevo.');
      return false;
    }
  }

  private conectarRealtime(relacionId: string, zonaHoraria: string): void {
    this.desconectarRealtime();
    this.cancelarRealtime = this.repositorio.suscribirCambios(relacionId, () => {
      void this.cargar(zonaHoraria);
    });
  }

  private desconectarRealtime(): void {
    if (this.cancelarRealtime) {
      this.cancelarRealtime();
      this.cancelarRealtime = null;
    }
  }

  private detectarZonaHoraria(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  private obtenerAlmacenLocal(): Storage | null {
    try {
      if (typeof window === 'undefined') {
        return null;
      }
      const almacen = window.localStorage;
      if (!almacen || typeof almacen.getItem !== 'function' || typeof almacen.setItem !== 'function') {
        return null;
      }
      return almacen;
    } catch {
      return null;
    }
  }

  private hidratarDesdeCacheLocal(): void {
    try {
      const almacen = this.obtenerAlmacenLocal();
      const texto = almacen?.getItem(CLAVE_CACHE_CONTADOR);
      if (!texto) {
        return;
      }
      const datos = JSON.parse(texto) as Partial<InstantaneaCache>;
      if (datos.resumen) {
        this.estadoResumen.set(datos.resumen);
      }
      if (Array.isArray(datos.hitos)) {
        this.estadoHitos.set(datos.hitos);
      }
    } catch {
      // Ignorar fallos de almacenamiento en modo privado o entornos sin localStorage.
    }
  }

  private guardarEnCacheLocal(instantanea: InstantaneaCache): void {
    try {
      this.obtenerAlmacenLocal()?.setItem(CLAVE_CACHE_CONTADOR, JSON.stringify(instantanea));
    } catch {
      // Ignorar si la cuota de almacenamiento está llena.
    }
  }
}
