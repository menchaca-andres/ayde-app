import type { CredencialesAcceso } from '@ayde/contratos';
import type { UsuarioAutenticado } from '../entidades/usuario-autenticado';

export interface ResultadoAcceso {
  readonly usuario: UsuarioAutenticado | null;
  readonly error: string | null;
}

export interface RepositorioAutenticacion {
  iniciarSesion(credenciales: CredencialesAcceso): Promise<ResultadoAcceso>;
  cerrarSesion(): Promise<void>;
  obtenerUsuarioActual(): Promise<UsuarioAutenticado | null>;
  suscribirCambiosSesion(alCambiar: (usuario: UsuarioAutenticado | null) => void): () => void;
}
