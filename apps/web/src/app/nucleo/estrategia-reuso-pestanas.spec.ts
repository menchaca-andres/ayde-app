import type { ActivatedRouteSnapshot, DetachedRouteHandle } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { EstrategiaReusoPestanas } from './estrategia-reuso-pestanas';

function crearSnapshot(
  clave?: string,
  conHijos = false,
): ActivatedRouteSnapshot {
  return {
    routeConfig: {
      path: clave ?? '',
      data: clave ? { reutilizarPestana: clave } : undefined,
      children: conHijos ? [] : undefined,
    },
  } as unknown as ActivatedRouteSnapshot;
}

describe('EstrategiaReusoPestanas', () => {
  it('almacena y recupera vistas de pestañas hoja y las destruye al limpiarCache', () => {
    const estrategia = new EstrategiaReusoPestanas();
    const rutaCuentos = crearSnapshot('cuentos');
    const rutaContenedor = crearSnapshot('contenedor', true);
    const destruir = vi.fn();
    const handle = { componentRef: { destroy: destruir } } as unknown as DetachedRouteHandle;

    expect(estrategia.shouldDetach(rutaContenedor)).toBe(false);
    expect(estrategia.shouldDetach(rutaCuentos)).toBe(true);
    expect(estrategia.shouldAttach(rutaCuentos)).toBe(false);

    estrategia.store(rutaCuentos, handle);
    expect(estrategia.shouldAttach(rutaCuentos)).toBe(true);
    expect(estrategia.retrieve(rutaCuentos)).toBe(handle);

    estrategia.limpiarCache();
    expect(destruir).toHaveBeenCalledTimes(1);
    expect(estrategia.shouldAttach(rutaCuentos)).toBe(false);
  });
});
