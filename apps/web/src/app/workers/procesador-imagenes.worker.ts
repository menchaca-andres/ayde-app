/// <reference lib="webworker" />

interface PeticionProcesarImagen {
  readonly id: string;
  readonly archivo: Blob;
  readonly anchosObjetivo: readonly number[];
  readonly calidad: number;
}

interface VarianteProcesadaWorker {
  readonly ancho: number;
  readonly alto: number;
  readonly mime: string;
  readonly blob: Blob;
}

interface RespuestaProcesarImagen {
  readonly id: string;
  readonly ok: boolean;
  readonly anchoOriginal?: number;
  readonly altoOriginal?: number;
  readonly blurhash?: string;
  readonly variantes?: readonly VarianteProcesadaWorker[];
  readonly error?: string;
}

function calcularColorPromedio(mapa: ImageBitmap): string {
  const lienzo = new OffscreenCanvas(8, 8);
  const ctx = lienzo.getContext('2d');
  if (!ctx) {
    return '#1c3152';
  }
  ctx.drawImage(mapa, 0, 0, 8, 8);
  const datos = ctx.getImageData(0, 0, 8, 8).data;
  let r = 0;
  let g = 0;
  let b = 0;
  const pixeles = datos.length / 4;
  for (let i = 0; i < datos.length; i += 4) {
    r += datos[i] ?? 0;
    g += datos[i + 1] ?? 0;
    b += datos[i + 2] ?? 0;
  }
  const hex = (n: number) => Math.round(n / pixeles).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

async function codificarVariante(
  mapa: ImageBitmap,
  anchoDestino: number,
  altoDestino: number,
  calidad: number,
): Promise<VarianteProcesadaWorker> {
  const lienzo = new OffscreenCanvas(anchoDestino, altoDestino);
  const ctx = lienzo.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el contexto OffscreenCanvas.');
  }
  // Al redibujar en OffscreenCanvas se eliminan automaticamente los metadatos EXIF y GPS.
  ctx.drawImage(mapa, 0, 0, anchoDestino, altoDestino);

  const blob = await lienzo.convertToBlob({
    type: 'image/webp',
    quality: calidad,
  });

  return {
    ancho: anchoDestino,
    alto: altoDestino,
    mime: blob.type || 'image/webp',
    blob,
  };
}

addEventListener('message', async (evento: MessageEvent<PeticionProcesarImagen>) => {
  const { id, archivo, anchosObjetivo, calidad } = evento.data;

  try {
    const mapa = await createImageBitmap(archivo);
    const anchoOriginal = mapa.width;
    const altoOriginal = mapa.height;
    const blurhash = calcularColorPromedio(mapa);

    const anchosUnicos = Array.from(
      new Set(
        anchosObjetivo
          .filter((a) => a < anchoOriginal)
          .concat([Math.min(anchoOriginal, Math.max(...anchosObjetivo))]),
      ),
    ).sort((a, b) => a - b);

    const variantes: VarianteProcesadaWorker[] = [];
    for (const ancho of anchosUnicos) {
      const escala = ancho / anchoOriginal;
      const alto = Math.max(1, Math.round(altoOriginal * escala));
      variantes.push(await codificarVariante(mapa, ancho, alto, calidad));
    }

    mapa.close();

    const respuesta: RespuestaProcesarImagen = {
      id,
      ok: true,
      anchoOriginal,
      altoOriginal,
      blurhash,
      variantes,
    };
    postMessage(respuesta);
  } catch (error) {
    const respuesta: RespuestaProcesarImagen = {
      id,
      ok: false,
      error: error instanceof Error ? error.message : 'No fue posible procesar la imagen.',
    };
    postMessage(respuesta);
  }
});
