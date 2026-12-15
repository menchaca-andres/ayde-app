import { Injectable, inject } from '@angular/core';
import type { SuscripcionPushEntrada } from '@ayde/contratos';
import type { RepositorioNotificaciones } from '../dominio/puertos/repositorio-notificaciones';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

@Injectable({ providedIn: 'root' })
export class AdaptadorNotificacionesSupabase implements RepositorioNotificaciones {
  private readonly cliente = inject(CLIENTE_SUPABASE);

  async guardarSuscripcion(usuarioId: string, entrada: SuscripcionPushEntrada): Promise<void> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { error } = await this.cliente.from('suscripciones_push').upsert(
      {
        usuario_id: usuarioId,
        endpoint: entrada.endpoint,
        p256dh: entrada.p256dh,
        auth: entrada.auth,
        agente_usuario: entrada.agenteUsuario ?? null,
        actualizado_en: new Date().toISOString(),
      },
      { onConflict: 'usuario_id,endpoint' },
    );

    if (error) {
      throw new Error('No fue posible registrar las notificaciones en este dispositivo.');
    }
  }

  async eliminarSuscripcionPorEndpoint(usuarioId: string, endpoint: string): Promise<void> {
    if (!this.cliente) {
      return;
    }

    await this.cliente
      .from('suscripciones_push')
      .delete()
      .eq('usuario_id', usuarioId)
      .eq('endpoint', endpoint);
  }

  async tieneSuscripcionActiva(usuarioId: string): Promise<boolean> {
    if (!this.cliente) {
      return false;
    }

    const { count, error } = await this.cliente
      .from('suscripciones_push')
      .select('id', { count: 'exact', head: true })
      .eq('usuario_id', usuarioId);

    return !error && (count ?? 0) > 0;
  }
}
