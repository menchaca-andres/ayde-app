import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import {
  esquemaActualizarPerfil,
  esquemaActualizarRelacion,
  type ActualizarPerfilEntrada,
  type ActualizarRelacionEntrada,
} from '@ayde/contratos';
import type { Perfil } from '../dominio/entidades/perfil';
import type { Relacion } from '../dominio/entidades/relacion';
import { analizarFechaPura } from '../dominio/servicios/calculadora-calendario';
import { REPOSITORIO_MULTIMEDIA, REPOSITORIO_RELACION } from '../dominio/tokens-inyeccion';
import { guardarInstantaneaIdb, leerInstantaneaIdb } from './almacen-indexeddb';
import { procesarImagenEnWorker } from './procesador-imagenes';
import { ServicioAutenticacion } from './servicio-autenticacion';
import { ServicioContadorHitos } from './servicio-contador-hitos';

const CLAVE_IDB_PERFILES = 'ayde:cache:perfiles-relacion:v1';
const VIGENCIA_CACHE_MS = 60_000;

interface CachePerfilesRelacion {
  readonly perfiles: readonly Perfil[];
  readonly relacion: Relacion | null;
}

export interface ResumenCumpleanos {
  readonly diasRestantes: number;
  readonly esHoy: boolean;
  readonly fechaProximoIso: string;
  readonly edadQueCumple: number | null;
}

function diasEnMesUtc(anio: number, mesBaseUno: number): number {
  return new Date(Date.UTC(anio, mesBaseUno, 0)).getUTCDate();
}

export function calcularResumenCumpleanos(
  fechaNacimientoIso: string | null | undefined,
  hoyIso: string,
): ResumenCumpleanos | null {
  if (!fechaNacimientoIso) {
    return null;
  }
  const nac = analizarFechaPura(fechaNacimientoIso);
  const hoy = analizarFechaPura(hoyIso);
  if (!nac || !hoy) {
    return null;
  }

  let anioObjetivo = hoy.anio;
  let diaObjetivo = Math.min(nac.dia, diasEnMesUtc(anioObjetivo, nac.mes));
  const hoyMs = Date.UTC(hoy.anio, hoy.mes - 1, hoy.dia);
  let cumpleMs = Date.UTC(anioObjetivo, nac.mes - 1, diaObjetivo);

  if (cumpleMs < hoyMs) {
    anioObjetivo += 1;
    diaObjetivo = Math.min(nac.dia, diasEnMesUtc(anioObjetivo, nac.mes));
    cumpleMs = Date.UTC(anioObjetivo, nac.mes - 1, diaObjetivo);
  }

  const diasRestantes = Math.round((cumpleMs - hoyMs) / 86_400_000);
  const edadQueCumple = anioObjetivo > nac.anio ? anioObjetivo - nac.anio : null;
  const fechaProximoIso = `${String(anioObjetivo).padStart(4, '0')}-${String(nac.mes).padStart(2, '0')}-${String(diaObjetivo).padStart(2, '0')}`;

  return {
    diasRestantes,
    esHoy: diasRestantes === 0,
    fechaProximoIso,
    edadQueCumple,
  };
}

@Injectable({ providedIn: 'root' })
export class ServicioPerfilesRelacion {
  private readonly repoRelacion = inject(REPOSITORIO_RELACION);
  private readonly repoMultimedia = inject(REPOSITORIO_MULTIMEDIA);
  private readonly autenticacion = inject(ServicioAutenticacion);
  private readonly contador = inject(ServicioContadorHitos);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoPerfiles = signal<readonly Perfil[]>([]);
  private readonly estadoRelacion = signal<Relacion | null>(null);
  private readonly estadoUrlsAvatar = signal<Record<string, string>>({});
  private readonly estadoCargando = signal(false);
  private readonly estadoGuardando = signal(false);
  private readonly estadoSubiendoFoto = signal(false);
  private readonly estadoError = signal<string | null>(null);

  readonly perfiles = this.estadoPerfiles.asReadonly();
  readonly relacion = this.estadoRelacion.asReadonly();
  readonly urlsAvatar = this.estadoUrlsAvatar.asReadonly();
  readonly cargando = this.estadoCargando.asReadonly();
  readonly guardando = this.estadoGuardando.asReadonly();
  readonly subiendoFoto = this.estadoSubiendoFoto.asReadonly();
  readonly error = this.estadoError.asReadonly();

