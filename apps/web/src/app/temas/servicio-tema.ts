import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import {
  TEMAS,
  type IdentificadorTema,
  type NivelCalidadGrafica,
} from '@ayde/tokens-diseno';

@Injectable({ providedIn: 'root' })
export class ServicioTema {
  private readonly documento = inject(DOCUMENT);

  private readonly estadoTema = signal<IdentificadorTema>('romantico');
  private readonly estadoCalidad = signal<NivelCalidadGrafica>(this.detectarCalidadInicial());

  readonly temaActivo = this.estadoTema.asReadonly();
  readonly calidadGrafica = this.estadoCalidad.asReadonly();

  constructor() {
    effect(() => {
      const definicion = TEMAS[this.estadoTema()];
      const raiz = this.documento.documentElement;
      raiz.style.setProperty('--color-acento', definicion.colorAcento);
      raiz.dataset['calidadGrafica'] = this.estadoCalidad();
    });
  }

  establecerTema(tema: IdentificadorTema): void {
    this.estadoTema.set(tema);
  }

  establecerCalidadGrafica(calidad: NivelCalidadGrafica): void {
    this.estadoCalidad.set(calidad);
  }

  private detectarCalidadInicial(): NivelCalidadGrafica {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return 'media';
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'baja';
    }
    const nucleos = navigator.hardwareConcurrency ?? 4;
    return nucleos >= 6 ? 'alta' : 'media';
  }
}
