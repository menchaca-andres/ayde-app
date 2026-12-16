import type { RecursoMultimedia } from '../entidades/cuento';

export interface VarianteSubida {
  readonly ancho: number;
  readonly alto: number;
  readonly mime: string;
  readonly blob: Blob;
}

export interface EntradaSubidaImagen {
  readonly relacionId: string;
  readonly propietarioId: string;
  readonly anchoOriginal: number;
  readonly altoOriginal: number;
  readonly blurhash: string;
  readonly variantes: readonly VarianteSubida[];
}

export interface RepositorioMultimedia {
  subirImagenConVariantes(entrada: EntradaSubidaImagen): Promise<RecursoMultimedia>;
  obtenerRecurso(recursoId: string): Promise<RecursoMultimedia | null>;
  descargarBlobOfflineSeguro(recurso: RecursoMultimedia, anchoPreferido?: number): Promise<Blob | null>;
}