  readonly perfilPropio = computed<Perfil | null>(() => {
    const uid = this.autenticacion.usuarioActual()?.id;
    const lista = this.estadoPerfiles();
    if (!uid) {
      return lista[0] ?? null;
    }
    return lista.find((p) => p.id === uid) ?? null;
  });

  readonly perfilPareja = computed<Perfil | null>(() => {
    const uid = this.autenticacion.usuarioActual()?.id;
    const lista = this.estadoPerfiles();
    if (!uid) {
      return lista[1] ?? null;
    }
    return lista.find((p) => p.id !== uid) ?? null;
  });

  readonly saludoPareja = computed<string>(() => {
    const propio = this.perfilPropio()?.nombreVisible?.trim();
    const pareja = this.perfilPareja()?.nombreVisible?.trim();
    if (propio && pareja) {
      return `${pareja} & ${propio}`;
    }
    return 'Ayde & Él';
  });

  readonly urlAvatarPropio = computed<string | null>(() => {
    const id = this.perfilPropio()?.avatarRecursoId;
    return id ? (this.estadoUrlsAvatar()[id] ?? null) : null;
  });

  readonly urlAvatarPareja = computed<string | null>(() => {
    const id = this.perfilPareja()?.avatarRecursoId;
    return id ? (this.estadoUrlsAvatar()[id] ?? null) : null;
  });

  private cancelarRealtime: (() => void) | null = null;
  private relacionSuscrita: string | null = null;
  private cargaEnCurso: Promise<void> | null = null;
  private ultimaCargaMs = 0;
  private destruido = false;
  private readonly avataresEnProceso = new Set<string>();

