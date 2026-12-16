import { Injectable, inject } from '@angular/core';
import {
  esquemaVarianteMultimedia,
  type BaseDatos,
  type Json,
  type VarianteMultimedia,
} from '@ayde/contratos';
import type { RecursoMultimedia } from '../dominio/entidades/cuento';
import type {
  EntradaSubidaImagen,
  RepositorioMultimedia,
} from '../dominio/puertos/repositorio-multimedia';
import { guardarBlobMedio, obtenerBlobMedio } from '../nucleo/almacen-medios-idb';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

const BUCKET_MEDIOS = 'medios';

type FilaRecurso = BaseDatos['public']['Tables']['recursos_multimedia']['Row'];

function mapearFilaARecurso(fila: FilaRecurso): RecursoMultimedia {
  const crudos = Array.isArray(fila.variantes) ? fila.variantes : [];
  const variantes: VarianteMultimedia[] = [];
  for (const item of crudos) {
    const validado = esquemaVarianteMultimedia.safeParse(item);
    if (validado.success) {
      variantes.push(validado.data);
    }
  }

  return {
    id: fila.id,
    relacionId: fila.relacion_id,
    propietarioId: fila.propietario_id,
    tipo: fila.tipo,
    rutaAlmacenamiento: fila.ruta_almacenamiento,
    mime: fila.mime,
    ancho: fila.ancho,
    alto: fila.alto,
    blurhash: fila.blurhash,
    variantes,
    creadoEn: fila.creado_en,
  };
}

@Injectable({ providedIn: 'root' })
export class AdaptadorMultimediaSupabase implements RepositorioMultimedia {
  private readonly cliente = inject(CLIENTE_SUPABASE);

  async subirImagenConVariantes(entrada: EntradaSubidaImagen): Promise<RecursoMultimedia> {
    if (!this.cliente) {
      throw new Error('Supabase no está configurado en este entorno.');
    }

    const recursoId = crypto.randomUUID();
    const variantesGuardadas: VarianteMultimedia[] = [];

    for (const variante of entrada.variantes) {
      const ext = variante.mime.includes('webp') ? 'webp' : 'jpg';
      const ruta = `${entrada.relacionId}/${recursoId}/${variante.ancho}.${ext}`;

      const { error } = await this.cliente.storage
        .from(BUCKET_MEDIOS)
        .upload(ruta, variante.blob, {
          contentType: variante.mime,
          upsert: true,
        });

      if (error) {
        throw new Error('No fue posible subir la fotografía al almacenamiento privado.');
      }

      // Almacenamos el blob localmente en IndexedDB bajo recursoId + ancho para lectura offline inmediata.
      await guardarBlobMedio(recursoId, variante.ancho, variante.blob);

      variantesGuardadas.push({
        ancho: variante.ancho,
        alto: variante.alto,
        ruta,
        mime: variante.mime,
      });
    }

    const principal = variantesGuardadas[variantesGuardadas.length - 1];
    if (!principal) {
      throw new Error('No se generaron variantes válidas de la imagen.');
    }

    const { data, error } = await this.cliente
      .from('recursos_multimedia')
      .insert({
        id: recursoId,
        relacion_id: entrada.relacionId,
        propietario_id: entrada.propietarioId,
        tipo: 'imagen',
        ruta_almacenamiento: principal.ruta,
        mime: principal.mime ?? 'image/webp',
        ancho: entrada.anchoOriginal,
        alto: entrada.altoOriginal,
        blurhash: entrada.blurhash,
        variantes: variantesGuardadas as unknown as Json,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error('No fue posible registrar la fotografía en la base de datos.');
    }

    return mapearFilaARecurso(data);
  }

  async obtenerRecurso(recursoId: string): Promise<RecursoMultimedia | null> {
    if (!this.cliente) {
      return null;
    }

    const { data, error } = await this.cliente
      .from('recursos_multimedia')
      .select('*')
      .eq('id', recursoId)
      .is('eliminado_en', null)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return mapearFilaARecurso(data);
  }

  async descargarBlobOfflineSeguro(
    recurso: RecursoMultimedia,
    anchoPreferido = 1280,
  ): Promise<Blob | null> {
    const elegida =
      recurso.variantes.find((v) => v.ancho >= anchoPreferido) ??
      recurso.variantes[recurso.variantes.length - 1];
    const claveVariante = elegida?.ancho ?? 'principal';
    const ruta = elegida?.ruta ?? recurso.rutaAlmacenamiento;

    // 1. Primero buscamos en IndexedDB por recursoId + variante (independiente de URLs firmadas).
    const enCache = await obtenerBlobMedio(recurso.id, claveVariante);
    if (enCache) {
      return enCache;
    }

    if (!this.cliente) {
      return null;
    }

    // 2. Solo ante fallo de caché local solicitamos URL firmada temporal y guardamos el blob.
    const { data, error } = await this.cliente.storage
      .from(BUCKET_MEDIOS)
      .createSignedUrl(ruta, 120);

    if (error || !data?.signedUrl) {
      return null;
    }

    try {
      const respuesta = await fetch(data.signedUrl);
      if (!respuesta.ok) {
        return null;
      }
      const blob = await respuesta.blob();
      await guardarBlobMedio(recurso.id, claveVariante, blob);
      return blob;
    } catch {
      return null;
    }
  }
}
