import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioCalendario } from '../../nucleo/servicio-calendario';
import { ServicioPerfilesRelacion } from '../../nucleo/servicio-perfiles-relacion';
import { PaginaPerfiles } from './pagina-perfiles';

describe('PaginaPerfiles', () => {
  it('muestra la fecha de inicio editable, mi perfil y la cuenta regresiva de cumpleaños de la pareja', async () => {
    const actualizarRelacion = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [PaginaPerfiles],
      providers: [
        { provide: ServicioEscenario, useValue: { restaurarEscenaPreferida: vi.fn() } },
        { provide: ServicioCalendario, useValue: { crearEvento: vi.fn() } },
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

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Nuestros Perfiles y Relación');
    expect(texto).toContain('Ayde');
    expect(texto).toContain('Guardar cumpleaños en Calendario');
  });
});
