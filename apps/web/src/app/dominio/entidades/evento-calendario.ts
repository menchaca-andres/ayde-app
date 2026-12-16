import type {
  CategoriaEventoCalendario,
  EstadoRecordatorioEvento,
} from '@ayde/contratos';

export interface EventoCalendario {
  readonly id: string;
  readonly relacionId: string;
  readonly creadoPor: string;
  readonly titulo: string;
  readonly descripcion: string;
  readonly todoElDia: boolean;
  readonly fecha: string | null;
  readonly iniciaEn: string | null;
  readonly terminaEn: string | null;
  readonly zonaHoraria: string;
  readonly rrule: string | null;
  readonly minutosRecordatorio: number | null;
  readonly proximoRecordatorioEn: string | null;
  readonly estadoRecordatorio: EstadoRecordatorioEvento;
  readonly categoria: CategoriaEventoCalendario;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
}

export interface OcurrenciaCalendario {
  readonly clave: string;
  readonly evento: EventoCalendario;
  readonly fechaIso: string;
  readonly iniciaEnUtc: string | null;
  readonly terminaEnUtc: string | null;
  readonly esRecurrente: boolean;
}
