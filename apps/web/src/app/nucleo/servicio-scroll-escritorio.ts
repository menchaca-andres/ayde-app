import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/**
 * Aplica inercia suave de rueda únicamente en escritorio con puntero fino
 * (`@media (pointer: fine)` y sin `prefers-reduced-motion: reduce`).
 * En dispositivos táctiles (iOS/Android) jamás intercepta el scroll nativo del sistema.
 */
@Injectable({ providedIn: 'root' })
export class ServicioScrollEscritorio {
  private readonly referenciaDestruccion = inject(DestroyRef);
  private readonly estadoActivo = signal(false);
  readonly activo = this.estadoActivo.asReadonly();

  private objetivoY = 0;
  private animando = false;
  private idFrame = 0;

  private readonly alRueda = (evento: WheelEvent): void => {
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey) {
      return;
    }
    if (this.estaDentroDeContenedorDesplazable(evento.target as HTMLElement | null)) {
      return;
    }

    evento.preventDefault();
    const maximoScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    );

    if (!this.animando) {
      this.objetivoY = window.scrollY;
    }

    const deltaNormalizado =
      evento.deltaMode === 1 ? evento.deltaY * 32 : evento.deltaY;
    this.objetivoY = Math.min(maximoScroll, Math.max(0, this.objetivoY + deltaNormalizado));

    if (!this.animando) {
      this.animando = true;
      this.idFrame = requestAnimationFrame(this.pasoAnimacion);
    }
  };

  private readonly pasoAnimacion = (): void => {
    const actual = window.scrollY;
    const diferencia = this.objetivoY - actual;

    if (Math.abs(diferencia) < 0.75) {
      window.scrollTo({ top: this.objetivoY, behavior: 'instant' });
      this.animando = false;
      this.idFrame = 0;
      return;
    }

    window.scrollTo({ top: actual + diferencia * 0.16, behavior: 'instant' });
    this.idFrame = requestAnimationFrame(this.pasoAnimacion);
  };

  constructor() {
    if (!this.debeActivarse()) {
      return;
    }

    this.estadoActivo.set(true);
    window.addEventListener('wheel', this.alRueda, { passive: false });
    this.referenciaDestruccion.onDestroy(() => {
      window.removeEventListener('wheel', this.alRueda);
      if (this.idFrame) {
        cancelAnimationFrame(this.idFrame);
      }
      this.animando = false;
    });
  }

  private debeActivarse(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    const punteroFino = window.matchMedia('(pointer: fine)').matches;
    const sinReduccion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return punteroFino && sinReduccion;
  }

  private estaDentroDeContenedorDesplazable(elemento: HTMLElement | null): boolean {
    let cursor = elemento;
    while (cursor && cursor !== document.body) {
      if (cursor.tagName === 'DIALOG' || cursor.tagName === 'TEXTAREA') {
        return true;
      }
      const estilo = window.getComputedStyle(cursor);
      const desplazableY =
        (estilo.overflowY === 'auto' || estilo.overflowY === 'scroll') &&
        cursor.scrollHeight > cursor.clientHeight + 2;
      if (desplazableY) {
        return true;
      }
      cursor = cursor.parentElement;
    }
    return false;
  }
}
