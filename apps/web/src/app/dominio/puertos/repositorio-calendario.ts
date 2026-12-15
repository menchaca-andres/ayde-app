import type {
  CategoriaEventoCalendario,
  EstadoRecordatorioEvento,
} from '@ayde/contratos';
import type { EventoCalendario } from '../entidades/evento-calendario';

export interface CrearEventoPersistido {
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
}

export interface ActualizarEventoPersistido {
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
}

export interface RepositorioCalendario {
  listarEventos(): Promise<readonly EventoCalendario[]>;
  crearEvento(datos: CrearEventoPersistido): Promise<EventoCalendario>;
  actualizarEvento(
    eventoId: string,
    datos: ActualizarEventoPersistido,
  ): Promise<EventoCalendario>;
  eliminarEvento(eventoId: string): Promise<void>;
  suscribirCambios(relacionId: string, alCambiar: () => void): () => void;
}
