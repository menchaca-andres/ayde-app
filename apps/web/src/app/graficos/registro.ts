/**
 * Contrato base para las escenas 3D que se cargarán de forma diferida en Fase 1+.
 */
export interface EscenaBase {
  iniciar(): Promise<void> | void;
  actualizar(deltaSegundos: number): void;
  redimensionar(ancho: number, alto: number): void;
  liberar(): void;
}

export type IdentificadorEscena = 'bienvenida-ayde' | 'faroles' | 'tulipanes' | 'cielo-nocturno';

export type CargadorEscena = () => Promise<{ crearEscena: () => EscenaBase }>;

export const REGISTRO_ESCENAS: Partial<Record<IdentificadorEscena, CargadorEscena>> = {};
