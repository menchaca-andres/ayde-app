import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  RouteReuseStrategy,
  provideRouter,
  withPreloading,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { AdaptadorAutenticacionSupabase } from './datos/adaptador-autenticacion-supabase';
import { AdaptadorCalendarioSupabase } from './datos/adaptador-calendario-supabase';
import { AdaptadorCuentosSupabase } from './datos/adaptador-cuentos-supabase';
import { AdaptadorHitosSupabase } from './datos/adaptador-hitos-supabase';
import { AdaptadorMensajesSupabase } from './datos/adaptador-mensajes-supabase';
import { AdaptadorMultimediaSupabase } from './datos/adaptador-multimedia-supabase';
import { AdaptadorNotificacionesSupabase } from './datos/adaptador-notificaciones-supabase';
import { AdaptadorRelacionSupabase } from './datos/adaptador-relacion-supabase';
import {
  REPOSITORIO_AUTENTICACION,
  REPOSITORIO_CALENDARIO,
  REPOSITORIO_CUENTOS,
  REPOSITORIO_HITOS,
  REPOSITORIO_MENSAJES,
  REPOSITORIO_MULTIMEDIA,
  REPOSITORIO_NOTIFICACIONES,
  REPOSITORIO_RELACION,
} from './dominio/tokens-inyeccion';
import { EstrategiaPrecargaDiferida } from './nucleo/estrategia-precarga-diferida';
import { EstrategiaReusoPestanas } from './nucleo/estrategia-reuso-pestanas';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withPreloading(EstrategiaPrecargaDiferida)),
    {
      provide: RouteReuseStrategy,
      useExisting: EstrategiaReusoPestanas,
    },
    provideServiceWorker('sw.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerImmediately',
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
    {
      provide: REPOSITORIO_CUENTOS,
      useExisting: AdaptadorCuentosSupabase,
    },
    {
      provide: REPOSITORIO_MULTIMEDIA,
      useExisting: AdaptadorMultimediaSupabase,
    },
    {
      provide: REPOSITORIO_CALENDARIO,
      useExisting: AdaptadorCalendarioSupabase,
    },
  ],
};
