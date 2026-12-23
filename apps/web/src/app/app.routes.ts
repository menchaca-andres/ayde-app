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
    path: '',
    canActivate: [guardiaRequiereSesion],
    loadComponent: () =>
      import('./compartido/marco-privado/marco-privado').then((m) => m.MarcoPrivado),
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [guardiaPrimeraBienvenida],
        data: { reutilizarPestana: 'inicio' },
        loadComponent: () =>
          import('./modulos/inicio/pagina-inicio').then((m) => m.PaginaInicio),
      },
      {
        path: 'contador',
        data: { reutilizarPestana: 'contador' },
        loadComponent: () =>
          import('./modulos/contador/pagina-contador').then((m) => m.PaginaContador),
      },
      {
        path: 'mensajes',
        data: { reutilizarPestana: 'mensajes' },
        loadComponent: () =>
          import('./modulos/mensajes/pagina-mensajes').then((m) => m.PaginaMensajes),
      },
      {
        path: 'cuentos',
        data: { reutilizarPestana: 'cuentos' },
        loadComponent: () =>
          import('./modulos/cuentos/pagina-cuentos').then((m) => m.PaginaCuentos),
      },
      {
        path: 'calendario',
        data: { reutilizarPestana: 'calendario' },
        loadComponent: () =>
          import('./modulos/calendario/pagina-calendario').then((m) => m.PaginaCalendario),
      },
      {
        path: 'perfil',
        data: { reutilizarPestana: 'perfil' },
        loadComponent: () =>
          import('./modulos/perfiles/pagina-perfiles').then((m) => m.PaginaPerfiles),
      },
      {
        path: 'pizarra',
        loadComponent: () =>
          import('./modulos/pizarra/pagina-pizarra').then((m) => m.PaginaPizarra),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
