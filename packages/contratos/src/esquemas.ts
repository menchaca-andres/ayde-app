import { z } from 'zod';

export const esquemaModoConteo = z.enum(['dia_0', 'dia_1']);
export type ModoConteo = z.infer<typeof esquemaModoConteo>;

export const esquemaFechaPura = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato de fecha YYYY-MM-DD.');

export const esquemaRelacion = z.object({
  id: z.string().uuid(),
  fechaInicio: esquemaFechaPura,
  modoConteo: esquemaModoConteo,
  creadoEn: z.string().datetime({ offset: true }),
});
export type RelacionContrato = z.infer<typeof esquemaRelacion>;

export const esquemaPerfil = z.object({
  id: z.string().uuid(),
  relacionId: z.string().uuid(),
  nombreVisible: z.string().trim().min(1).max(60),
  zonaHoraria: z.string().trim().min(1).max(80),
  avatarRecursoId: z.string().uuid().nullable(),
  fechaNacimiento: esquemaFechaPura.nullable().optional(),
  creadoEn: z.string().datetime({ offset: true }),
});
export type PerfilContrato = z.infer<typeof esquemaPerfil>;

export const esquemaActualizarPerfil = z.object({
  nombreVisible: z
    .string()
    .trim()
    .min(1, 'Escribe tu nombre visible.')
    .max(60, 'El nombre no puede superar 60 caracteres.'),
  fechaNacimiento: esquemaFechaPura.nullable().optional(),
  zonaHoraria: z.string().trim().min(1).max(80).optional(),
});
export type ActualizarPerfilEntrada = z.infer<typeof esquemaActualizarPerfil>;

export const esquemaActualizarRelacion = z.object({
  fechaInicio: esquemaFechaPura,
  modoConteo: esquemaModoConteo,
});
export type ActualizarRelacionEntrada = z.infer<typeof esquemaActualizarRelacion>;

export const esquemaCredencialesAcceso = z.object({
  correo: z.string().trim().email('Ingresa un correo electrónico válido.'),
  contrasena: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
});
export type CredencialesAcceso = z.infer<typeof esquemaCredencialesAcceso>;

export const esquemaTipoHito = z.enum(['automatico', 'personalizado']);
export type TipoHito = z.infer<typeof esquemaTipoHito>;

export const esquemaTemaId = z.enum(['romantico', 'divertido', 'arcade']);
export type TemaIdContrato = z.infer<typeof esquemaTemaId>;

export const esquemaCrearHito = z.object({
  titulo: z.string().trim().min(1, 'Escribe un título para este recuerdo.').max(120),
  descripcion: z.string().trim().max(400).nullable().optional(),
  fechaObjetivo: esquemaFechaPura.nullable().optional(),
  umbralDias: z.number().int().min(0).max(100000).nullable().optional(),
  icono: z.string().trim().min(1).max(40).default('corazon'),
  fotoRecursoId: z.string().uuid().nullable().optional(),
});
export type CrearHitoEntrada = z.infer<typeof esquemaCrearHito>;

export const esquemaActualizarHito = z.object({
  titulo: z.string().trim().min(1, 'Escribe un título para este recuerdo.').max(120),
  descripcion: z.string().trim().max(400).nullable().optional(),
  fechaObjetivo: esquemaFechaPura.nullable().optional(),
  fotoRecursoId: z.string().uuid().nullable().optional(),
});
export type ActualizarHitoEntrada = z.infer<typeof esquemaActualizarHito>;

export const esquemaResumenContadorRpc = z.object({
  relacion_id: z.string().uuid(),
  fecha_inicio: esquemaFechaPura,
  fecha_actual_local: esquemaFechaPura,
  zona_horaria: z.string().min(1),
  modo_conteo: esquemaModoConteo,
  dias_totales: z.number().int().min(0),
  anios: z.number().int().min(0),
  meses: z.number().int().min(0),
  dias_restantes: z.number().int().min(0),
  proximo_hito_dias: z.number().int().min(1),
  proximo_hito_titulo: z.string().min(1),
  porcentaje_progreso: z.coerce.number().min(0).max(100),
});
export type ResumenContadorRpc = z.infer<typeof esquemaResumenContadorRpc>;

export const esquemaTipoMensaje = z.enum(['instantaneo', 'programado', 'recurrente', 'buzon']);
export type TipoMensaje = z.infer<typeof esquemaTipoMensaje>;

export const esquemaEstadoMensaje = z.enum([
  'borrador',
  'programado',
  'enviando',
  'enviado',
  'leido',
  'fallido',
]);
export type EstadoMensaje = z.infer<typeof esquemaEstadoMensaje>;

export const esquemaCrearMensaje = z
  .object({
    titulo: z
      .string()
      .trim()
      .max(100, 'El título no puede superar 100 caracteres.')
      .nullable()
      .optional(),
    cuerpo: z
      .string()
      .trim()
      .min(1, 'Escribe un mensajito antes de enviarlo.')
      .max(2000, 'El mensajito no puede superar 2000 caracteres.'),
    tipo: esquemaTipoMensaje.default('instantaneo'),
    ocultarVistaPrevia: z.boolean().default(false),
    programadoEn: z.string().datetime({ offset: true }).nullable().optional(),
    recurrencia: z.string().trim().max(240).nullable().optional(),
    imagenRecursoId: z.string().uuid().nullable().optional(),
  })
  .superRefine((datos, ctx) => {
    if ((datos.tipo === 'programado' || datos.tipo === 'recurrente') && !datos.programadoEn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['programadoEn'],
        message: 'Elige fecha y hora para programar este mensajito.',
      });
    }
    if (datos.tipo === 'recurrente' && !datos.recurrencia) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['recurrencia'],
        message: 'Selecciona con qué frecuencia se repetirá el mensajito.',
      });
    }
  });
