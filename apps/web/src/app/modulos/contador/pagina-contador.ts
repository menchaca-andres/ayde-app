import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { esquemaActualizarHito, esquemaCrearHito } from '@ayde/contratos';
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
import { ServicioVisorFoto } from '../../nucleo/servicio-visor-foto';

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
  private readonly visorFoto = inject(ServicioVisorFoto);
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

  // Estado de edición inline de un recuerdo existente
  protected readonly hitoEditandoId = signal<string | null>(null);
  protected readonly editTitulo = signal('');
  protected readonly editDescripcion = signal('');
  protected readonly editFechaObjetivo = signal('');
  protected readonly editArchivoFoto = signal<File | null>(null);
  protected readonly editVistaPrevia = signal<string | null>(null);
  protected readonly editQuitarFoto = signal(false);
  protected readonly guardandoEdicion = signal(false);
  protected readonly errorEdicion = signal<string | null>(null);
  protected readonly hitoRecienAcomodadoId = signal<string | null>(null);

  private temporizadorAcomodo: ReturnType<typeof setTimeout> | null = null;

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
    this.referenciaDestruccion.onDestroy(() => {
      this.limpiarVistaPrevia();
      this.limpiarVistaPreviaEdicion();
      if (this.temporizadorAcomodo) {
        clearTimeout(this.temporizadorAcomodo);
      }
    });
  }

  protected nombreTransicion(id: string): string {
    return `hito-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  }

  protected obtenerUrlFotoHito(hito: Hito): string | null {
    const id = hito.fotoRecursoId;
    return id ? (this.servicioContador.urlsFotos()[id] ?? null) : null;
  }

  protected abrirFotoHito(hito: Hito, url: string): void {
    this.visorFoto.abrir({
      url,
      titulo: hito.titulo,
      subtitulo: hito.fechaObjetivo ? this.formatearFecha(hito.fechaObjetivo) : null,
    });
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

  protected iniciarEdicionHito(hito: Hito): void {
    this.limpiarVistaPreviaEdicion();
    this.hitoEditandoId.set(hito.id);
    this.editTitulo.set(hito.titulo);
    this.editDescripcion.set(hito.descripcion ?? '');
    this.editFechaObjetivo.set(hito.fechaObjetivo ?? '');
    this.editArchivoFoto.set(null);
    this.editQuitarFoto.set(false);
    this.errorEdicion.set(null);
    this.avisoExito.set(null);
  }

  protected cancelarEdicionHito(): void {
    this.limpiarVistaPreviaEdicion();
    this.hitoEditandoId.set(null);
    this.editArchivoFoto.set(null);
    this.editQuitarFoto.set(false);
    this.errorEdicion.set(null);
  }

  protected alSeleccionarFotoEdicion(evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    if (!archivo) {
      return;
    }
    this.limpiarVistaPreviaEdicion();
    this.editArchivoFoto.set(archivo);
    this.editQuitarFoto.set(false);
    if (typeof URL !== 'undefined') {
      this.editVistaPrevia.set(URL.createObjectURL(archivo));
    }
    entrada.value = '';
  }

  protected marcarQuitarFotoEdicion(): void {
    this.limpiarVistaPreviaEdicion();
    this.editArchivoFoto.set(null);
    this.editQuitarFoto.set(true);
  }

  protected async guardarEdicionHito(hito: Hito): Promise<void> {
    const validacion = esquemaActualizarHito.safeParse({
      titulo: this.editTitulo(),
      descripcion: this.editDescripcion().trim() ? this.editDescripcion().trim() : null,
      fechaObjetivo: this.editFechaObjetivo() ? this.editFechaObjetivo() : null,
    });

    if (!validacion.success) {
      this.errorEdicion.set(
        validacion.error.issues[0]?.message ?? 'Revisa los datos del recuerdo.',
      );
      return;
    }

    this.errorEdicion.set(null);
    this.guardandoEdicion.set(true);

    try {
      let fotoRecursoId: string | null | undefined = undefined;
      const archivo = this.editArchivoFoto();
      if (archivo) {
        const subidoId = await this.servicioContador.subirFotoRecuerdo(archivo);
        if (!subidoId) {
          this.errorEdicion.set(
            this.servicioContador.error() ?? 'No fue posible subir la fotografía.',
          );
          return;
        }
        fotoRecursoId = subidoId;
      } else if (this.editQuitarFoto()) {
        fotoRecursoId = null;
      }

      const payload = {
        ...validacion.data,
        ...(fotoRecursoId !== undefined ? { fotoRecursoId } : {}),
      };

      const ejecutarActualizacion = () => this.servicioContador.actualizarHito(hito.id, payload);
      const docConTransicion =
        typeof document !== 'undefined'
          ? (document as Document & {
              startViewTransition?: (cb: () => void | Promise<void>) => { finished: Promise<void> };
            })
          : null;

      let ok = false;
      if (docConTransicion?.startViewTransition) {
        const transicion = docConTransicion.startViewTransition(async () => {
          ok = await ejecutarActualizacion();
        });
        await transicion.finished.catch(() => undefined);
      } else {
        ok = await ejecutarActualizacion();
      }

      if (ok) {
        this.cancelarEdicionHito();
        this.avisoExito.set('Recuerdo actualizado y acomodado por fecha.');
        this.destacarHitoAcomodado(hito.id);
      } else {
        this.errorEdicion.set(
          this.servicioContador.error() ?? 'No fue posible actualizar este recuerdo.',
        );
      }
    } finally {
      this.guardandoEdicion.set(false);
    }
  }

  private destacarHitoAcomodado(hitoId: string): void {
    this.hitoRecienAcomodadoId.set(hitoId);
    if (this.temporizadorAcomodo) {
      clearTimeout(this.temporizadorAcomodo);
    }
    this.temporizadorAcomodo = setTimeout(() => {
      this.hitoRecienAcomodadoId.set(null);
      this.temporizadorAcomodo = null;
    }, 1500);
  }

  private limpiarVistaPreviaEdicion(): void {
    const previa = this.editVistaPrevia();
    if (previa && typeof URL !== 'undefined' && previa.startsWith('blob:')) {
      URL.revokeObjectURL(previa);
    }
    this.editVistaPrevia.set(null);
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
