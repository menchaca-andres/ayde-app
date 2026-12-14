import type { ModoConteo } from '@ayde/contratos';

export interface ResumenContador {
  readonly relacionId: string;
  readonly fechaInicio: string;
  readonly fechaActualLocal: string;
  readonly zonaHoraria: string;
  readonly modoConteo: ModoConteo;
  readonly diasTotales: number;
  readonly anios: number;
  readonly meses: number;
  readonly diasRestantes: number;
  readonly proximoHitoDias: number;
  readonly proximoHitoTitulo: string;
  readonly porcentajeProgreso: number;
}
