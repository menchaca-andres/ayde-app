/**
 * Tipos base de la base de datos de Supabase.
 * Se sobrescribe ejecutando `bun run supabase:tipos` tras aplicar migraciones locales.
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface BaseDatos {
  public: {
    Tables: {
      relaciones: {
        Row: {
          id: string;
          fecha_inicio: string;
          modo_conteo: 'dia_0' | 'dia_1';
          creado_en: string;
        };
        Insert: {
          id?: string;
          fecha_inicio: string;
          modo_conteo?: 'dia_0' | 'dia_1';
          creado_en?: string;
        };
        Update: {
          fecha_inicio?: string;
          modo_conteo?: 'dia_0' | 'dia_1';
        };
        Relationships: [];
      };
      perfiles: {
        Row: {
          id: string;
          relacion_id: string;
          nombre_visible: string;
          zona_horaria: string;
          avatar_recurso_id: string | null;
          fecha_nacimiento: string | null;
          creado_en: string;
        };
        Insert: {
          id: string;
          relacion_id: string;
          nombre_visible: string;
          zona_horaria?: string;
          avatar_recurso_id?: string | null;
          fecha_nacimiento?: string | null;
          creado_en?: string;
        };
        Update: {
          nombre_visible?: string;
          zona_horaria?: string;
          avatar_recurso_id?: string | null;
          fecha_nacimiento?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'perfiles_relacion_id_fkey';
            columns: ['relacion_id'];
            isOneToOne: false;
            referencedRelation: 'relaciones';
            referencedColumns: ['id'];
          },
        ];
      };
      hitos: {
        Row: {
          id: string;
          relacion_id: string;
          tipo: 'automatico' | 'personalizado';
          clave_unica: string | null;
          titulo: string;
          descripcion: string | null;
          umbral_dias: number | null;
          fecha_objetivo: string | null;
          desbloqueado_en: string | null;
          icono: string;
          foto_recurso_id: string | null;
          tema_id: 'romantico' | 'divertido' | 'arcade';
          creado_en: string;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          relacion_id: string;
          tipo?: 'automatico' | 'personalizado';
          clave_unica?: string | null;
          titulo: string;
          descripcion?: string | null;
          umbral_dias?: number | null;
          fecha_objetivo?: string | null;
          desbloqueado_en?: string | null;
          icono?: string;
          foto_recurso_id?: string | null;
          tema_id?: 'romantico' | 'divertido' | 'arcade';
          creado_en?: string;
          eliminado_en?: string | null;
        };
        Update: {
          titulo?: string;
          descripcion?: string | null;
          umbral_dias?: number | null;
          fecha_objetivo?: string | null;
          desbloqueado_en?: string | null;
          icono?: string;
          foto_recurso_id?: string | null;
          tema_id?: 'romantico' | 'divertido' | 'arcade';
          eliminado_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'hitos_relacion_id_fkey';
            columns: ['relacion_id'];
            isOneToOne: false;
            referencedRelation: 'relaciones';
            referencedColumns: ['id'];
          },
        ];
      };
      mensajes: {
        Row: {
          id: string;
          relacion_id: string;
          remitente_id: string;
          destinatario_id: string;
          tipo: 'instantaneo' | 'programado' | 'recurrente' | 'buzon';
          titulo: string | null;
          cuerpo: string;
          imagen_recurso_id: string | null;
          ocultar_vista_previa: boolean;
          programado_en: string;
          recurrencia: string | null;
          estado: 'borrador' | 'programado' | 'enviando' | 'enviado' | 'leido' | 'fallido';
          intentos: number;
          enviado_en: string | null;
          leido_en: string | null;
          creado_en: string;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          relacion_id: string;
          remitente_id: string;
          destinatario_id: string;
          tipo?: 'instantaneo' | 'programado' | 'recurrente' | 'buzon';
          titulo?: string | null;
          cuerpo: string;
          imagen_recurso_id?: string | null;
          ocultar_vista_previa?: boolean;
          programado_en?: string;
          recurrencia?: string | null;
          estado?: 'borrador' | 'programado' | 'enviando' | 'enviado' | 'leido' | 'fallido';
          intentos?: number;
          enviado_en?: string | null;
          leido_en?: string | null;
          creado_en?: string;
          eliminado_en?: string | null;
        };
        Update: {
          titulo?: string | null;
          cuerpo?: string;
          imagen_recurso_id?: string | null;
          ocultar_vista_previa?: boolean;
          programado_en?: string;
          recurrencia?: string | null;
          estado?: 'borrador' | 'programado' | 'enviando' | 'enviado' | 'leido' | 'fallido';
          intentos?: number;
          enviado_en?: string | null;
          leido_en?: string | null;
          eliminado_en?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'mensajes_relacion_id_fkey';
            columns: ['relacion_id'];
            isOneToOne: false;
            referencedRelation: 'relaciones';
            referencedColumns: ['id'];
          },
        ];
      };
      suscripciones_push: {
        Row: {
          id: string;
          usuario_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          agente_usuario: string | null;
          creado_en: string;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          usuario_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          agente_usuario?: string | null;
          creado_en?: string;
          actualizado_en?: string;
        };
        Update: {
          p256dh?: string;
          auth?: string;
          agente_usuario?: string | null;
          actualizado_en?: string;
        };
        Relationships: [];
      };
      registro_notificaciones: {
        Row: {
          id: string;
          tipo: 'mensaje' | 'hito' | 'calendario';
          objetivo_id: string;
          usuario_destino_id: string;
          suscripcion_id: string | null;
          estado: 'enviado' | 'fallido' | 'sin_suscripciones';
          codigo_http: number | null;
          error: string | null;
          creado_en: string;
        };
        Insert: {
          id?: string;
          tipo: 'mensaje' | 'hito' | 'calendario';
          objetivo_id: string;
          usuario_destino_id: string;
          suscripcion_id?: string | null;
          estado: 'enviado' | 'fallido' | 'sin_suscripciones';
          codigo_http?: number | null;
          error?: string | null;
          creado_en?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      recursos_multimedia: {
        Row: {
          id: string;
          relacion_id: string;
          propietario_id: string;
          tipo: 'imagen' | 'modelo3d';
          ruta_almacenamiento: string;
          mime: string;
          ancho: number | null;
          alto: number | null;
          blurhash: string | null;
          variantes: Json;
          creado_en: string;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          relacion_id: string;
          propietario_id: string;
          tipo?: 'imagen' | 'modelo3d';
          ruta_almacenamiento: string;
          mime: string;
          ancho?: number | null;
          alto?: number | null;
          blurhash?: string | null;
          variantes?: Json;
          creado_en?: string;
          eliminado_en?: string | null;
        };
        Update: {
          ruta_almacenamiento?: string;
          ancho?: number | null;
          alto?: number | null;
          blurhash?: string | null;
          variantes?: Json;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      cuentos: {
        Row: {
          id: string;
          relacion_id: string;
          autor_id: string;
          titulo: string;
          slug: string;
          resumen: string | null;
          portada_recurso_id: string | null;
          tema_id: 'romantico' | 'divertido' | 'arcade';
          estado: 'borrador' | 'publicado';
          publicado_en: string | null;
          creado_en: string;
          actualizado_en: string;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          relacion_id: string;
          autor_id: string;
          titulo: string;
          slug: string;
          resumen?: string | null;
          portada_recurso_id?: string | null;
          tema_id?: 'romantico' | 'divertido' | 'arcade';
          estado?: 'borrador' | 'publicado';
          publicado_en?: string | null;
          creado_en?: string;
          actualizado_en?: string;
          eliminado_en?: string | null;
        };
        Update: {
          titulo?: string;
          slug?: string;
          resumen?: string | null;
          portada_recurso_id?: string | null;
          tema_id?: 'romantico' | 'divertido' | 'arcade';
          estado?: 'borrador' | 'publicado';
          publicado_en?: string | null;
          actualizado_en?: string;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
      capitulos_cuento: {
        Row: {
          id: string;
          cuento_id: string;
          posicion: number;
          titulo: string;
          bloques: Json;
          actualizado_en: string;
        };
        Insert: {
          id?: string;
          cuento_id: string;
          posicion: number;
          titulo: string;
          bloques?: Json;
          actualizado_en?: string;
        };
        Update: {
          posicion?: number;
          titulo?: string;
          bloques?: Json;
          actualizado_en?: string;
        };
        Relationships: [];
      };
      eventos_calendario: {
        Row: {
          id: string;
          relacion_id: string;
          creado_por: string;
          titulo: string;
          descripcion: string;
          todo_el_dia: boolean;
          fecha: string | null;
          inicia_en: string | null;
          termina_en: string | null;
          zona_horaria: string;
          rrule: string | null;
          minutos_recordatorio: number | null;
          proximo_recordatorio_en: string | null;
          estado_recordatorio: 'ninguno' | 'pendiente' | 'enviando' | 'enviado' | 'fallido';
          intentos_recordatorio: number;
          categoria: 'cita' | 'viaje' | 'aniversario' | 'especial' | 'recordatorio';
          creado_en: string;
          actualizado_en: string;
          eliminado_en: string | null;
        };
        Insert: {
          id?: string;
          relacion_id: string;
          creado_por?: string;
          titulo: string;
          descripcion?: string;
          todo_el_dia?: boolean;
          fecha?: string | null;
          inicia_en?: string | null;
          termina_en?: string | null;
          zona_horaria?: string;
          rrule?: string | null;
          minutos_recordatorio?: number | null;
          proximo_recordatorio_en?: string | null;
          estado_recordatorio?: 'ninguno' | 'pendiente' | 'enviando' | 'enviado' | 'fallido';
          intentos_recordatorio?: number;
          categoria?: 'cita' | 'viaje' | 'aniversario' | 'especial' | 'recordatorio';
          creado_en?: string;
          actualizado_en?: string;
          eliminado_en?: string | null;
        };
        Update: {
          titulo?: string;
          descripcion?: string;
          todo_el_dia?: boolean;
          fecha?: string | null;
          inicia_en?: string | null;
          termina_en?: string | null;
          zona_horaria?: string;
          rrule?: string | null;
          minutos_recordatorio?: number | null;
          proximo_recordatorio_en?: string | null;
          estado_recordatorio?: 'ninguno' | 'pendiente' | 'enviando' | 'enviado' | 'fallido';
          intentos_recordatorio?: number;
          categoria?: 'cita' | 'viaje' | 'aniversario' | 'especial' | 'recordatorio';
          actualizado_en?: string;
          eliminado_en?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      es_miembro: {
        Args: { p_relacion_id: string };
        Returns: boolean;
      };
      verificar_salud: {
        Args: Record<PropertyKey, never>;
        Returns: { ok: boolean; marca_tiempo: string };
      };
      obtener_contador: {
        Args: { p_zona_horaria?: string | null };
        Returns: Json | null;
      };
      verificar_hitos: {
        Args: { p_fecha_referencia?: string | null };
        Returns: number;
      };
      programar_mensaje: {
        Args: {
          p_cuerpo: string;
          p_tipo?: 'instantaneo' | 'programado' | 'recurrente' | 'buzon';
          p_programado_en?: string | null;
          p_ocultar_vista_previa?: boolean;
          p_recurrencia?: string | null;
          p_titulo?: string | null;
          p_imagen_recurso_id?: string | null;
        };
        Returns: BaseDatos['public']['Tables']['mensajes']['Row'];
      };
      marcar_mensaje_leido: {
        Args: { p_mensaje_id: string };
        Returns: BaseDatos['public']['Tables']['mensajes']['Row'];
      };
      publicar_cuento: {
        Args: { p_cuento_id: string };
        Returns: BaseDatos['public']['Tables']['cuentos']['Row'];
      };
      actualizar_relacion: {
        Args: {
          p_fecha_inicio: string;
          p_modo_conteo?: 'dia_0' | 'dia_1' | null;
        };
        Returns: BaseDatos['public']['Tables']['relaciones']['Row'];
      };
    };
    Enums: {
      modo_conteo_relacion: 'dia_0' | 'dia_1';
      tipo_hito: 'automatico' | 'personalizado';
      tipo_mensaje: 'instantaneo' | 'programado' | 'recurrente' | 'buzon';
      estado_mensaje: 'borrador' | 'programado' | 'enviando' | 'enviado' | 'leido' | 'fallido';
      estado_notificacion: 'enviado' | 'fallido' | 'sin_suscripciones';
      estado_cuento: 'borrador' | 'publicado';
      tipo_recurso_multimedia: 'imagen' | 'modelo3d';
      categoria_evento_calendario: 'cita' | 'viaje' | 'aniversario' | 'especial' | 'recordatorio';
      estado_recordatorio_evento: 'ninguno' | 'pendiente' | 'enviando' | 'enviado' | 'fallido';
    };
    CompositeTypes: Record<string, never>;
  };
}
