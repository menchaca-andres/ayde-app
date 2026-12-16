import type { CrearMensajeEntrada } from '@ayde/contratos';
import type { Mensaje } from '../entidades/mensaje';

export interface RepositorioMensajes {
  listarMensajes(): Promise<readonly Mensaje[]>;
  programarMensaje(entrada: CrearMensajeEntrada): Promise<Mensaje>;
  marcarLeido(mensajeId: string): Promise<Mensaje>;
  eliminarMensaje(mensajeId: string): Promise<void>;
  suscribirCambios(relacionId: string, alCambiar: () => void): () => void;
}
