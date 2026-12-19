import type { TemaIdContrato, TipoHito } from '@ayde/contratos';

export interface Hito {
  readonly id: string;
  readonly relacionId: string;
  readonly tipo: TipoHito;
  readonly titulo: string;
  readonly descripcion: string | null;
  readonly umbralDias: number | null;
  readonly fechaObjetivo: string | null;
  readonly desbloqueadoEn: string | null;
  readonly icono: string;
  readonly fotoRecursoId?: string | null;
  readonly temaId: TemaIdContrato;
  readonly creadoEn: string;
}
