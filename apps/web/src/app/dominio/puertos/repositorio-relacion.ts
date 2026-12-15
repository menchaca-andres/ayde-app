import type { ModoConteo } from '@ayde/contratos';
import type { Perfil } from '../entidades/perfil';
import type { Relacion } from '../entidades/relacion';

export interface DatosActualizarPerfil {
  readonly nombreVisible?: string;
  readonly fechaNacimiento?: string | null;
  readonly zonaHoraria?: string;
  readonly avatarRecursoId?: string | null;
}

export interface RepositorioRelacion {
  obtenerPerfilActual(): Promise<Perfil | null>;
  listarPerfilesRelacion(): Promise<readonly Perfil[]>;
  obtenerRelacionActual(): Promise<Relacion | null>;
  actualizarPerfilPropio(datos: DatosActualizarPerfil): Promise<Perfil>;
  actualizarRelacion(fechaInicio: string, modoConteo: ModoConteo): Promise<Relacion>;
  suscribirCambios(relacionId: string, alCambiar: () => void): () => void;
}
