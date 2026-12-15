import type { CrearCuentoEntrada, GuardarCapituloEntrada } from '@ayde/contratos';
import type { CapituloCuento, Cuento } from '../entidades/cuento';

export interface RepositorioCuentos {
  listarCuentos(): Promise<readonly Cuento[]>;
  listarCapitulos(cuentoId: string): Promise<readonly CapituloCuento[]>;
  crearCuento(relacionId: string, autorId: string, entrada: CrearCuentoEntrada): Promise<Cuento>;
  actualizarPortada(cuentoId: string, portadaRecursoId: string): Promise<void>;
  guardarCapitulo(
    cuentoId: string,
    entrada: GuardarCapituloEntrada,
    capituloId?: string,
  ): Promise<CapituloCuento>;
  publicarCuento(cuentoId: string): Promise<Cuento>;
  suscribirCambios(relacionId: string, alCambiar: () => void): () => void;
}
