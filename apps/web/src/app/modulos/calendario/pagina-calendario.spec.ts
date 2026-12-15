import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import type { EventoCalendario } from '../../dominio/entidades/evento-calendario';
import { expandirEventosEnRango, obtenerFechaIsoEnZona, sumarDiasFechaPura } from '../../dominio/servicios/calculadora-calendario';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioCalendario } from '../../nucleo/servicio-calendario';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioNotificacionesPush } from '../../nucleo/servicio-notificaciones-push';
import { PaginaCalendario } from './pagina-calendario';

describe('PaginaCalendario', () => {
  it('muestra la cuadrícula mensual, las Misiones para Dos y permite alternar a Semana y Agenda', async () => {
    const hoyIso = obtenerFechaIsoEnZona(new Date(), 'UTC');
    const eventoPrueba: EventoCalendario = {
      id: 'evt-1',
      relacionId: 'rel-1',
      creadoPor: 'usr-1',
      titulo: 'Cena Romántica',
      descripcion: 'Mesa junto a la ventana',
      todoElDia: true,
      fecha: hoyIso,
      iniciaEn: null,
      terminaEn: null,
      zonaHoraria: 'UTC',
      rrule: null,
      minutosRecordatorio: 30,
      proximoRecordatorioEn: null,
      estadoRecordatorio: 'pendiente',
      categoria: 'cita',
      creadoEn: '2026-12-15T00:00:00Z',
      actualizadoEn: '2026-12-15T00:00:00Z',
    };

    const ocurrencias = expandirEventosEnRango(
      [eventoPrueba],
      hoyIso,
      sumarDiasFechaPura(hoyIso, 90),
      'UTC',
    );

    TestBed.configureTestingModule({
      imports: [PaginaCalendario],
      providers: [
        provideRouter([]),
        {
          provide: ServicioEscenario,
          useValue: { activarEscena: vi.fn(), restaurarEscenaPreferida: vi.fn() },
        },
        { provide: ServicioContadorHitos, useValue: { cargar: vi.fn().mockResolvedValue(undefined) } },
        {
          provide: ServicioNotificacionesPush,
          useValue: {
            estaActivado: signal(true),
            verificarEstado: vi.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ServicioCalendario,
          useValue: {
            zonaLocal: 'UTC',
            eventos: signal([eventoPrueba]),
            proximasOcurrencias: signal(ocurrencias),
            cargando: signal(false),
            guardando: signal(false),
            error: signal(null),
            cargar: vi.fn().mockResolvedValue(undefined),
            crearEvento: vi.fn(),
            actualizarEvento: vi.fn(),
            eliminarEvento: vi.fn(),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(PaginaCalendario);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.textContent).toContain('Misiones para Dos');
    expect(raiz.textContent).toContain('Cena Romántica');
    expect(raiz.textContent).toContain('Recordatorio Push');
    expect(raiz.querySelectorAll('.celda-mes').length).toBe(42);

    const botones = Array.from(raiz.querySelectorAll('button'));
    botones.find((b) => b.textContent?.trim() === 'Agenda')?.click();
    fixture.detectChanges();
    expect(raiz.querySelector('.lista-agenda')?.textContent).toContain('Cena Romántica');
  });
});
