import { Injectable } from '@angular/core';
import type { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of, timer } from 'rxjs';
import { mergeMap } from 'rxjs/operators';

/**
 * Precarga módulos perezosos únicamente cuando el hilo principal queda libre
 * tras el primer pintado, evitando competir con el arranque inicial en móviles.
 */
@Injectable({ providedIn: 'root' })
export class EstrategiaPrecargaDiferida implements PreloadingStrategy {
  preload(_ruta: Route, cargar: () => Observable<unknown>): Observable<unknown> {
    if (typeof window === 'undefined') {
      return of(null);
    }

    return timer(1400).pipe(mergeMap(() => cargar()));
  }
}
