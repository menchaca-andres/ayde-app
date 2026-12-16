# Workers de AYDE

Aquí viven los Web Workers que mantienen el hilo principal libre de bloqueos (INP < 200 ms):

- `procesador-imagenes.worker.ts` (Fase 3): redimensionado WebP/AVIF con `OffscreenCanvas`, limpieza EXIF y cálculo de BlurHash.
