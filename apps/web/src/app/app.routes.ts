import type { Routes } from '@angular/router';
import { guardiaRequiereSesion, guardiaSoloInvitado } from './nucleo/guardia-autenticacion';

export const routes: Routes = [
  {
    path: 'acceso',
    canActivate: [guardiaSoloInvitado],
    loadComponent: () =>
      import('./modulos/autenticacion/pagina-acceso').then((m) => m.PaginaAcceso),
  },
  {
    path: '',
    canActivate: [guardiaRequiereSesion],
    loadComponent: () =>
      import('./modulos/inicio/pagina-inicio').then((m) => m.PaginaInicio),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
