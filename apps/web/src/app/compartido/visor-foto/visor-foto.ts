import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { ServicioVisorFoto } from '../../nucleo/servicio-visor-foto';

let soportaTransicionDisplay: boolean | undefined;

function puedeTransicionarDisplay(): boolean {
  if (soportaTransicionDisplay !== undefined) {
    return soportaTransicionDisplay;
  }
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const sonda = document.createElement('div');
  sonda.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(sonda);
  getComputedStyle(sonda).display;
  sonda.style.display = 'none';
  soportaTransicionDisplay = getComputedStyle(sonda).display === 'block';
  sonda.remove();
  return soportaTransicionDisplay;
}

function soportaSalidaTopLayer(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.CSS?.supports?.('overlay', 'auto')) &&
    puedeTransicionarDisplay()
  );
}

@Component({
  selector: 'ayde-visor-foto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './visor-foto.html',
  styleUrl: './visor-foto.scss',
})
export class VisorFoto {
  protected readonly servicioVisor = inject(ServicioVisorFoto);
  private readonly dialogoRef = viewChild<ElementRef<HTMLDialogElement>>('dialogoFoto');

  constructor() {
    effect(() => {
      const foto = this.servicioVisor.fotoActiva();
      const dialogo = this.dialogoRef()?.nativeElement;
      if (!dialogo) {
        return;
      }

      if (foto) {
        dialogo.removeAttribute('data-closing');
        if (!dialogo.open && typeof dialogo.showModal === 'function') {
          dialogo.showModal();
        }
      } else if (dialogo.open) {
        void this.cerrarConAnimacion(dialogo);
      }
    });
  }

  protected solicitarCierre(): void {
    const dialogo = this.dialogoRef()?.nativeElement;
    if (dialogo?.open) {
      void this.cerrarConAnimacion(dialogo);
    } else {
      this.servicioVisor.cerrar();
    }
  }

  protected alCancelarNativo(evento: Event): void {
    const dialogo = this.dialogoRef()?.nativeElement;
    if (!dialogo) {
      return;
    }
    evento.preventDefault();
    void this.cerrarConAnimacion(dialogo);
  }

  protected alCerrarDialogo(): void {
    this.servicioVisor.cerrar();
  }

  protected alClicEnDialogo(evento: MouseEvent): void {
    // Fallback para navegadores sin closedby="any" (como Safari)
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const dialogo = this.dialogoRef()?.nativeElement;
    if (!dialogo || evento.target !== dialogo) {
      return;
    }
    const rect = dialogo.getBoundingClientRect();
    const dentroDelContenido =
      rect.top <= evento.clientY &&
      evento.clientY <= rect.top + rect.height &&
      rect.left <= evento.clientX &&
      evento.clientX <= rect.left + rect.width;

    if (!dentroDelContenido) {
      void this.cerrarConAnimacion(dialogo);
    }
  }

  private async cerrarConAnimacion(dialogo: HTMLDialogElement): Promise<void> {
    if (!dialogo.open) {
      this.servicioVisor.cerrar();
      return;
    }

    if (!soportaSalidaTopLayer() && typeof dialogo.getAnimations === 'function') {
      dialogo.setAttribute('data-closing', '');
      const animaciones = dialogo.getAnimations({ subtree: true });
      if (animaciones.length > 0) {
        await Promise.race([
          Promise.allSettled(animaciones.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 400)),
        ]);
      }
      if (!dialogo.hasAttribute('data-closing')) {
        return;
      }
      dialogo.removeAttribute('data-closing');
    }

    if (typeof dialogo.close === 'function') {
      dialogo.close();
    } else {
      this.servicioVisor.cerrar();
    }
  }
}
