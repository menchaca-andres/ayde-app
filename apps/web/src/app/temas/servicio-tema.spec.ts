import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ServicioTema } from './servicio-tema';

describe('ServicioTema', () => {
  it('inyecta fuentes bajo demanda al cambiar de tema y desbloquea Modo Kuromi con 5 toques', () => {
    TestBed.configureTestingModule({
      providers: [ServicioTema],
    });

    const servicio = TestBed.inject(ServicioTema);
    const doc = TestBed.inject(DOCUMENT);

    servicio.establecerTema('divertido');
    TestBed.flushEffects();
    expect(doc.documentElement.dataset['tema']).toBe('divertido');
    expect(doc.getElementById('ayde-fuente-tema-divertido')).not.toBeNull();

    expect(servicio.modoKuromi()).toBe(false);
    for (let i = 0; i < 5; i++) {
      servicio.registrarToqueSecreto();
    }
    TestBed.flushEffects();

    expect(servicio.modoKuromi()).toBe(true);
    expect(doc.documentElement.dataset['modoKuromi']).toBe('activo');
    expect(servicio.avisoEasterEgg()).toContain('Modo Kuromi');
  });
});
