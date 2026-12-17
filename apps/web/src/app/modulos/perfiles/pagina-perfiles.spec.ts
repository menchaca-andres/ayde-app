import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioCalendario } from '../../nucleo/servicio-calendario';
import { ServicioPerfilesRelacion } from '../../nucleo/servicio-perfiles-relacion';
import { PaginaPerfiles } from './pagina-perfiles';

describe('PaginaPerfiles', () => {
  it('muestra la fecha de inicio editable, perfiles, bloque de personalización y cerrar sesión', async () => {
    const actualizarRelacion = vi.fn().mockResolvedValue(true);
    const establecerEscenaPreferida = vi.fn();

    TestBed.configureTestingModule({
      imports: [PaginaPerfiles],
      providers: [
        provideRouter([]),
        {
          provide: ServicioEscenario,
          useValue: {
            restaurarEscenaPreferida: vi.fn(),
            escenaActiva: signal('cielo-nocturno'),
            establecerEscenaPreferida,
          },
        },
        { provide: ServicioCalendario, useValue: { crearEvento: vi.fn() } },
        { provide: ServicioAutenticacion, useValue: { cerrarSesion: vi.fn().mockResolvedValue(undefined) } },
        {
          provide: ServicioPerfilesRelacion,
          useValue: {
            perfilPropio: signal({
              id: 'u-1',
              relacionId: 'rel-1',
              nombreVisible: 'Andrés',
              zonaHoraria: 'America/La_Paz',
              avatarRecursoId: null,
              fechaNacimiento: '1999-05-18',
            }),
            perfilPareja: signal({
              id: 'u-2',
              relacionId: 'rel-1',
              nombreVisible: 'Ayde',
              zonaHoraria: 'America/La_Paz',
              avatarRecursoId: null,
              fechaNacimiento: '2000-09-24',
            }),
            relacion: signal({
              id: 'rel-1',
              fechaInicio: '2025-02-14',
              modoConteo: 'dia_1',
            }),
            urlsAvatar: signal({}),
            guardando: signal(false),
            subiendoFoto: signal(false),
            error: signal(null),
            cargar: vi.fn().mockResolvedValue(undefined),
            guardarPerfilPropio: vi.fn().mockResolvedValue(true),
            subirFotoPerfil: vi.fn().mockResolvedValue(true),
            actualizarRelacion,
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(PaginaPerfiles);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const elemento = fixture.nativeElement as HTMLElement;
    const texto = elemento.textContent ?? '';
    expect(texto).toContain('Nuestros Perfiles y Relación');
    expect(texto).toContain('Ayde');
    expect(texto).toContain('Guardar cumpleaños en Calendario');
    expect(texto).toContain('Personalización');
    expect(texto).toContain('Cerrar sesión');

    const botones = Array.from(elemento.querySelectorAll('button'));
    botones.find((b) => b.textContent?.trim() === 'Arcade')?.click();
    fixture.detectChanges();
    expect(document.documentElement.dataset['tema']).toBe('arcade');

    botones.find((b) => b.textContent?.trim() === 'Tulipanes')?.click();
    fixture.detectChanges();
    expect(establecerEscenaPreferida).toHaveBeenCalledWith('tulipanes');
  });
});
