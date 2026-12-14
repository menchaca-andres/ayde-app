export interface SignificadoLetra {
  readonly letra: 'A' | 'Y' | 'D' | 'E';
  readonly palabra: string;
  readonly dedicatoria: string;
}

export const SIGNIFICADOS_AYDE: readonly SignificadoLetra[] = [
  {
    letra: 'A',
    palabra: 'Alma',
    dedicatoria: 'El lugar sereno al que siempre quiero volver.',
  },
  {
    letra: 'Y',
    palabra: 'Tú y yo',
    dedicatoria: 'La palabra más pequeña y la que une toda nuestra historia.',
  },
  {
    letra: 'D',
    palabra: 'Dulzura',
    dedicatoria: 'Tu manera de volver especial incluso el día más simple.',
  },
  {
    letra: 'E',
    palabra: 'Eterno',
    dedicatoria: 'Cada recuerdo que elegimos seguir construyendo juntos.',
  },
];
