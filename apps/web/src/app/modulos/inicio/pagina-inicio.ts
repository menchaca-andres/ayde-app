import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CALIDADES_GRAFICAS } from '@ayde/tokens-diseno';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioTema } from '../../temas/servicio-tema';

interface ModuloResumen {
  readonly titulo: string;
  readonly descripcion: string;
  readonly estado: string;
}

function formatearFechaCorta(fechaIso: string): string {
  const [anioTexto, mesTexto, diaTexto] = fechaIso.split('-');
  const anio = Number(anioTexto);
  const mes = Number(mesTexto);
  const dia = Number(diaTexto);
  if (!anio || !mes || !dia) {
    return fechaIso;
  }

  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(fecha)
    .replace(/\./g, '');
}

@Component({
  selector: 'ayde-pagina-inicio',
  imports: [RouterLink],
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

  protected readonly rangoFechas = computed(() => {
    const resumen = this.servicioContador.resumen();
    if (!resumen) {
      return null;
    }
    return `${formatearFechaCorta(resumen.fechaInicio)} — ${formatearFechaCorta(resumen.fechaActualLocal)}`;
  });

  protected readonly modulos: readonly ModuloResumen[] = [
    {
      titulo: 'Mensajitos',
      descripcion: 'Notas cortas para llegar en el momento justo.',
      estado: 'Próximamente',
    },
    {
      titulo: 'Cuentos',
      descripcion: 'Historias ilustradas para leer sin prisas.',
      estado: 'Próximamente',
    },
    {
      titulo: 'Calendario',
      descripcion: 'Nuestras citas, viajes y fechas importantes.',
      estado: 'Próximamente',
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
