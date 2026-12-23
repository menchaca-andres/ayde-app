import { Injectable, inject } from '@angular/core';
import type { BaseDatos, CrearMensajeEntrada } from '@ayde/contratos';
import type { Mensaje } from '../dominio/entidades/mensaje';
import type { RepositorioMensajes } from '../dominio/puertos/repositorio-mensajes';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

type FilaMensaje = BaseDatos['public']['Tables']['mensajes']['Row'];

function mapearFilaAMensaje(fila: FilaMensaje): Mensaje {
  return {
    id: fila.id,
    relacionId: fila.relacion_id,
    remitenteId: fila.remitente_id,
    destinatarioId: fila.destinatario_id,
    tipo: fila.tipo,
    titulo: fila.titulo,
    cuerpo: fila.cuerpo,
    imagenRecursoId: fila.imagen_recurso_id ?? null,
    ocultarVistaPrevia: fila.ocultar_vista_previa,
    programadoEn: fila.programado_en,
    recurrencia: fila.recurrencia,
    estado: fila.estado,
    intentos: fila.intentos,
    enviadoEn: fila.enviado_en,
    leidoEn: fila.leido_en,
    creadoEn: fila.creado_en,
  };
}

@Injectable({ providedIn: 'root' })
export class AdaptadorMensajesSupabase implements RepositorioMensajes {
  private readonly cliente = inject(CLIENTE_SUPABASE);

  async listarMensajes(): Promise<readonly Mensaje[]> {
    if (!this.cliente) {
      return [];
    }

    const { data, error } = await this.cliente
      .from('mensajes')
      .select('*')
      .is('eliminado_en', null)
      .order('creado_en', { ascending: false })
      .limit(100);

    if (error || !data) {
      return [];
    }

    return data.map(mapearFilaAMensaje);
  }

  async programarMensaje(entrada: CrearMensajeEntrada): Promise<Mensaje> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.cliente.rpc('programar_mensaje', {
      p_cuerpo: entrada.cuerpo,
      p_tipo: entrada.tipo,
      p_programado_en: entrada.programadoEn ?? null,
      p_ocultar_vista_previa: entrada.ocultarVistaPrevia,
      p_recurrencia: entrada.recurrencia ?? null,
      p_titulo: entrada.titulo ?? null,
      p_imagen_recurso_id: entrada.imagenRecursoId ?? null,
    });

    if (error || !data) {
      throw new Error(error?.message || 'No fue posible enviar el mensajito.');
    }

    return mapearFilaAMensaje(data as FilaMensaje);
  }

  async marcarLeido(mensajeId: string): Promise<Mensaje> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.cliente.rpc('marcar_mensaje_leido', {
      p_mensaje_id: mensajeId,
    });

    if (error || !data) {
      throw new Error(error?.message || 'No fue posible marcar el mensajito como leído.');
    }

    return mapearFilaAMensaje(data as FilaMensaje);
  }

  async eliminarMensaje(mensajeId: string): Promise<void> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { error } = await this.cliente
      .from('mensajes')
      .update({ eliminado_en: new Date().toISOString() })
      .eq('id', mensajeId);

    if (error) {
      throw new Error('No fue posible eliminar el mensajito.');
    }
  }

  suscribirCambios(relacionId: string, alCambiar: () => void): () => void {
    if (!this.cliente) {
      return () => undefined;
    }

    const canal = this.cliente
      .channel(`ayde-mensajes-${relacionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'mensajes', filter: `relacion_id=eq.${relacionId}` },
        alCambiar,
      )
      .subscribe();

    return () => {
      void this.cliente?.removeChannel(canal);
    };
  }
}
