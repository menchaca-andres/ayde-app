import { Injectable, inject } from '@angular/core';
import type { BaseDatos } from '@ayde/contratos';
import type { EventoCalendario } from '../dominio/entidades/evento-calendario';
import type {
  ActualizarEventoPersistido,
  CrearEventoPersistido,
  RepositorioCalendario,
} from '../dominio/puertos/repositorio-calendario';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

type FilaEvento = BaseDatos['public']['Tables']['eventos_calendario']['Row'];

function mapearEvento(fila: FilaEvento): EventoCalendario {
  return {
    id: fila.id,
    relacionId: fila.relacion_id,
    creadoPor: fila.creado_por,
    titulo: fila.titulo,
    descripcion: fila.descripcion,
    todoElDia: fila.todo_el_dia,
    fecha: fila.fecha,
    iniciaEn: fila.inicia_en,
    terminaEn: fila.termina_en,
    zonaHoraria: fila.zona_horaria,
    rrule: fila.rrule,
    minutosRecordatorio: fila.minutos_recordatorio,
    proximoRecordatorioEn: fila.proximo_recordatorio_en,
    estadoRecordatorio: fila.estado_recordatorio,
    categoria: fila.categoria,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
  };
}

@Injectable({ providedIn: 'root' })
export class AdaptadorCalendarioSupabase implements RepositorioCalendario {
  private readonly supabase = inject(CLIENTE_SUPABASE);

  async listarEventos(): Promise<readonly EventoCalendario[]> {
    if (!this.supabase) {
      return [];
    }

    const { data, error } = await this.supabase
      .from('eventos_calendario')
      .select('*')
      .is('eliminado_en', null)
      .order('creado_en', { ascending: false });

    if (error) {
      throw new Error('No pudimos cargar los eventos del calendario.');
    }

    return (data ?? []).map(mapearEvento);
  }

  async crearEvento(datos: CrearEventoPersistido): Promise<EventoCalendario> {
    if (!this.supabase) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.supabase
      .from('eventos_calendario')
      .insert({
        relacion_id: datos.relacionId,
        creado_por: datos.creadoPor,
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        todo_el_dia: datos.todoElDia,
        fecha: datos.fecha,
        inicia_en: datos.iniciaEn,
        termina_en: datos.terminaEn,
        zona_horaria: datos.zonaHoraria,
        rrule: datos.rrule,
        minutos_recordatorio: datos.minutosRecordatorio,
        proximo_recordatorio_en: datos.proximoRecordatorioEn,
        estado_recordatorio: datos.estadoRecordatorio,
        categoria: datos.categoria,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No pudimos guardar este evento en el calendario.');
    }

    return mapearEvento(data);
  }

  async actualizarEvento(
    eventoId: string,
    datos: ActualizarEventoPersistido,
  ): Promise<EventoCalendario> {
    if (!this.supabase) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.supabase
      .from('eventos_calendario')
      .update({
        titulo: datos.titulo,
        descripcion: datos.descripcion,
        todo_el_dia: datos.todoElDia,
        fecha: datos.fecha,
        inicia_en: datos.iniciaEn,
        termina_en: datos.terminaEn,
        zona_horaria: datos.zonaHoraria,
        rrule: datos.rrule,
        minutos_recordatorio: datos.minutosRecordatorio,
        proximo_recordatorio_en: datos.proximoRecordatorioEn,
        estado_recordatorio: datos.estadoRecordatorio,
        intentos_recordatorio: 0,
        categoria: datos.categoria,
      })
      .eq('id', eventoId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No pudimos actualizar este evento.');
    }

    return mapearEvento(data);
  }

  async eliminarEvento(eventoId: string): Promise<void> {
    if (!this.supabase) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { error } = await this.supabase
      .from('eventos_calendario')
      .update({
        eliminado_en: new Date().toISOString(),
        estado_recordatorio: 'ninguno',
      })
      .eq('id', eventoId);

    if (error) {
      throw new Error('No pudimos eliminar este evento.');
    }
  }

  suscribirCambios(relacionId: string, alCambiar: () => void): () => void {
    const cliente = this.supabase;
    if (!cliente) {
      return () => undefined;
    }

    const canal = cliente
      .channel(`calendario-${relacionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'eventos_calendario',
          filter: `relacion_id=eq.${relacionId}`,
        },
        () => alCambiar(),
      )
      .subscribe();

    return () => {
      void cliente.removeChannel(canal);
    };
  }
}
