import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ServicioActualizacionPwa } from './nucleo/servicio-actualizacion-pwa';
import { ServicioTema } from './temas/servicio-tema';

@Component({
  selector: 'ayde-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (actualizacionPwa.hayVersionNueva()) {
      <aside class="aviso-actualizacion" role="status" aria-live="polite">
        <span>Hay una versión nueva disponible.</span>
        <button type="button" (click)="actualizacionPwa.aplicarActualizacion()">
          Actualizar
        </button>
      </aside>
    }

    <router-outlet />
  `,
  styles: `
    .aviso-actualizacion {
      position: fixed;
      inset-block-end: 1rem;
      inset-inline: 1rem;
      z-index: 50;
      max-width: 28rem;
      margin-inline: auto;
      padding: 0.75rem 1rem;
      border-radius: var(--radio-md);
      background: var(--azul-profundo);
      border: 1px solid var(--borde-vidrio);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.4);
    }

    .aviso-actualizacion button {
      min-height: var(--area-tactil-minima);
      padding: 0 0.9rem;
      border: 0;
      border-radius: var(--radio-sm);
      background: var(--azul-cielo);
      color: var(--azul-noche);
      font-weight: 600;
      cursor: pointer;
    }
  `,
})
export class App {
  protected readonly actualizacionPwa = inject(ServicioActualizacionPwa);
  // Inicializa el servicio de tema y calidad gráfica desde el arranque.
  protected readonly servicioTema = inject(ServicioTema);
}
