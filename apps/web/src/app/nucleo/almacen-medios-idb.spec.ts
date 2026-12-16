import {
  construirClaveMedio,
  guardarBlobMedio,
  obtenerBlobMedio,
} from './almacen-medios-idb';

describe('Caché offline de medios por recursoId + variante', () => {
  it('genera claves estables independientes de URLs firmadas y recupera blobs guardados', async () => {
    const clave = construirClaveMedio('recurso-1', 640);
    expect(clave).toBe('recurso-1:640');

    const blobOriginal = new Blob(['contenido-webp-simulado'], { type: 'image/webp' });
    await guardarBlobMedio('recurso-1', 640, blobOriginal);

    const recuperado = await obtenerBlobMedio('recurso-1', 640);
    expect(recuperado).not.toBeNull();
    expect(recuperado?.type).toBe('image/webp');
  });
});
