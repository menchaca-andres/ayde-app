import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { REPOSITORIO_MULTIMEDIA } from '../../dominio/tokens-inyeccion';
import { CLIENTE_SUPABASE } from '../../nucleo/cliente-supabase';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioMensajes } from '../../nucleo/servicio-mensajes';
import { ServicioPerfilesRelacion } from '../../nucleo/servicio-perfiles-relacion';
import { PaginaPizarra } from './pagina-pizarra';

describe('PaginaPizarra', () => {
  it('muestra el lienzo compartido, paleta de colores y botón para enviar dibujito', () => {
    TestBed.configureTestingModule({
      imports: [PaginaPizarra],
      providers: [
        provideRouter([]),
        { provide: CLIENTE_SUPABASE, useValue: null },
        {
          provide: REPOSITORIO_MULTIMEDIA,
          useValue: {
            subirImagenConVariantes: vi.fn(),
            obtenerRecurso: vi.fn(),
            descargarBlobOfflineSeguro: vi.fn(),
          },
        },
        {
          provide: ServicioAutenticacion,
          useValue: { usuarioActual: signal({ id: 'u-1', correo: 'el@ejemplo.ayde' }) },
        },
        {
          provide: ServicioPerfilesRelacion,
          useValue: {
            relacion: signal({ id: 'rel-1', fechaInicio: '2025-02-14', modoConteo: 'dia_1' }),
            cargar: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ServicioContadorHitos,
          useValue: {
            resumen: signal({ relacionId: 'rel-1' }),
            cargar: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ServicioMensajes,
          useValue: {
            enviarMensaje: vi.fn().mockResolvedValue(null),
            error: signal(null),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(PaginaPizarra);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Pizarra para Dos');
    expect(el.querySelector('canvas.lienzo-dibujo')).not.toBeNull();
    expect(el.querySelectorAll('.boton-color').length).toBe(6);
    expect(el.textContent).toContain('Enviar dibujito');
  });
});
