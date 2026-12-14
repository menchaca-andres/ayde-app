import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TarjetaVidrio } from '../../compartido/tarjeta-vidrio/tarjeta-vidrio';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';

interface ModuloResumen {
  readonly titulo: string;
  readonly descripcion: string;
  readonly estado: string;
}

@Component({
  selector: 'ayde-pagina-inicio',
  imports: [TarjetaVidrio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="contenedor-inicio">
      <header class="barra-superior">
        <div>
          <p class="saludo">Bienvenida a</p>
          <h1 class="marca">AYDE</h1>
        </div>
        <button type="button" class="boton-salir" (click)="cerrarSesion()">
          Cerrar sesión
        </button>
      </header>

      <section class="cuadricula-modulos" aria-label="Módulos de AYDE">
        @for (modulo of modulos; track modulo.titulo) {
          <ayde-tarjeta-vidrio>
            <span class="etiqueta-fase">{{ modulo.estado }}</span>
            <h2 class="titulo-modulo">{{ modulo.titulo }}</h2>
            <p class="descripcion-modulo">{{ modulo.descripcion }}</p>
          </ayde-tarjeta-vidrio>
        }
      </section>
    </main>
  `,
  styles: `
    .contenedor-inicio {
      max-width: 56rem;
      margin-inline: auto;
      padding: 1.5rem;
      display: grid;
      gap: 1.5rem;
    }

    .barra-superior {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }

    .saludo {
      margin: 0;
      font-size: 0.85rem;
      color: var(--texto-atenuado);
    }

    .marca {
      margin: 0;
      letter-spacing: 0.12em;
      font-size: 1.75rem;
    }

    .boton-salir {
      min-height: var(--area-tactil-minima);
      padding: 0 1rem;
      border-radius: var(--radio-sm);
      border: 1px solid var(--borde-vidrio);
      background: transparent;
      cursor: pointer;
    }

    .cuadricula-modulos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
      gap: 1rem;
    }

    .etiqueta-fase {
      display: inline-block;
      font-size: 0.75rem;
      color: var(--azul-cielo);
      margin-bottom: 0.35rem;
    }

    .titulo-modulo {
      margin: 0 0 0.4rem;
      font-size: 1.15rem;
    }

    .descripcion-modulo {
      margin: 0;
      font-size: 0.92rem;
      color: var(--texto-secundario);
      line-height: 1.45;
    }
  `,
})
export class PaginaInicio {
  private readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly enrutador = inject(Router);

  protected readonly modulos: readonly ModuloResumen[] = [
    {
      titulo: 'Contador e hitos',
      descripcion: 'Días juntos, logros especiales y bienvenida AYDE.',
      estado: 'Fase 1',
    },
    {
      titulo: 'Mensajitos',
      descripcion: 'Notas instantáneas, programadas y recurrentes con notificación push.',
      estado: 'Fase 2',
    },
    {
      titulo: 'Cuentos',
      descripcion: 'Historias ilustradas con escenas 3D y lectura offline.',
      estado: 'Fase 3',
    },
    {
      titulo: 'Calendario compartido',
      descripcion: 'Citas, fechas especiales y recordatorios sincronizados.',
      estado: 'Fase 4',
    },
  ];

  protected async cerrarSesion(): Promise<void> {
    await this.servicioAutenticacion.cerrarSesion();
    await this.enrutador.navigateByUrl('/acceso');
  }
}
