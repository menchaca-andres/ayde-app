import { Injectable, signal } from '@angular/core';

export interface FotoVisor {
  readonly url: string;
  readonly titulo: string;
  readonly subtitulo?: string | null;
}

@Injectable({ providedIn: 'root' })
export class ServicioVisorFoto {
  readonly fotoActiva = signal<FotoVisor | null>(null);

  abrir(foto: FotoVisor): void {
    this.fotoActiva.set(foto);
  }

  cerrar(): void {
    this.fotoActiva.set(null);
  }
}
