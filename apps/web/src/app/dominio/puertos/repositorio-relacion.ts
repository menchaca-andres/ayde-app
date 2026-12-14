import type { Perfil } from '../entidades/perfil';
import type { Relacion } from '../entidades/relacion';

export interface RepositorioRelacion {
  obtenerPerfilActual(): Promise<Perfil | null>;
  obtenerRelacionActual(): Promise<Relacion | null>;
}
