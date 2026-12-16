export const CLAVE_BIENVENIDA_VISTA = 'ayde:bienvenida-vista:v1';

function obtenerAlmacen(): Storage | null {
  try {
    if (typeof window === 'undefined') {
      return null;
    }
    const almacen = window.localStorage;
    if (!almacen || typeof almacen.getItem !== 'function' || typeof almacen.setItem !== 'function') {
      return null;
    }
    return almacen;
  } catch {
    return null;
  }
}

export function leerAlmacenLocal(clave: string): string | null {
  try {
    return obtenerAlmacen()?.getItem(clave) ?? null;
  } catch {
    return null;
  }
}

export function guardarAlmacenLocal(clave: string, valor: string): void {
  try {
    obtenerAlmacen()?.setItem(clave, valor);
  } catch {
    // Ignorar en modo privado o si la cuota está llena.
  }
}

export function limpiarAlmacenLocal(): void {
  try {
    const almacen = obtenerAlmacen();
    if (almacen && typeof almacen.clear === 'function') {
      almacen.clear();
    }
  } catch {
    // Ignorar en entornos sin almacenamiento local.
  }
}
