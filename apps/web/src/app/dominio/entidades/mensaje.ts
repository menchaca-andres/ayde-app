import type { EstadoMensaje, TipoMensaje } from '@ayde/contratos';

export interface Mensaje {
  readonly id: string;
  readonly relacionId: string;
  readonly remitenteId: string;
  readonly destinatarioId: string;
  readonly tipo: TipoMensaje;
  readonly titulo: string | null;
  readonly cuerpo: string;
  readonly imagenRecursoId?: string | null;
  readonly ocultarVistaPrevia: boolean;
  readonly programadoEn: string;
  readonly recurrencia: string | null;
  readonly estado: EstadoMensaje;
  readonly intentos: number;
  readonly enviadoEn: string | null;
  readonly leidoEn: string | null;
  readonly creadoEn: string;
}
