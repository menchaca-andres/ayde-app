import { InjectionToken } from '@angular/core';
import type { RepositorioAutenticacion } from './puertos/repositorio-autenticacion';
import type { RepositorioHitos } from './puertos/repositorio-hitos';
import type { RepositorioMensajes } from './puertos/repositorio-mensajes';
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
