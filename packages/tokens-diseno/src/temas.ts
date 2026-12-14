export type IdentificadorTema = 'romantico' | 'divertido' | 'arcade';

export interface DefinicionTema {
  readonly id: IdentificadorTema;
  readonly nombre: string;
  readonly fuenteTitulo: string;
  readonly fuenteCuerpo: string;
  readonly colorAcento: string;
}

export const TEMAS: Record<IdentificadorTema, DefinicionTema> = {
  romantico: {
    id: 'romantico',
    nombre: 'Romántico',
    fuenteTitulo: '"Great Vibes", Georgia, serif',
    fuenteCuerpo: '"Cormorant Garamond", Georgia, serif',
    colorAcento: 'var(--rosa-tulipan)',
  },
  divertido: {
    id: 'divertido',
    nombre: 'Divertido',
    fuenteTitulo: '"Fredoka", var(--fuente-ui)',
    fuenteCuerpo: 'var(--fuente-ui)',
    colorAcento: 'var(--kuromi)',
  },
  arcade: {
    id: 'arcade',
    nombre: 'Arcade',
    fuenteTitulo: '"Press Start 2P", monospace',
    fuenteCuerpo: 'var(--fuente-ui)',
    colorAcento: 'var(--azul-cielo)',
  },
};

export const CALIDADES_GRAFICAS = ['alta', 'media', 'baja'] as const;
export type NivelCalidadGrafica = (typeof CALIDADES_GRAFICAS)[number];
