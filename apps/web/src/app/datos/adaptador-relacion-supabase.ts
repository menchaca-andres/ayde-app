import { Injectable, inject } from '@angular/core';
import type { BaseDatos, ModoConteo } from '@ayde/contratos';
import type { Perfil } from '../dominio/entidades/perfil';
import type { Relacion } from '../dominio/entidades/relacion';
import type {
  DatosActualizarPerfil,
  RepositorioRelacion,
} from '../dominio/puertos/repositorio-relacion';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

type FilaPerfil = BaseDatos['public']['Tables']['perfiles']['Row'];
type FilaRelacion = BaseDatos['public']['Tables']['relaciones']['Row'];

function mapearPerfil(fila: Pick<
  FilaPerfil,
  'id' | 'relacion_id' | 'nombre_visible' | 'zona_horaria' | 'avatar_recurso_id' | 'fecha_nacimiento'
>): Perfil {
  return {
    id: fila.id,
    relacionId: fila.relacion_id,
    nombreVisible: fila.nombre_visible,
    zonaHoraria: fila.zona_horaria,
    avatarRecursoId: fila.avatar_recurso_id,
    fechaNacimiento: fila.fecha_nacimiento,
  };
}

function mapearRelacion(fila: Pick<FilaRelacion, 'id' | 'fecha_inicio' | 'modo_conteo'>): Relacion {
  return {
    id: fila.id,
    fechaInicio: fila.fecha_inicio,
    modoConteo: fila.modo_conteo,
  };
}

@Injectable({ providedIn: 'root' })
export class AdaptadorRelacionSupabase implements RepositorioRelacion {
  private readonly cliente = inject(CLIENTE_SUPABASE);

  async obtenerPerfilActual(): Promise<Perfil | null> {
    if (!this.cliente) {
      return null;
    }

    const { data: datosUsuario } = await this.cliente.auth.getUser();
    if (!datosUsuario.user) {
      return null;
    }

    const { data, error } = await this.cliente
      .from('perfiles')
      .select('id, relacion_id, nombre_visible, zona_horaria, avatar_recurso_id, fecha_nacimiento')
      .eq('id', datosUsuario.user.id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapearPerfil(data);
  }

  async listarPerfilesRelacion(): Promise<readonly Perfil[]> {
    if (!this.cliente) {
      return [];
    }

    const { data, error } = await this.cliente
      .from('perfiles')
      .select('id, relacion_id, nombre_visible, zona_horaria, avatar_recurso_id, fecha_nacimiento')
      .order('creado_en', { ascending: true });

    if (error) {
      throw new Error('No pudimos cargar los perfiles de la relación.');
    }

    return (data ?? []).map(mapearPerfil);
  }

  async obtenerRelacionActual(): Promise<Relacion | null> {
    if (!this.cliente) {
      return null;
    }

    const { data, error } = await this.cliente
      .from('relaciones')
      .select('id, fecha_inicio, modo_conteo')
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapearRelacion(data);
  }

  async actualizarPerfilPropio(datos: DatosActualizarPerfil): Promise<Perfil> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data: datosUsuario } = await this.cliente.auth.getUser();
    if (!datosUsuario.user) {
      throw new Error('Debes iniciar sesión para editar tu perfil.');
    }

    const cambios: BaseDatos['public']['Tables']['perfiles']['Update'] = {};
    if (datos.nombreVisible !== undefined) {
      cambios.nombre_visible = datos.nombreVisible;
    }
    if (datos.fechaNacimiento !== undefined) {
      cambios.fecha_nacimiento = datos.fechaNacimiento;
    }
    if (datos.zonaHoraria !== undefined) {
      cambios.zona_horaria = datos.zonaHoraria;
    }
    if (datos.avatarRecursoId !== undefined) {
      cambios.avatar_recurso_id = datos.avatarRecursoId;
    }

    const { data, error } = await this.cliente
      .from('perfiles')
      .update(cambios)
      .eq('id', datosUsuario.user.id)
      .select('id, relacion_id, nombre_visible, zona_horaria, avatar_recurso_id, fecha_nacimiento')
      .single();

    if (error || !data) {
      throw new Error('No pudimos guardar los cambios de tu perfil.');
    }

    return mapearPerfil(data);
  }

  async actualizarRelacion(fechaInicio: string, modoConteo: ModoConteo): Promise<Relacion> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.cliente.rpc('actualizar_relacion', {
      p_fecha_inicio: fechaInicio,
      p_modo_conteo: modoConteo,
    });

    if (error || !data) {
      throw new Error('No pudimos actualizar la fecha de inicio de la relación.');
    }

    return mapearRelacion(data);
  }

  suscribirCambios(relacionId: string, alCambiar: () => void): () => void {
    const supabase = this.cliente;
    if (!supabase) {
      return () => undefined;
    }

    const canal = supabase
      .channel(`relacion-perfiles-${relacionId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'relaciones',
          filter: `id=eq.${relacionId}`,
        },
        () => alCambiar(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'perfiles',
          filter: `relacion_id=eq.${relacionId}`,
        },
        () => alCambiar(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }
}
