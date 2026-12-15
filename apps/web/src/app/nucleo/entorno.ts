export interface ConfiguracionEntorno {
  readonly supabaseUrl: string;
  readonly supabaseClavePublicable: string;
  readonly vapidClavePublica: string;
}

declare global {
  interface Window {
    __AYDE_ENTORNO__?: Partial<ConfiguracionEntorno>;
  }
}

export function obtenerConfiguracionEntorno(): ConfiguracionEntorno {
  const entornoVentana = typeof window !== 'undefined' ? window.__AYDE_ENTORNO__ : undefined;

  return {
    supabaseUrl: entornoVentana?.supabaseUrl ?? 'http://127.0.0.1:54321',
    supabaseClavePublicable: entornoVentana?.supabaseClavePublicable ?? '',
    vapidClavePublica: entornoVentana?.vapidClavePublica ?? '',
  };
}
