import type { ModoConteo } from '@ayde/contratos';

export interface Relacion {
  readonly id: string;
  readonly fechaInicio: string;
  readonly modoConteo: ModoConteo;
}
