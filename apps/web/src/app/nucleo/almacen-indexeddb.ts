import { guardarAlmacenLocal, leerAlmacenLocal } from './almacen-local';

const NOMBRE_BD = 'ayde-cache-local';
const VERSION_BD = 1;
const ALMACEN_INSTANTANEAS = 'instantaneas';

function abrirBaseDatos(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolver) => {
    try {
      const solicitud = indexedDB.open(NOMBRE_BD, VERSION_BD);
      solicitud.onupgradeneeded = () => {
        const bd = solicitud.result;
        if (!bd.objectStoreNames.contains(ALMACEN_INSTANTANEAS)) {
          bd.createObjectStore(ALMACEN_INSTANTANEAS);
        }
      };
      solicitud.onsuccess = () => resolver(solicitud.result);
      solicitud.onerror = () => resolver(null);
    } catch {
      resolver(null);
    }
  });
}

export async function leerInstantaneaIdb<T>(clave: string): Promise<T | null> {
  const bd = await abrirBaseDatos();
  if (!bd) {
    const texto = leerAlmacenLocal(clave);
    if (!texto) {
      return null;
    }
    try {
      return JSON.parse(texto) as T;
    } catch {
      return null;
    }
  }

  return new Promise((resolver) => {
    try {
      const tx = bd.transaction(ALMACEN_INSTANTANEAS, 'readonly');
      const peticion = tx.objectStore(ALMACEN_INSTANTANEAS).get(clave);
      peticion.onsuccess = () => resolver((peticion.result as T | undefined) ?? null);
      peticion.onerror = () => resolver(null);
      tx.oncomplete = () => bd.close();
      tx.onabort = () => bd.close();
    } catch {
      bd.close();
      resolver(null);
    }
  });
}

export async function guardarInstantaneaIdb<T>(clave: string, valor: T): Promise<void> {
  const bd = await abrirBaseDatos();
  if (!bd) {
    try {
      guardarAlmacenLocal(clave, JSON.stringify(valor));
    } catch {
      // Ignorar fallos de almacenamiento en modo restringido.
    }
    return;
  }

  await new Promise<void>((resolver) => {
    try {
      const tx = bd.transaction(ALMACEN_INSTANTANEAS, 'readwrite');
      tx.objectStore(ALMACEN_INSTANTANEAS).put(valor, clave);
      tx.oncomplete = () => {
        bd.close();
        resolver();
      };
      tx.onerror = () => {
        bd.close();
        resolver();
      };
      tx.onabort = () => {
        bd.close();
        resolver();
      };
    } catch {
      bd.close();
      resolver();
    }
  });
}
