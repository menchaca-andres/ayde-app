export interface EntornoWorker {
  readonly SUPABASE_URL: string;
  readonly SUPABASE_CLAVE_PUBLICABLE: string;
}

async function ejecutarPingSalud(entorno: EntornoWorker): Promise<Response> {
  if (!entorno.SUPABASE_URL || !entorno.SUPABASE_CLAVE_PUBLICABLE) {
    return new Response('Faltan secretos de Supabase en el Worker.', { status: 500 });
  }

  const respuesta = await fetch(`${entorno.SUPABASE_URL}/rest/v1/rpc/verificar_salud`, {
    method: 'POST',
    headers: {
      apikey: entorno.SUPABASE_CLAVE_PUBLICABLE,
      Authorization: `Bearer ${entorno.SUPABASE_CLAVE_PUBLICABLE}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });

  if (!respuesta.ok) {
    const detalle = await respuesta.text();
    throw new Error(`Fallo en verificar_salud (${respuesta.status}): ${detalle}`);
  }

  return respuesta;
}

export default {
  async scheduled(_evento: unknown, entorno: EntornoWorker): Promise<void> {
    await ejecutarPingSalud(entorno);
  },

  async fetch(_peticion: Request, entorno: EntornoWorker): Promise<Response> {
    const respuesta = await ejecutarPingSalud(entorno);
    const cuerpo = await respuesta.text();
    return new Response(cuerpo, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  },
};
