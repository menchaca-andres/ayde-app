import type { Routes } from '@angular/router';
import {
  guardiaPrimeraBienvenida,
  guardiaRequiereSesion,
  guardiaSoloInvitado,
} from './nucleo/guardia-autenticacion';

export const routes: Routes = [
  {
    path: 'acceso',
    canActivate: [guardiaSoloInvitado],
    loadComponent: () =>
      import('./modulos/autenticacion/pagina-acceso').then((m) => m.PaginaAcceso),
  },
  {
    path: 'bienvenida',
    canActivate: [guardiaRequiereSesion],
    loadComponent: () =>
      import('./modulos/bienvenida/pagina-bienvenida').then((m) => m.PaginaBienvenida),
  },
  {
    path: 'contador',
    canActivate: [guardiaRequiereSesion],
    loadComponent: () =>
      import('./modulos/contador/pagina-contador').then((m) => m.PaginaContador),
  },
  {
    path: '',
    canActivate: [guardiaRequiereSesion, guardiaPrimeraBienvenida],
    loadComponent: () =>
      import('./modulos/inicio/pagina-inicio').then((m) => m.PaginaInicio),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
