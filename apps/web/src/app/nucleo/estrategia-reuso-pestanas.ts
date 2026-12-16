import { Injectable } from '@angular/core';
import type {
  ActivatedRouteSnapshot,
  DetachedRouteHandle,
  RouteReuseStrategy,
} from '@angular/router';

interface HandleConComponente {
  readonly componentRef?: { destroy: () => void };
}

/**
 * Conserva en memoria las 5 pestañas principales (Inicio, Contador, Mensajes,
 * Cuentos y Calendario) para que cambiar de pestaña sea instantáneo (0 ms),
 * sin destruir el DOM, sin recargar imágenes ni repetir consultas a Supabase.
 */
@Injectable({ providedIn: 'root' })
export class EstrategiaReusoPestanas implements RouteReuseStrategy {
  private readonly vistasGuardadas = new Map<string, DetachedRouteHandle>();
  private readonly scrollPorPestana = new Map<string, number>();

  shouldDetach(route: ActivatedRouteSnapshot): boolean {
    return this.obtenerClave(route) !== null;
  }

  store(route: ActivatedRouteSnapshot, handle: DetachedRouteHandle | null): void {
    const clave = this.obtenerClave(route);
    if (!clave) {
      return;
    }

    if (typeof window !== 'undefined') {
      this.scrollPorPestana.set(clave, window.scrollY);
    }

    if (handle) {
      this.vistasGuardadas.set(clave, handle);
    } else {
      this.vistasGuardadas.delete(clave);
    }
  }

  shouldAttach(route: ActivatedRouteSnapshot): boolean {
    const clave = this.obtenerClave(route);
    return clave !== null && this.vistasGuardadas.has(clave);
  }

  retrieve(route: ActivatedRouteSnapshot): DetachedRouteHandle | null {
    const clave = this.obtenerClave(route);
    if (!clave) {
      return null;
    }

    const handle = this.vistasGuardadas.get(clave) ?? null;
    if (handle && typeof window !== 'undefined') {
      const posicion = this.scrollPorPestana.get(clave) ?? 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: posicion, behavior: 'instant' });
      });
    }
    return handle;
  }

  shouldReuseRoute(
    future: ActivatedRouteSnapshot,
    curr: ActivatedRouteSnapshot,
  ): boolean {
    return future.routeConfig === curr.routeConfig;
  }

  limpiarCache(): void {
    for (const handle of this.vistasGuardadas.values()) {
      (handle as HandleConComponente).componentRef?.destroy();
    }
    this.vistasGuardadas.clear();
    this.scrollPorPestana.clear();
  }

  private obtenerClave(route: ActivatedRouteSnapshot): string | null {
    const config = route.routeConfig;
    if (!config || config.children) {
      return null;
    }
    const clave = config.data?.['reutilizarPestana'];
    return typeof clave === 'string' && clave.length > 0 ? clave : null;
  }
}
