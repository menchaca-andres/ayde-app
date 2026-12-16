/**
 * Valida la cabecera dedicada `x-cron-secret` en tiempo constante.
 * Evita exponer la clave `service_role` dentro de las cabeceras de la cola de `pg_net`.
 */
export function validarSecretoCron(peticion: Request, secretoEsperado: string | undefined): boolean {
  if (!secretoEsperado) {
    return false;
  }

  const recibido = peticion.headers.get('x-cron-secret');
  if (!recibido || recibido.length !== secretoEsperado.length) {
    return false;
  }

  const codificador = new TextEncoder();
  const bytesRecibidos = codificador.encode(recibido);
  const bytesEsperados = codificador.encode(secretoEsperado);

  let diferencia = 0;
  for (let i = 0; i < bytesRecibidos.length; i++) {
    diferencia |= bytesRecibidos[i] ^ bytesEsperados[i];
  }

  return diferencia === 0;
}