export type CrearMensajeEntrada = z.infer<typeof esquemaCrearMensaje>;

export const esquemaSuscripcionPushEntrada = z.object({
  endpoint: z.string().trim().url('El endpoint push debe ser una URL válida.').max(2048),
  p256dh: z.string().trim().min(10).max(512),
  auth: z.string().trim().min(10).max(256),
  agenteUsuario: z.string().trim().max(300).nullable().optional(),
});
export type SuscripcionPushEntrada = z.infer<typeof esquemaSuscripcionPushEntrada>;

export const esquemaEstadoCuento = z.enum(['borrador', 'publicado']);
export type EstadoCuento = z.infer<typeof esquemaEstadoCuento>;

export const esquemaVarianteMultimedia = z.object({
  ancho: z.number().int().min(16).max(4096),
  alto: z.number().int().min(16).max(4096).optional(),
  ruta: z.string().trim().min(3).max(512),
  mime: z.string().trim().min(3).max(120).optional(),
});
export type VarianteMultimedia = z.infer<typeof esquemaVarianteMultimedia>;

export const esquemaBloqueCuento = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('texto'),
    markdown: z.string().trim().min(1, 'El bloque de texto no puede quedar vacío.').max(6000),
  }),
  z.object({
    tipo: z.literal('imagen'),
    recursoId: z.string().uuid(),
    pie: z.string().trim().max(240).optional(),
  }),
  z.object({
    tipo: z.literal('galeria'),
    recursosIds: z.array(z.string().uuid()).min(1).max(12),
  }),
  z.object({
    tipo: z.literal('cita'),
    texto: z.string().trim().min(1, 'Escribe el texto de la cita.').max(600),
  }),
  z.object({
    tipo: z.literal('escena3d'),
    escenaId: z.string().trim().min(1).max(60),
    parametros: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    tipo: z.literal('efecto'),
    nombre: z.enum(['petalos', 'luciernagas', 'brillo']),
  }),
  z.object({
    tipo: z.literal('separador'),
  }),
]);
export type BloqueCuento = z.infer<typeof esquemaBloqueCuento>;

export const esquemaCrearCuento = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, 'Escribe un título para el cuento.')
    .max(140, 'El título no puede superar 140 caracteres.'),
  resumen: z.string().trim().max(400).nullable().optional(),
  temaId: esquemaTemaId.default('romantico'),
});
export type CrearCuentoEntrada = z.infer<typeof esquemaCrearCuento>;

export const esquemaGuardarCapitulo = z.object({
  titulo: z
    .string()
    .trim()
    .min(1, 'Escribe un título para el capítulo.')
    .max(140, 'El título del capítulo no puede superar 140 caracteres.'),
  posicion: z.number().int().min(1).max(500),
  bloques: z.array(esquemaBloqueCuento).max(100),
});
export type GuardarCapituloEntrada = z.infer<typeof esquemaGuardarCapitulo>;

export const esquemaCategoriaEvento = z.enum([
  'cita',
  'viaje',
  'aniversario',
  'especial',
  'recordatorio',
]);
export type CategoriaEventoCalendario = z.infer<typeof esquemaCategoriaEvento>;

export const esquemaEstadoRecordatorio = z.enum([
  'ninguno',
  'pendiente',
  'enviando',
  'enviado',
  'fallido',
]);
export type EstadoRecordatorioEvento = z.infer<typeof esquemaEstadoRecordatorio>;

export const esquemaGuardarEventoCalendario = z
  .object({
    titulo: z
      .string()
      .trim()
      .min(1, 'Escribe un título para esta cita o fecha.')
      .max(140, 'El título no puede superar 140 caracteres.'),
    descripcion: z.string().trim().max(2000).default(''),
    todoElDia: z.boolean().default(false),
    fecha: esquemaFechaPura.nullable().optional(),
    iniciaEn: z.string().datetime({ offset: true }).nullable().optional(),
    terminaEn: z.string().datetime({ offset: true }).nullable().optional(),
    zonaHoraria: z.string().trim().min(1).max(80).default('UTC'),
    rrule: z.string().trim().max(240).nullable().optional(),
    minutosRecordatorio: z.number().int().min(0).max(43200).nullable().optional(),
    categoria: esquemaCategoriaEvento.default('cita'),
  })
  .superRefine((datos, ctx) => {
    if (datos.todoElDia && !datos.fecha) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fecha'],
        message: 'Elige la fecha para este evento de día completo.',
      });
    }
    if (!datos.todoElDia && !datos.iniciaEn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['iniciaEn'],
        message: 'Elige fecha y hora de inicio para este evento.',
      });
    }
    if (
      !datos.todoElDia &&
      datos.iniciaEn &&
      datos.terminaEn &&
      new Date(datos.terminaEn).getTime() < new Date(datos.iniciaEn).getTime()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['terminaEn'],
        message: 'La hora de fin no puede ser anterior a la hora de inicio.',
      });
    }
  });
export type GuardarEventoCalendarioEntrada = z.infer<typeof esquemaGuardarEventoCalendario>;
