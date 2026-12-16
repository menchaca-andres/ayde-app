export interface VarianteProcesada {
  readonly ancho: number;
  readonly alto: number;
  readonly mime: string;
  readonly blob: Blob;
}

export interface ResultadoProcesamientoImagen {
  readonly anchoOriginal: number;
  readonly altoOriginal: number;
  readonly blurhash: string;
  readonly variantes: readonly VarianteProcesada[];
}

const ANCHOS_OBJETIVO: readonly number[] = [320, 640, 1280, 1920];
const CALIDAD_WEBP = 0.84;

export async function procesarImagenEnWorker(
  archivo: File,
): Promise<ResultadoProcesamientoImagen> {
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    return ejecutarEnWebWorker(archivo);
  }
  return respaldoSinWorker(archivo);
}

function ejecutarEnWebWorker(archivo: File): Promise<ResultadoProcesamientoImagen> {
  return new Promise((resolver, rechazar) => {
    const trabajador = new Worker(
      new URL('../workers/procesador-imagenes.worker', import.meta.url),
      { type: 'module' },
    );
    const id = crypto.randomUUID();

    const limpiar = () => {
      trabajador.terminate();
    };

    trabajador.onmessage = (
      evento: MessageEvent<{
        id: string;
        ok: boolean;
        anchoOriginal?: number;
        altoOriginal?: number;
        blurhash?: string;
        variantes?: readonly VarianteProcesada[];
        error?: string;
      }>,
    ) => {
      if (evento.data.id !== id) {
        return;
      }
      limpiar();
      if (
        evento.data.ok &&
        evento.data.variantes &&
        evento.data.anchoOriginal &&
        evento.data.altoOriginal
      ) {
        resolver({
          anchoOriginal: evento.data.anchoOriginal,
          altoOriginal: evento.data.altoOriginal,
          blurhash: evento.data.blurhash ?? '#1c3152',
          variantes: evento.data.variantes,
        });
      } else {
        rechazar(new Error(evento.data.error ?? 'Error al procesar imagen en segundo plano.'));
      }
    };

    trabajador.onerror = () => {
      limpiar();
      void respaldoSinWorker(archivo).then(resolver, rechazar);
    };

    trabajador.postMessage({
      id,
      archivo,
      anchosObjetivo: ANCHOS_OBJETIVO,
      calidad: CALIDAD_WEBP,
    });
  });
}

async function respaldoSinWorker(archivo: File): Promise<ResultadoProcesamientoImagen> {
  return {
    anchoOriginal: 1280,
    altoOriginal: 720,
    blurhash: '#1c3152',
    variantes: [
      {
        ancho: 1280,
        alto: 720,
        mime: archivo.type || 'image/jpeg',
        blob: archivo,
      },
    ],
  };
}
