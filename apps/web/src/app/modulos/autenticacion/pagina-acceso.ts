import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { esquemaCredencialesAcceso } from '@ayde/contratos';
import { BotonBubu } from '../../compartido/boton-bubu/boton-bubu';
import { IconoSf } from '../../compartido/icono-sf/icono-sf';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';

@Component({
  selector: 'ayde-pagina-acceso',
  imports: [FormsModule, BotonBubu, IconoSf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-acceso.html',
  styleUrl: './pagina-acceso.scss',
})
export class PaginaAcceso {
  protected readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly escenario = inject(ServicioEscenario);
  private readonly enrutador = inject(Router);

  protected readonly correo = signal('');
  protected readonly contrasena = signal('');
  protected readonly mostrarContrasena = signal(false);
  protected readonly mantenerSesion = signal(true);
  protected readonly errorValidacion = signal<string | null>(null);

  constructor() {
    this.escenario.activarEscena('cielo-nocturno');
  }

  protected alternarContrasena(): void {
    this.mostrarContrasena.update((visible) => !visible);
  }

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
