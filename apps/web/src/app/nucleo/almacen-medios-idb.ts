/**
 * Caché local offline de blobs multimedia en IndexedDB indexado por `recursoId + variante`.
 * Independiente de las URLs firmadas temporales de Supabase Storage.
 */

const NOMBRE_BD_MEDIOS = 'ayde-medios-offline';
const VERSION_BD_MEDIOS = 1;
const ALMACEN_BLOBS = 'blobs';

const respaldoMemoria = new Map<string, Blob>();

export function construirClaveMedio(recursoId: string, variante: number | string): string {
  return `${recursoId}:${variante}`;
}

function abrirBaseDatosMedios(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolver) => {
    try {
      const solicitud = indexedDB.open(NOMBRE_BD_MEDIOS, VERSION_BD_MEDIOS);
      solicitud.onupgradeneeded = () => {
        const bd = solicitud.result;
        if (!bd.objectStoreNames.contains(ALMACEN_BLOBS)) {
          bd.createObjectStore(ALMACEN_BLOBS);
        }
      };
      solicitud.onsuccess = () => resolver(solicitud.result);
      solicitud.onerror = () => resolver(null);
    } catch {
      resolver(null);
    }
  });
}

export async function obtenerBlobMedio(
  recursoId: string,
  variante: number | string,
): Promise<Blob | null> {
  const clave = construirClaveMedio(recursoId, variante);
  const enMemoria = respaldoMemoria.get(clave);
  if (enMemoria) {
    return enMemoria;
  }

  const bd = await abrirBaseDatosMedios();
  if (!bd) {
    return null;
  }

  return new Promise((resolver) => {
    try {
      const tx = bd.transaction(ALMACEN_BLOBS, 'readonly');
      const peticion = tx.objectStore(ALMACEN_BLOBS).get(clave);
      peticion.onsuccess = () => {
        const blob = (peticion.result as Blob | undefined) ?? null;
        if (blob) {
          respaldoMemoria.set(clave, blob);
        }
        resolver(blob);
      };
      peticion.onerror = () => resolver(null);
      tx.oncomplete = () => bd.close();
      tx.onabort = () => bd.close();
    } catch {
      bd.close();
      resolver(null);
    }
  });
}

export async function guardarBlobMedio(
  recursoId: string,
  variante: number | string,
  blob: Blob,
): Promise<void> {
  const clave = construirClaveMedio(recursoId, variante);
  respaldoMemoria.set(clave, blob);

  const bd = await abrirBaseDatosMedios();
  if (!bd) {
    return;
  }

  await new Promise<void>((resolver) => {
    try {
      const tx = bd.transaction(ALMACEN_BLOBS, 'readwrite');
      tx.objectStore(ALMACEN_BLOBS).put(blob, clave);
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
