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
          creado_en: string;
        };
        Insert: {
          id: string;
          relacion_id: string;
          nombre_visible: string;
          zona_horaria?: string;
          avatar_recurso_id?: string | null;
          creado_en?: string;
        };
        Update: {
          nombre_visible?: string;
          zona_horaria?: string;
          avatar_recurso_id?: string | null;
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
    };
    Enums: {
      modo_conteo_relacion: 'dia_0' | 'dia_1';
      tipo_hito: 'automatico' | 'personalizado';
    };
    CompositeTypes: Record<string, never>;
  };
}
