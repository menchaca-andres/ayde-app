import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CALIDADES_GRAFICAS } from '@ayde/tokens-diseno';
import { TarjetaVidrio } from '../../compartido/tarjeta-vidrio/tarjeta-vidrio';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioTema } from '../../temas/servicio-tema';

interface ModuloResumen {
  readonly titulo: string;
  readonly descripcion: string;
  readonly estado: string;
}

@Component({
  selector: 'ayde-pagina-inicio',
  imports: [RouterLink, TarjetaVidrio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-inicio.html',
  styleUrl: './pagina-inicio.scss',
})
export class PaginaInicio {
  protected readonly servicioContador = inject(ServicioContadorHitos);
  protected readonly servicioTema = inject(ServicioTema);
  private readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly escenario = inject(ServicioEscenario);
  private readonly enrutador = inject(Router);

  protected readonly nivelesCalidad = CALIDADES_GRAFICAS;

  protected readonly modulos: readonly ModuloResumen[] = [
    {
      titulo: 'Mensajitos',
      descripcion: 'Notas instantáneas, programadas y recurrentes con notificación push.',
      estado: 'Fase 2',
    },
    {
      titulo: 'Cuentos',
      descripcion: 'Historias ilustradas con escenas 3D y lectura offline.',
      estado: 'Fase 3',
    },
    {
      titulo: 'Calendario compartido',
      descripcion: 'Citas, fechas especiales y recordatorios sincronizados.',
      estado: 'Fase 4',
    },
  ];

  constructor() {
    this.escenario.activarEscena('cielo-nocturno');
    void this.servicioContador.cargar();
  }

  protected async cerrarSesion(): Promise<void> {
    await this.servicioAutenticacion.cerrarSesion();
    await this.enrutador.navigateByUrl('/acceso');
  }
}
