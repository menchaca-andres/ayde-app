import { z } from 'zod';

export const esquemaModoConteo = z.enum(['dia_0', 'dia_1']);
export type ModoConteo = z.infer<typeof esquemaModoConteo>;

export const esquemaRelacion = z.object({
  id: z.string().uuid(),
  fechaInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD'),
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
  creadoEn: z.string().datetime({ offset: true }),
});
export type PerfilContrato = z.infer<typeof esquemaPerfil>;

export const esquemaCredencialesAcceso = z.object({
  correo: z.string().trim().email('Ingresa un correo electrónico válido.'),
  contrasena: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.'),
});
export type CredencialesAcceso = z.infer<typeof esquemaCredencialesAcceso>;
