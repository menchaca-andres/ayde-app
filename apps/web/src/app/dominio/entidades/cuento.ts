import type {
  BloqueCuento,
  EstadoCuento,
  TemaIdContrato,
  VarianteMultimedia,
} from '@ayde/contratos';

export interface RecursoMultimedia {
  readonly id: string;
  readonly relacionId: string;
  readonly propietarioId: string;
  readonly tipo: 'imagen' | 'modelo3d';
  readonly rutaAlmacenamiento: string;
  readonly mime: string;
  readonly ancho: number | null;
  readonly alto: number | null;
  readonly blurhash: string | null;
  readonly variantes: readonly VarianteMultimedia[];
  readonly creadoEn: string;
}

export interface CapituloCuento {
  readonly id: string;
  readonly cuentoId: string;
  readonly posicion: number;
  readonly titulo: string;
  readonly bloques: readonly BloqueCuento[];
  readonly actualizadoEn: string;
}

export interface Cuento {
  readonly id: string;
  readonly relacionId: string;
  readonly autorId: string;
  readonly titulo: string;
  readonly slug: string;
  readonly resumen: string | null;
  readonly portadaRecursoId: string | null;
  readonly temaId: TemaIdContrato;
  readonly estado: EstadoCuento;
  readonly publicadoEn: string | null;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
}
