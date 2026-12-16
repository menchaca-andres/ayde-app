import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ServicioScrollEscritorio } from './servicio-scroll-escritorio';

describe('ServicioScrollEscritorio', () => {
  it('permanece desactivado cuando el dispositivo es táctil (pointer: coarse)', () => {
    const matchMediaOriginal = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((consulta: string) => ({
      matches: consulta.includes('coarse'),
      media: consulta,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      TestBed.configureTestingModule({ providers: [ServicioScrollEscritorio] });
      const servicio = TestBed.inject(ServicioScrollEscritorio);
      expect(servicio.activo()).toBe(false);
    } finally {
      window.matchMedia = matchMediaOriginal;
    }
  });
});
