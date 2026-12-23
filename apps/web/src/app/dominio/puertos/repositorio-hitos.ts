import type { ActualizarHitoEntrada, CrearHitoEntrada } from '@ayde/contratos';
import type { Hito } from '../entidades/hito';
import type { ResumenContador } from '../entidades/resumen-contador';

export interface RepositorioHitos {
  obtenerResumenContador(zonaHoraria: string): Promise<ResumenContador | null>;
  listarHitos(): Promise<readonly Hito[]>;
  crearHitoPersonalizado(relacionId: string, entrada: CrearHitoEntrada): Promise<Hito>;
  actualizarHito?(hitoId: string, entrada: ActualizarHitoEntrada): Promise<Hito>;
  actualizarFotoHito?(hitoId: string, fotoRecursoId: string | null): Promise<Hito>;
  suscribirCambios(relacionId: string, alCambiar: () => void): () => void;
}
