import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withViewTransitions } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { AdaptadorAutenticacionSupabase } from './datos/adaptador-autenticacion-supabase';
import { AdaptadorHitosSupabase } from './datos/adaptador-hitos-supabase';
import { AdaptadorMensajesSupabase } from './datos/adaptador-mensajes-supabase';
import { AdaptadorNotificacionesSupabase } from './datos/adaptador-notificaciones-supabase';
import { AdaptadorRelacionSupabase } from './datos/adaptador-relacion-supabase';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_HITOS,
  REPOSITORIO_MENSAJES,
  REPOSITORIO_NOTIFICACIONES,
  REPOSITORIO_RELACION,
} from './dominio/tokens-inyeccion';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withViewTransitions()),
    provideServiceWorker('sw.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    {
      provide: REPOSITORIO_AUTENTICACION,
      useExisting: AdaptadorAutenticacionSupabase,
    },
    {
      provide: REPOSITORIO_RELACION,
      useExisting: AdaptadorRelacionSupabase,
    },
    {
      provide: REPOSITORIO_HITOS,
      useExisting: AdaptadorHitosSupabase,
    },
    {
      provide: REPOSITORIO_MENSAJES,
      useExisting: AdaptadorMensajesSupabase,
    },
    {
      provide: REPOSITORIO_NOTIFICACIONES,
      useExisting: AdaptadorNotificacionesSupabase,
    },
  ],
};
