import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { esquemaCrearHito } from '@ayde/contratos';
import { TarjetaVidrio } from '../../compartido/tarjeta-vidrio/tarjeta-vidrio';
import {
  calcularContadorRelacion,
  obtenerFechaLocalIso,
} from '../../dominio/servicios/calculadora-contador';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';

type IconoHito = 'estrella' | 'corazon' | 'flor' | 'brujula';

const OPCIONES_ICONO: readonly { readonly id: IconoHito; readonly etiqueta: string }[] = [
  { id: 'corazon', etiqueta: 'Corazón' },
  { id: 'estrella', etiqueta: 'Estrella' },
  { id: 'flor', etiqueta: 'Flor' },
  { id: 'brujula', etiqueta: 'Viaje' },
];

@Component({
  selector: 'ayde-pagina-contador',
  imports: [FormsModule, RouterLink, TarjetaVidrio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-contador.html',
  styleUrl: './pagina-contador.scss',
})
export class PaginaContador {
  protected readonly servicioContador = inject(ServicioContadorHitos);
  private readonly escenario = inject(ServicioEscenario);

  protected readonly Math = Math;
  protected readonly opcionesIcono = OPCIONES_ICONO;

  protected readonly mostrarFormulario = signal(false);
  protected readonly titulo = signal('');
  protected readonly descripcion = signal('');
  protected readonly fechaObjetivo = signal('');
  protected readonly iconoSeleccionado = signal<IconoHito>('corazon');
  protected readonly errorFormulario = signal<string | null>(null);
  protected readonly avisoExito = signal<string | null>(null);

  protected readonly resumenVisible = computed(() => {
    const delServidor = this.servicioContador.resumen();
    if (delServidor) {
      return delServidor;
    }
    const zona = 'UTC';
    return calcularContadorRelacion({
      relacionId: 'vista-previa',
      fechaInicio: '2025-02-14',
      fechaActualLocal: obtenerFechaLocalIso(new Date(), zona),
      zonaHoraria: zona,
      modoConteo: 'dia_1',
      hitos: this.servicioContador.hitos(),
    });
  });

  constructor() {
    this.escenario.activarEscena('cielo-nocturno');
    void this.servicioContador.cargar();
  }

  protected alternarFormulario(): void {
    this.mostrarFormulario.update((abierto) => !abierto);
    this.errorFormulario.set(null);
    this.avisoExito.set(null);
  }

  protected async guardarRecuerdo(): Promise<void> {
    const validacion = esquemaCrearHito.safeParse({
      titulo: this.titulo(),
      descripcion: this.descripcion().trim() ? this.descripcion().trim() : null,
      fechaObjetivo: this.fechaObjetivo() ? this.fechaObjetivo() : null,
      icono: this.iconoSeleccionado(),
    });

    if (!validacion.success) {
      this.errorFormulario.set(
        validacion.error.issues[0]?.message ?? 'Revisa los datos del recuerdo.',
      );
      return;
    }

    this.errorFormulario.set(null);
    const guardado = await this.servicioContador.crearHitoPersonalizado(validacion.data);
    if (guardado) {
      this.titulo.set('');
      this.descripcion.set('');
      this.fechaObjetivo.set('');
      this.mostrarFormulario.set(false);
      this.avisoExito.set('Recuerdo guardado en nuestra historia.');
    } else {
      this.errorFormulario.set(
        this.servicioContador.error() ?? 'No fue posible guardar este recuerdo.',
      );
    }
  }

  protected formatearFecha(fechaIso: string): string {
    const [anioTexto, mesTexto, diaTexto] = fechaIso.split('-');
    const fecha = new Date(Date.UTC(Number(anioTexto), Number(mesTexto) - 1, Number(diaTexto)));
    return new Intl.DateTimeFormat('es', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(fecha);
  }
}
