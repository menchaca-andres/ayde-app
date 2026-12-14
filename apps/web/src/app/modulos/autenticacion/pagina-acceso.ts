import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { esquemaCredencialesAcceso } from '@ayde/contratos';
import { TarjetaVidrio } from '../../compartido/tarjeta-vidrio/tarjeta-vidrio';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';

@Component({
  selector: 'ayde-pagina-acceso',
  imports: [FormsModule, TarjetaVidrio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="contenedor-acceso">
      <div class="encabezado">
        <p class="insignia">Espacio privado</p>
        <h1 class="titulo-marca">AYDE</h1>
        <p class="subtitulo">Inicia sesión para entrar a nuestro espacio compartido.</p>
      </div>

      <ayde-tarjeta-vidrio>
        <form class="formulario" (ngSubmit)="enviar()" novalidate>
          <div class="campo">
            <label for="correo">Correo electrónico</label>
            <input
              id="correo"
              name="correo"
              type="email"
              autocomplete="email"
              required
              [ngModel]="correo()"
              (ngModelChange)="correo.set($event)"
              placeholder="nombre@ejemplo.com"
            />
          </div>

          <div class="campo">
            <label for="contrasena">Contraseña</label>
            <input
              id="contrasena"
              name="contrasena"
              type="password"
              autocomplete="current-password"
              required
              [ngModel]="contrasena()"
              (ngModelChange)="contrasena.set($event)"
              placeholder="••••••••"
            />
          </div>

          @if (errorVisible()) {
            <p class="mensaje-error" role="alert">{{ errorVisible() }}</p>
          }

          <button
            type="submit"
            class="boton-principal"
            [disabled]="servicioAutenticacion.cargando()"
          >
            {{ servicioAutenticacion.cargando() ? 'Ingresando...' : 'Entrar' }}
          </button>
        </form>
      </ayde-tarjeta-vidrio>
    </main>
  `,
  styles: `
    .contenedor-acceso {
      min-height: 100dvh;
      display: grid;
      place-content: center;
      gap: 1.5rem;
      padding: 1.5rem;
      max-width: 26rem;
      margin-inline: auto;
    }

    .encabezado {
      text-align: center;
      display: grid;
      gap: 0.4rem;
    }

    .insignia {
      margin: 0;
      font-size: 0.78rem;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--azul-cielo);
    }

    .titulo-marca {
      margin: 0;
      font-size: clamp(2.5rem, 8vw, 3.25rem);
      letter-spacing: 0.14em;
      background: linear-gradient(135deg, var(--crema) 0%, var(--rosa-tulipan) 55%, var(--azul-cielo) 100%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    .subtitulo {
      margin: 0;
      color: var(--texto-secundario);
      font-size: 0.95rem;
    }

    .formulario {
      display: grid;
      gap: 1rem;
    }

    .campo {
      display: grid;
      gap: 0.4rem;
    }

    label {
      font-size: 0.88rem;
      color: var(--texto-secundario);
    }

    input {
      min-height: var(--area-tactil-minima);
      padding: 0.75rem 0.9rem;
      border-radius: var(--radio-sm);
      border: 1px solid var(--borde-vidrio);
      background: rgba(15, 24, 66, 0.55);
      color: var(--texto-principal);
    }

    .mensaje-error {
      margin: 0;
      font-size: 0.88rem;
      color: var(--color-error);
    }

    .boton-principal {
      min-height: var(--area-tactil-minima);
      margin-top: 0.35rem;
      border: 0;
      border-radius: var(--radio-sm);
      background: linear-gradient(135deg, var(--azul-cielo) 0%, var(--kuromi) 100%);
      color: var(--crema);
      font-weight: 600;
      cursor: pointer;
      transition: transform var(--transicion-rapida), opacity var(--transicion-rapida);
    }

    .boton-principal:active {
      transform: scale(0.98);
    }

    .boton-principal:disabled {
      opacity: 0.65;
      cursor: progress;
    }
  `,
})
export class PaginaAcceso {
  protected readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly enrutador = inject(Router);

  protected readonly correo = signal('');
  protected readonly contrasena = signal('');
  protected readonly errorValidacion = signal<string | null>(null);

  protected errorVisible(): string | null {
    return this.errorValidacion() ?? this.servicioAutenticacion.error();
  }

  protected async enviar(): Promise<void> {
    const validacion = esquemaCredencialesAcceso.safeParse({
      correo: this.correo(),
      contrasena: this.contrasena(),
    });

    if (!validacion.success) {
      this.errorValidacion.set(
        validacion.error.issues[0]?.message ?? 'Revisa los datos ingresados.',
      );
      return;
    }

    this.errorValidacion.set(null);
    const ingresoExitoso = await this.servicioAutenticacion.iniciarSesion(validacion.data);
    if (ingresoExitoso) {
      await this.enrutador.navigateByUrl('/');
    }
  }
}
