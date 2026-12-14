import { validarSecretoCron } from '../_compartido/validar-secreto-cron.ts';

Deno.serve(async (peticion: Request): Promise<Response> => {
  if (peticion.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Método no permitido.' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const secretoEsperado = Deno.env.get('CRON_SECRET');
  if (!validarSecretoCron(peticion, secretoEsperado)) {
    return new Response(JSON.stringify({ error: 'No autorizado.' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Esqueleto Fase 0: en Fase 2 se integra @block65/webcrypto-web-push via PasarelaPush.
  return new Response(
    JSON.stringify({
      ok: true,
      mensaje: 'Despachador inicializado (implementación completa en Fase 2).',
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    },
  );
});