  constructor() {
    void this.hidratarDesdeIndexedDb();
    this.referenciaDestruccion.onDestroy(() => {
      this.destruido = true;
      this.desconectarRealtime();
      for (const url of Object.values(this.estadoUrlsAvatar())) {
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
      if (this.estadoPerfiles().length === 0) {
        this.estadoCargando.set(true);
      }
      this.estadoError.set(null);

      try {
        const [perfiles, relacion] = await Promise.all([
          this.repoRelacion.listarPerfilesRelacion(),
          this.repoRelacion.obtenerRelacionActual(),
        ]);

        this.estadoPerfiles.set(perfiles);
        this.estadoRelacion.set(relacion);
        this.ultimaCargaMs = Date.now();
        await this.persistirCache();

        for (const p of perfiles) {
          if (p.avatarRecursoId) {
            void this.resolverAvatarOffline(p.avatarRecursoId);
          }
        }

        const relacionId = relacion?.id ?? perfiles[0]?.relacionId ?? null;
        if (relacionId && relacionId !== this.relacionSuscrita) {
          this.conectarRealtime(relacionId);
        }
      } catch {
        this.estadoError.set('No pudimos cargar los perfiles en este momento.');
      } finally {
        this.estadoCargando.set(false);
        this.cargaEnCurso = null;
      }
    })();

    this.cargaEnCurso = tarea;
    return tarea;
  }

  async guardarPerfilPropio(entrada: ActualizarPerfilEntrada): Promise<boolean> {
    const validacion = esquemaActualizarPerfil.safeParse(entrada);
    if (!validacion.success) {
      this.estadoError.set(validacion.error.issues[0]?.message ?? 'Revisa los datos de tu perfil.');
      return false;
    }

    this.estadoGuardando.set(true);
    this.estadoError.set(null);
    const respaldo = this.estadoPerfiles();

    try {
      const actualizado = await this.repoRelacion.actualizarPerfilPropio({
        nombreVisible: validacion.data.nombreVisible,
        fechaNacimiento: validacion.data.fechaNacimiento ?? null,
        zonaHoraria: validacion.data.zonaHoraria,
      });

      this.estadoPerfiles.update((lista) =>
        lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
      );
      await this.persistirCache();
      return true;
    } catch {
      this.estadoPerfiles.set(respaldo);
      this.estadoError.set('No pudimos guardar los cambios de tu perfil.');
      return false;
    } finally {
      this.estadoGuardando.set(false);
    }
  }

  async subirFotoPerfil(archivo: File): Promise<boolean> {
    const perfil = this.perfilPropio();
    if (!perfil) {
      this.estadoError.set('Tu perfil aún no está cargado.');
      return false;
    }

    this.estadoSubiendoFoto.set(true);
    this.estadoError.set(null);

    try {
      const procesada = await procesarImagenEnWorker(archivo);
      const recurso = await this.repoMultimedia.subirImagenConVariantes({
        relacionId: perfil.relacionId,
        propietarioId: perfil.id,
        anchoOriginal: procesada.anchoOriginal,
        altoOriginal: procesada.altoOriginal,
        blurhash: procesada.blurhash,
        variantes: procesada.variantes,
      });

      const actualizado = await this.repoRelacion.actualizarPerfilPropio({
        avatarRecursoId: recurso.id,
      });

      this.estadoPerfiles.update((lista) =>
        lista.map((p) => (p.id === actualizado.id ? actualizado : p)),
      );

      const variante = procesada.variantes[0];
      if (variante && typeof URL !== 'undefined') {
        const urlLocal = URL.createObjectURL(variante.blob);
        this.estadoUrlsAvatar.update((mapa) => ({ ...mapa, [recurso.id]: urlLocal }));
      }

      await this.persistirCache();
      return true;
    } catch {
      this.estadoError.set('No pudimos subir tu fotografía de perfil.');
      return false;
    } finally {
      this.estadoSubiendoFoto.set(false);
    }
  }

  async actualizarRelacion(entrada: ActualizarRelacionEntrada): Promise<boolean> {
    const validacion = esquemaActualizarRelacion.safeParse(entrada);
    if (!validacion.success) {
      this.estadoError.set(
        validacion.error.issues[0]?.message ?? 'Elige una fecha de inicio válida.',
      );
      return false;
    }

    this.estadoGuardando.set(true);
    this.estadoError.set(null);
    const respaldo = this.estadoRelacion();

    try {
      const actualizada = await this.repoRelacion.actualizarRelacion(
        validacion.data.fechaInicio,
        validacion.data.modoConteo,
      );
      this.estadoRelacion.set(actualizada);
      await this.persistirCache();
      // Recalcula de inmediato el contador y los hitos en toda la app.
      await this.contador.cargar(undefined, true);
      return true;
    } catch {
      this.estadoRelacion.set(respaldo);
      this.estadoError.set('No pudimos actualizar la fecha de inicio de la relación.');
      return false;
    } finally {
      this.estadoGuardando.set(false);
    }
  }

  async resolverAvatarOffline(recursoId: string): Promise<string | null> {
    const existente = this.estadoUrlsAvatar()[recursoId];
    if (existente) {
      return existente;
    }
    if (this.avataresEnProceso.has(recursoId)) {
      return null;
    }
    this.avataresEnProceso.add(recursoId);

    try {
      const recurso = await this.repoMultimedia.obtenerRecurso(recursoId);
      if (!recurso) {
        return null;
      }
      const blob = await this.repoMultimedia.descargarBlobOfflineSeguro(recurso, 640);
      if (!blob || typeof URL === 'undefined') {
        return null;
      }
      const urlLocal = URL.createObjectURL(blob);
      this.estadoUrlsAvatar.update((mapa) => ({ ...mapa, [recursoId]: urlLocal }));
      return urlLocal;
    } finally {
      this.avataresEnProceso.delete(recursoId);
    }
  }

  private conectarRealtime(relacionId: string): void {
    this.desconectarRealtime();
    this.relacionSuscrita = relacionId;
    this.cancelarRealtime = this.repoRelacion.suscribirCambios(relacionId, () => {
      void this.cargar(true);
      void this.contador.cargar(undefined, true);
    });
  }

  private desconectarRealtime(): void {
    this.cancelarRealtime?.();
    this.cancelarRealtime = null;
    this.relacionSuscrita = null;
  }

  private async hidratarDesdeIndexedDb(): Promise<void> {
    const cache = await leerInstantaneaIdb<CachePerfilesRelacion>(CLAVE_IDB_PERFILES);
    if (this.destruido || this.ultimaCargaMs > 0 || !cache) {
      return;
    }
    if (Array.isArray(cache.perfiles) && this.estadoPerfiles().length === 0) {
      this.estadoPerfiles.set(cache.perfiles);
      for (const perfil of cache.perfiles) {
        if (perfil.avatarRecursoId) {
          void this.resolverAvatarOffline(perfil.avatarRecursoId);
        }
      }
    }
    if (cache.relacion && !this.estadoRelacion()) {
      this.estadoRelacion.set(cache.relacion);
    }
  }

  private async persistirCache(): Promise<void> {
    await guardarInstantaneaIdb<CachePerfilesRelacion>(CLAVE_IDB_PERFILES, {
      perfiles: this.estadoPerfiles(),
      relacion: this.estadoRelacion(),
    });
  }
}
