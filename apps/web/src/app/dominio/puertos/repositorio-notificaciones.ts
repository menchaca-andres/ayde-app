import type { SuscripcionPushEntrada } from '@ayde/contratos';

export interface RepositorioNotificaciones {
  guardarSuscripcion(usuarioId: string, entrada: SuscripcionPushEntrada): Promise<void>;
  eliminarSuscripcionPorEndpoint(usuarioId: string, endpoint: string): Promise<void>;
  tieneSuscripcionActiva(usuarioId: string): Promise<boolean>;
}
