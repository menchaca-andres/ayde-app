import { Injectable, inject } from '@angular/core';
import {
  esquemaResumenContadorRpc,
  type ActualizarHitoEntrada,
  type BaseDatos,
  type CrearHitoEntrada,
} from '@ayde/contratos';
import type { Hito } from '../dominio/entidades/hito';
import type { ResumenContador } from '../dominio/entidades/resumen-contador';
import type { RepositorioHitos } from '../dominio/puertos/repositorio-hitos';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

type FilaHito = BaseDatos['public']['Tables']['hitos']['Row'];

function mapearFilaAHito(fila: FilaHito): Hito {
  return {
    id: fila.id,
    relacionId: fila.relacion_id,
    tipo: fila.tipo,
    titulo: fila.titulo,
    descripcion: fila.descripcion,
    umbralDias: fila.umbral_dias,
    fechaObjetivo: fila.fecha_objetivo,
    desbloqueadoEn: fila.desbloqueado_en,
    icono: fila.icono,
    fotoRecursoId: fila.foto_recurso_id ?? null,
    temaId: fila.tema_id,
    creadoEn: fila.creado_en,
  };
}

@Injectable({ providedIn: 'root' })
export class AdaptadorHitosSupabase implements RepositorioHitos {
  private readonly cliente = inject(CLIENTE_SUPABASE);

  async obtenerResumenContador(zonaHoraria: string): Promise<ResumenContador | null> {
    if (!this.cliente) {
      return null;
    }

    const { data, error } = await this.cliente.rpc('obtener_contador', {
      p_zona_horaria: zonaHoraria,
    });

    if (error || !data) {
      return null;
    }

    const validado = esquemaResumenContadorRpc.safeParse(data);
    if (!validado.success) {
      return null;
    }

    const r = validado.data;
    return {
      relacionId: r.relacion_id,
      fechaInicio: r.fecha_inicio,
      fechaActualLocal: r.fecha_actual_local,
      zonaHoraria: r.zona_horaria,
      modoConteo: r.modo_conteo,
      diasTotales: r.dias_totales,
      anios: r.anios,
      meses: r.meses,
      diasRestantes: r.dias_restantes,
      proximoHitoDias: r.proximo_hito_dias,
      proximoHitoTitulo: r.proximo_hito_titulo,
      porcentajeProgreso: r.porcentaje_progreso,
    };
  }

  async listarHitos(): Promise<readonly Hito[]> {
    if (!this.cliente) {
      return [];
    }

    const { data, error } = await this.cliente
      .from('hitos')
      .select('*')
      .is('eliminado_en', null)
      .order('fecha_objetivo', { ascending: true, nullsFirst: false })
      .order('creado_en', { ascending: false });

    if (error || !data) {
      return [];
    }

    return data.map(mapearFilaAHito);
  }

  async crearHitoPersonalizado(relacionId: string, entrada: CrearHitoEntrada): Promise<Hito> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const hoyIso = new Date().toISOString().slice(0, 10);
    const yaVivido = Boolean(entrada.fechaObjetivo && entrada.fechaObjetivo <= hoyIso);

    const { data, error } = await this.cliente
      .from('hitos')
      .insert({
        relacion_id: relacionId,
        tipo: 'personalizado',
        titulo: entrada.titulo,
        descripcion: entrada.descripcion ?? null,
        fecha_objetivo: entrada.fechaObjetivo ?? null,
        umbral_dias: entrada.umbralDias ?? null,
        desbloqueado_en: yaVivido ? new Date().toISOString() : null,
        icono: entrada.icono,
        foto_recurso_id: entrada.fotoRecursoId ?? null,
        tema_id: 'romantico',
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No fue posible guardar este momento especial.');
    }

    return mapearFilaAHito(data);
  }

  async actualizarHito(hitoId: string, entrada: ActualizarHitoEntrada): Promise<Hito> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const hoyIso = new Date().toISOString().slice(0, 10);
    const fecha = entrada.fechaObjetivo ?? null;
    const desbloqueadoEn =
      fecha !== null ? (fecha <= hoyIso ? new Date().toISOString() : null) : undefined;

    const cambios: BaseDatos['public']['Tables']['hitos']['Update'] = {
      titulo: entrada.titulo,
      descripcion: entrada.descripcion ?? null,
      fecha_objetivo: fecha,
      ...(entrada.fotoRecursoId !== undefined ? { foto_recurso_id: entrada.fotoRecursoId } : {}),
      ...(desbloqueadoEn !== undefined ? { desbloqueado_en: desbloqueadoEn } : {}),
    };

    const { data, error } = await this.cliente
      .from('hitos')
      .update(cambios)
      .eq('id', hitoId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No fue posible actualizar este recuerdo.');
    }

    return mapearFilaAHito(data);
  }

  async actualizarFotoHito(hitoId: string, fotoRecursoId: string | null): Promise<Hito> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.cliente
      .from('hitos')
      .update({ foto_recurso_id: fotoRecursoId })
      .eq('id', hitoId)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No fue posible actualizar la fotografía de este recuerdo.');
    }

    return mapearFilaAHito(data);
  }

  suscribirCambios(relacionId: string, alCambiar: () => void): () => void {
    if (!this.cliente) {
      return () => undefined;
    }

    const canal = this.cliente
      .channel(`ayde-hitos-${relacionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hitos', filter: `relacion_id=eq.${relacionId}` },
        alCambiar,
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'relaciones', filter: `id=eq.${relacionId}` },
        alCambiar,
      )
      .subscribe();

    return () => {
      void this.cliente?.removeChannel(canal);
    };
  }
}
