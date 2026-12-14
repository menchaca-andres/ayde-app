import type { NivelCalidadGrafica } from '@ayde/tokens-diseno';
import type * as THREE from 'three';

export type IdentificadorEscena = 'bienvenida-ayde' | 'cielo-nocturno';

export interface ContextoEscena {
  readonly escena: THREE.Scene;
  readonly camara: THREE.PerspectiveCamera;
  readonly calidad: Exclude<NivelCalidadGrafica, 'baja'>;
}

export interface EscenaBase {
  iniciar(contexto: ContextoEscena): Promise<void> | void;
  actualizar(deltaSegundos: number): void;
  redimensionar(ancho: number, alto: number): void;
  reaccionarToque?(xNormalizado: number, yNormalizado: number): void;
  liberar(): void;
}

export type CargadorEscena = () => Promise<{ crearEscena: () => EscenaBase }>;

export const REGISTRO_ESCENAS: Record<IdentificadorEscena, CargadorEscena> = {
  'cielo-nocturno': () =>
    import('./escenas/escena-cielo-nocturno').then((m) => ({
      crearEscena: m.crearEscenaCieloNocturno,
    })),
  'bienvenida-ayde': () =>
    import('./escenas/escena-bienvenida-ayde').then((m) => ({
      crearEscena: m.crearEscenaBienvenidaAyde,
    })),
};
