import { InjectionToken } from '@angular/core';
import type { RepositorioAutenticacion } from './puertos/repositorio-autenticacion';
import type { RepositorioRelacion } from './puertos/repositorio-relacion';

export const REPOSITORIO_AUTENTICACION = new InjectionToken<RepositorioAutenticacion>(
  'REPOSITORIO_AUTENTICACION',
);

export const REPOSITORIO_RELACION = new InjectionToken<RepositorioRelacion>(
  'REPOSITORIO_RELACION',
);
