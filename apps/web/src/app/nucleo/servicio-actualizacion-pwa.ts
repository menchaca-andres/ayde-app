import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

@Injectable({ providedIn: 'root' })
export class ServicioActualizacionPwa {
  private readonly actualizadorSw = inject(SwUpdate, { optional: true });
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoVersionNueva = signal(false);
  readonly hayVersionNueva = this.estadoVersionNueva.asReadonly();

  constructor() {
    if (!this.actualizadorSw?.isEnabled) {
      return;
    }

    const suscripcion = this.actualizadorSw.versionUpdates.subscribe((evento) => {
      if (evento.type === 'VERSION_READY') {
        this.estadoVersionNueva.set(true);
      }
    });

    this.referenciaDestruccion.onDestroy(() => suscripcion.unsubscribe());
  }

  async aplicarActualizacion(): Promise<void> {
    if (!this.actualizadorSw?.isEnabled) {
      return;
    }
    await this.actualizadorSw.activateUpdate();
    window.location.reload();
  }
}
