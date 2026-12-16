import { Injectable, inject } from '@angular/core';
import type { CredencialesAcceso } from '@ayde/contratos';
import type { UsuarioAutenticado } from '../dominio/entidades/usuario-autenticado';
import type {
  RepositorioAutenticacion,
  ResultadoAcceso,
} from '../dominio/puertos/repositorio-autenticacion';
import { CLIENTE_SUPABASE } from '../nucleo/cliente-supabase';

@Injectable({ providedIn: 'root' })
export class AdaptadorAutenticacionSupabase implements RepositorioAutenticacion {
  private readonly cliente = inject(CLIENTE_SUPABASE);

  async iniciarSesion(credenciales: CredencialesAcceso): Promise<ResultadoAcceso> {
    if (!this.cliente) {
      return {
        usuario: null,
        error: 'Supabase aún no está configurado en este entorno.',
      };
    }

    const { data, error } = await this.cliente.auth.signInWithPassword({
      email: credenciales.correo,
      password: credenciales.contrasena,
    });

    if (error || !data.user) {
      return {
        usuario: null,
        error: 'Correo o contraseña incorrectos.',
      };
    }

    return {
      usuario: {
        id: data.user.id,
        correo: data.user.email ?? credenciales.correo,
      },
      error: null,
    };
  }

  async cerrarSesion(): Promise<void> {
    if (!this.cliente) {
      return;
    }
    await this.cliente.auth.signOut();
  }

  async obtenerUsuarioActual(): Promise<UsuarioAutenticado | null> {
    if (!this.cliente) {
      return null;
    }

    const { data, error } = await this.cliente.auth.getUser();
    if (error || !data.user) {
      return null;
    }

    return {
      id: data.user.id,
      correo: data.user.email ?? '',
    };
  }

  suscribirCambiosSesion(alCambiar: (usuario: UsuarioAutenticado | null) => void): () => void {
    if (!this.cliente) {
      return () => undefined;
    }

    const { data } = this.cliente.auth.onAuthStateChange((_evento, sesion) => {
      if (!sesion?.user) {
        alCambiar(null);
        return;
      }

      alCambiar({
        id: sesion.user.id,
        correo: sesion.user.email ?? '',
      });
    });

    return () => data.subscription.unsubscribe();
  }
}
