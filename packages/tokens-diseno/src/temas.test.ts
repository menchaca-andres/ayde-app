import { describe, expect, it } from 'bun:test';
import { CALIDADES_GRAFICAS, TEMAS } from './temas';

describe('Tokens y temas de diseño', () => {
  it('define los tres temas principales en español neutro', () => {
    expect(Object.keys(TEMAS)).toEqual(['romantico', 'divertido', 'arcade']);
    expect(TEMAS.romantico.colorAcento).toBe('var(--rosa-tulipan)');
  });

  it('expone los tres niveles de calidad gráfica', () => {
    expect(CALIDADES_GRAFICAS).toEqual(['alta', 'media', 'baja']);
  });
});
