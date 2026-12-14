import { Injectable, inject } from '@angular/core';
import type { Perfil } from '../dominio/entidades/perfil';
import type { Relacion } from '../dominio/entidades/relacion';
import type { RepositorioRelacion } from '../dominio/puertos/repositorio-relacion';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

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
      .select('id, relacion_id, nombre_visible, zona_horaria, avatar_recurso_id')
      .eq('id', datosUsuario.user.id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      id: data.id,
      relacionId: data.relacion_id,
      nombreVisible: data.nombre_visible,
      zonaHoraria: data.zona_horaria,
      avatarRecursoId: data.avatar_recurso_id,
    };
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

    return {
      id: data.id,
      fechaInicio: data.fecha_inicio,
      modoConteo: data.modo_conteo,
    };
  }
}
