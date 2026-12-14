import { InjectionToken } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BaseDatos } from '@ayde/contratos';
import { obtenerConfiguracionEntorno } from './entorno';

export type ClienteSupabaseAyde = SupabaseClient<BaseDatos>;

export const CLIENTE_SUPABASE = new InjectionToken<ClienteSupabaseAyde | null>('CLIENTE_SUPABASE', {
  providedIn: 'root',
  factory: () => {
    const { supabaseUrl, supabaseClavePublicable } = obtenerConfiguracionEntorno();
    if (!supabaseUrl || !supabaseClavePublicable) {
      return null;
    }

    return createClient<BaseDatos>(supabaseUrl, supabaseClavePublicable, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  },
});
