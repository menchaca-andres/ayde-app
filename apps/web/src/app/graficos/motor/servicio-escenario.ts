import { Injectable, signal } from '@angular/core';
import type { IdentificadorEscena } from '../registro';

export interface EventoToqueEscenario {
  readonly secuencia: number;
  readonly xNormalizado: number;
  readonly yNormalizado: number;
}

@Injectable({ providedIn: 'root' })
export class ServicioEscenario {
  private readonly estadoEscena = signal<IdentificadorEscena | null>('cielo-nocturno');
  private readonly estadoToque = signal<EventoToqueEscenario | null>(null);
  private secuencia = 0;

  readonly escenaActiva = this.estadoEscena.asReadonly();
  readonly ultimoToque = this.estadoToque.asReadonly();

  activarEscena(id: IdentificadorEscena): void {
    this.estadoEscena.set(id);
  }

  desactivarEscena(): void {
    this.estadoEscena.set(null);
  }

  emitirToque(xNormalizado: number, yNormalizado: number): void {
    this.secuencia += 1;
    this.estadoToque.set({
      secuencia: this.secuencia,
      xNormalizado: Math.min(1, Math.max(0, xNormalizado)),
      yNormalizado: Math.min(1, Math.max(0, yNormalizado)),
    });
  }
}
