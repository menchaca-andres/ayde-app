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
        loadComponent: () =>
          import('./modulos/inicio/pagina-inicio').then((m) => m.PaginaInicio),
      },
      {
        path: 'contador',
        loadComponent: () =>
          import('./modulos/contador/pagina-contador').then((m) => m.PaginaContador),
      },
      {
        path: 'mensajes',
        loadComponent: () =>
          import('./modulos/mensajes/pagina-mensajes').then((m) => m.PaginaMensajes),
      },
      {
        path: 'cuentos',
        data: {
          titulo: 'Cuentos e Historias',
          descripcion: 'Aquí vivirán nuestras historias ilustradas por capítulos, listas incluso sin conexión.',
          icono: 'cuentos',
        },
        loadComponent: () =>
          import('./modulos/proximamente/pagina-proximamente').then((m) => m.PaginaProximamente),
      },
      {
        path: 'calendario',
        data: {
          titulo: 'Calendario Compartido',
          descripcion: 'Aquí organizaremos nuestras citas, viajes y fechas importantes con recordatorios puntuales.',
          icono: 'calendario',
        },
        loadComponent: () =>
          import('./modulos/proximamente/pagina-proximamente').then((m) => m.PaginaProximamente),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
