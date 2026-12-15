import { Injectable, inject } from '@angular/core';
import {
  esquemaBloqueCuento,
  type BaseDatos,
  type BloqueCuento,
  type CrearCuentoEntrada,
  type GuardarCapituloEntrada,
  type Json,
} from '@ayde/contratos';
import type { CapituloCuento, Cuento } from '../dominio/entidades/cuento';
import type { RepositorioCuentos } from '../dominio/puertos/repositorio-cuentos';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

type FilaCuento = BaseDatos['public']['Tables']['cuentos']['Row'];
type FilaCapitulo = BaseDatos['public']['Tables']['capitulos_cuento']['Row'];

function generarSlug(titulo: string): string {
  const base = titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  const sufijo = crypto.randomUUID().slice(0, 6);
  return `${base || 'cuento'}-${sufijo}`;
}

function mapearFilaACuento(fila: FilaCuento): Cuento {
  return {
    id: fila.id,
    relacionId: fila.relacion_id,
    autorId: fila.autor_id,
    titulo: fila.titulo,
    slug: fila.slug,
    resumen: fila.resumen,
    portadaRecursoId: fila.portada_recurso_id,
    temaId: fila.tema_id,
    estado: fila.estado,
    publicadoEn: fila.publicado_en,
    creadoEn: fila.creado_en,
    actualizadoEn: fila.actualizado_en,
  };
}

function mapearFilaACapitulo(fila: FilaCapitulo): CapituloCuento {
  const crudos = Array.isArray(fila.bloques) ? fila.bloques : [];
  const bloques: BloqueCuento[] = [];
  for (const item of crudos) {
    const validado = esquemaBloqueCuento.safeParse(item);
    if (validado.success) {
      bloques.push(validado.data);
    }
  }

  return {
    id: fila.id,
    cuentoId: fila.cuento_id,
    posicion: fila.posicion,
    titulo: fila.titulo,
    bloques,
    actualizadoEn: fila.actualizado_en,
  };
}

@Injectable({ providedIn: 'root' })
export class AdaptadorCuentosSupabase implements RepositorioCuentos {
  private readonly cliente = inject(CLIENTE_SUPABASE);

  async listarCuentos(): Promise<readonly Cuento[]> {
    if (!this.cliente) {
      return [];
    }

    const { data, error } = await this.cliente
      .from('cuentos')
      .select('*')
      .is('eliminado_en', null)
      .order('actualizado_en', { ascending: false });

    if (error || !data) {
      return [];
    }

    return data.map(mapearFilaACuento);
  }

  async listarCapitulos(cuentoId: string): Promise<readonly CapituloCuento[]> {
    if (!this.cliente) {
      return [];
    }

    const { data, error } = await this.cliente
      .from('capitulos_cuento')
      .select('*')
      .eq('cuento_id', cuentoId)
      .order('posicion', { ascending: true });

    if (error || !data) {
      return [];
    }

    return data.map(mapearFilaACapitulo);
  }

  async crearCuento(
    relacionId: string,
    autorId: string,
    entrada: CrearCuentoEntrada,
  ): Promise<Cuento> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.cliente
      .from('cuentos')
      .insert({
        relacion_id: relacionId,
        autor_id: autorId,
        titulo: entrada.titulo,
        slug: generarSlug(entrada.titulo),
        resumen: entrada.resumen ?? null,
        tema_id: entrada.temaId,
        estado: 'borrador',
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No fue posible crear el borrador del cuento.');
    }

    return mapearFilaACuento(data);
  }

  async actualizarPortada(cuentoId: string, portadaRecursoId: string): Promise<void> {
    if (!this.cliente) {
      return;
    }

    await this.cliente
      .from('cuentos')
      .update({
        portada_recurso_id: portadaRecursoId,
        actualizado_en: new Date().toISOString(),
      })
      .eq('id', cuentoId);
  }

  async guardarCapitulo(
    cuentoId: string,
    entrada: GuardarCapituloEntrada,
    capituloId?: string,
  ): Promise<CapituloCuento> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const bloquesJson = entrada.bloques as unknown as Json;
    const ahora = new Date().toISOString();

    if (capituloId) {
      const { data, error } = await this.cliente
        .from('capitulos_cuento')
        .update({
          titulo: entrada.titulo,
          posicion: entrada.posicion,
          bloques: bloquesJson,
          actualizado_en: ahora,
        })
        .eq('id', capituloId)
        .select('*')
        .single();

      if (error || !data) {
        throw new Error('No fue posible guardar los cambios del capítulo.');
      }
      return mapearFilaACapitulo(data);
    }

    const { data, error } = await this.cliente
      .from('capitulos_cuento')
      .insert({
        cuento_id: cuentoId,
        titulo: entrada.titulo,
        posicion: entrada.posicion,
        bloques: bloquesJson,
        actualizado_en: ahora,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No fue posible crear el capítulo.');
    }

    return mapearFilaACapitulo(data);
  }

  async publicarCuento(cuentoId: string): Promise<Cuento> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const { data, error } = await this.cliente.rpc('publicar_cuento', {
      p_cuento_id: cuentoId,
    });

    if (error || !data) {
      throw new Error(error?.message || 'No fue posible publicar el cuento.');
    }

    return mapearFilaACuento(data as FilaCuento);
  }

  suscribirCambios(relacionId: string, alCambiar: () => void): () => void {
    if (!this.cliente) {
      return () => undefined;
    }

    const canal = this.cliente
      .channel(`ayde-cuentos-${relacionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cuentos', filter: `relacion_id=eq.${relacionId}` },
        alCambiar,
      )
      .subscribe();

    return () => {
      void this.cliente?.removeChannel(canal);
    };
  }
}
