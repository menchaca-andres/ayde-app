import { InjectionToken } from '@angular/core';
import type { RepositorioAutenticacion } from './puertos/repositorio-autenticacion';
import type { RepositorioCalendario } from './puertos/repositorio-calendario';
import type { RepositorioCuentos } from './puertos/repositorio-cuentos';
import type { RepositorioHitos } from './puertos/repositorio-hitos';
import type { RepositorioMensajes } from './puertos/repositorio-mensajes';
import type { RepositorioMultimedia } from './puertos/repositorio-multimedia';
import type { RepositorioNotificaciones } from './puertos/repositorio-notificaciones';
import type { RepositorioRelacion } from './puertos/repositorio-relacion';

export const REPOSITORIO_AUTENTICACION = new InjectionToken<RepositorioAutenticacion>(
  'REPOSITORIO_AUTENTICACION',
);

export const REPOSITORIO_RELACION = new InjectionToken<RepositorioRelacion>(
  'REPOSITORIO_RELACION',
);

export const REPOSITORIO_HITOS = new InjectionToken<RepositorioHitos>('REPOSITORIO_HITOS');

export const REPOSITORIO_MENSAJES = new InjectionToken<RepositorioMensajes>(
  'REPOSITORIO_MENSAJES',
);

export const REPOSITORIO_NOTIFICACIONES = new InjectionToken<RepositorioNotificaciones>(
  'REPOSITORIO_NOTIFICACIONES',
);

export const REPOSITORIO_CUENTOS = new InjectionToken<RepositorioCuentos>('REPOSITORIO_CUENTOS');

export const REPOSITORIO_MULTIMEDIA = new InjectionToken<RepositorioMultimedia>(
  'REPOSITORIO_MULTIMEDIA',
);

export const REPOSITORIO_CALENDARIO = new InjectionToken<RepositorioCalendario>(
  'REPOSITORIO_CALENDARIO',
);
