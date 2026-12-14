import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { CredencialesAcceso } from '@ayde/contratos';
import type { UsuarioAutenticado } from '../dominio/entidades/usuario-autenticado';
import { REPOSITORIO_AUTENTICACION } from '../dominio/tokens-inyeccion';

@Injectable({ providedIn: 'root' })
export class ServicioAutenticacion {
  private readonly repositorio = inject(REPOSITORIO_AUTENTICACION);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoUsuario = signal<UsuarioAutenticado | null>(null);
  private readonly estadoInicializado = signal(false);
  private readonly estadoCargando = signal(false);
  private readonly estadoError = signal<string | null>(null);

  readonly usuarioActual = this.estadoUsuario.asReadonly();
  readonly inicializado = this.estadoInicializado.asReadonly();
  readonly cargando = this.estadoCargando.asReadonly();
  readonly error = this.estadoError.asReadonly();
  readonly estaAutenticado = computed(() => this.estadoUsuario() !== null);

  private promesaInicializacion: Promise<void> | null = null;

  constructor() {
    const cancelarSuscripcion = this.repositorio.suscribirCambiosSesion((usuario) => {
      this.estadoUsuario.set(usuario);
      this.estadoInicializado.set(true);
    });
    this.referenciaDestruccion.onDestroy(cancelarSuscripcion);
  }

  asegurarInicializacion(): Promise<void> {
    if (this.estadoInicializado()) {
      return Promise.resolve();
    }
    if (!this.promesaInicializacion) {
      this.promesaInicializacion = this.repositorio
        .obtenerUsuarioActual()
        .then((usuario) => {
          this.estadoUsuario.set(usuario);
        })
        .catch(() => {
          this.estadoUsuario.set(null);
        })
        .finally(() => {
          this.estadoInicializado.set(true);
        });
    }
    return this.promesaInicializacion;
  }

  async iniciarSesion(credenciales: CredencialesAcceso): Promise<boolean> {
    this.estadoCargando.set(true);
    this.estadoError.set(null);

    try {
      const resultado = await this.repositorio.iniciarSesion(credenciales);
      if (resultado.error || !resultado.usuario) {
        this.estadoError.set(
          resultado.error ?? 'No fue posible iniciar sesión. Verifica tus datos.',
        );
        return false;
      }

      this.estadoUsuario.set(resultado.usuario);
      this.estadoInicializado.set(true);
      return true;
    } finally {
      this.estadoCargando.set(false);
    }
  }

  async cerrarSesion(): Promise<void> {
    this.estadoCargando.set(true);
    try {
      await this.repositorio.cerrarSesion();
      this.estadoUsuario.set(null);
    } finally {
      this.estadoCargando.set(false);
    }
  }
}
