import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { esquemaCrearHito } from '@ayde/contratos';
import { BotonDudu } from '../../compartido/boton-dudu/boton-dudu';
import { IconoSf, type NombreIconoSf } from '../../compartido/icono-sf/icono-sf';
import { TarjetaVidrio } from '../../compartido/tarjeta-vidrio/tarjeta-vidrio';
import type { Hito } from '../../dominio/entidades/hito';
import {
  calcularContadorRelacion,
  obtenerFechaLocalIso,
} from '../../dominio/servicios/calculadora-contador';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';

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
  selector: 'ayde-pagina-contador',
  imports: [FormsModule, BotonDudu, IconoSf, TarjetaVidrio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-contador.html',
  styleUrl: './pagina-contador.scss',
})
export class PaginaContador {
  protected readonly servicioContador = inject(ServicioContadorHitos);
  private readonly escenario = inject(ServicioEscenario);
  private readonly referenciaDestruccion = inject(DestroyRef);

  protected readonly Math = Math;

  protected readonly mostrarFormulario = signal(false);
  protected readonly titulo = signal('');
  protected readonly descripcion = signal('');
  protected readonly fechaObjetivo = signal('');
  protected readonly archivoFotoNueva = signal<File | null>(null);
  protected readonly vistaPreviaFoto = signal<string | null>(null);
  protected readonly guardandoRecuerdo = signal(false);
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

  protected readonly rangoFechas = computed(() => {
    const r = this.resumenVisible();
    return `${formatearFechaCorta(r.fechaInicio)} — ${formatearFechaCorta(r.fechaActualLocal)}`;
  });

  constructor() {
    this.escenario.restaurarEscenaPreferida();
    void this.servicioContador.cargar();
    this.referenciaDestruccion.onDestroy(() => this.limpiarVistaPrevia());
  }

  protected obtenerUrlFotoHito(hito: Hito): string | null {
    const id = hito.fotoRecursoId;
    return id ? (this.servicioContador.urlsFotos()[id] ?? null) : null;
  }

  protected iconoHito(icono: string): NombreIconoSf {
    if (icono === 'corazon' || icono === 'flor' || icono === 'brujula' || icono === 'estrella') {
      return icono;
    }
    return 'trofeo';
  }

  protected alternarFormulario(): void {
    this.mostrarFormulario.update((abierto) => !abierto);
    this.errorFormulario.set(null);
    this.avisoExito.set(null);
    if (!this.mostrarFormulario()) {
      this.quitarFotoNueva();
    }
  }

  protected alSeleccionarFotoNueva(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    if (!archivo) {
      return;
    }
    this.limpiarVistaPrevia();
    this.archivoFotoNueva.set(archivo);
    if (typeof URL !== 'undefined') {
      this.vistaPreviaFoto.set(URL.createObjectURL(archivo));
    }
    entrada.value = '';
  }

  protected quitarFotoNueva(): void {
    this.limpiarVistaPrevia();
    this.archivoFotoNueva.set(null);
  }

  protected async alCambiarFotoHito(hitoId: string, evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    if (!archivo) {
      return;
    }
    this.avisoExito.set(null);
    const ok = await this.servicioContador.actualizarFotoHito(hitoId, archivo);
    if (ok) {
      this.avisoExito.set('Fotografía guardada en este recuerdo.');
    }
    entrada.value = '';
  }

  protected async guardarRecuerdo(): Promise<void> {
    const validacionBase = esquemaCrearHito.safeParse({
      titulo: this.titulo(),
      descripcion: this.descripcion().trim() ? this.descripcion().trim() : null,
      fechaObjetivo: this.fechaObjetivo() ? this.fechaObjetivo() : null,
      icono: 'corazon',
    });

    if (!validacionBase.success) {
      this.errorFormulario.set(
        validacionBase.error.issues[0]?.message ?? 'Revisa los datos del recuerdo.',
      );
      return;
    }

    this.errorFormulario.set(null);
    this.guardandoRecuerdo.set(true);

    try {
      let fotoRecursoId: string | null = null;
      const archivo = this.archivoFotoNueva();
      if (archivo) {
        fotoRecursoId = await this.servicioContador.subirFotoRecuerdo(archivo);
        if (!fotoRecursoId) {
          this.errorFormulario.set(
            this.servicioContador.error() ?? 'No fue posible subir la fotografía.',
          );
          return;
        }
      }

      const guardado = await this.servicioContador.crearHitoPersonalizado({
        ...validacionBase.data,
        fotoRecursoId,
      });

      if (guardado) {
        this.titulo.set('');
        this.descripcion.set('');
        this.fechaObjetivo.set('');
        this.quitarFotoNueva();
        this.mostrarFormulario.set(false);
        this.avisoExito.set('Recuerdo guardado en nuestra historia.');
      } else {
        this.errorFormulario.set(
          this.servicioContador.error() ?? 'No fue posible guardar este recuerdo.',
        );
      }
    } finally {
      this.guardandoRecuerdo.set(false);
    }
  }

  private limpiarVistaPrevia(): void {
    const previa = this.vistaPreviaFoto();
    if (previa && typeof URL !== 'undefined' && previa.startsWith('blob:')) {
      URL.revokeObjectURL(previa);
    }
    this.vistaPreviaFoto.set(null);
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
