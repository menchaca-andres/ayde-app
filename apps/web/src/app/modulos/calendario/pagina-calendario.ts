import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { CategoriaEventoCalendario } from '@ayde/contratos';
import { BotonFuncional } from '../../compartido/boton-funcional/boton-funcional';
import { IconoSf, type NombreIconoSf } from '../../compartido/icono-sf/icono-sf';
import type {
  EventoCalendario,
  OcurrenciaCalendario,
} from '../../dominio/entidades/evento-calendario';
import {
  analizarFechaPura,
  construirCuadriculaMes,
  construirSemanaCalendario,
  convertirPartesLocalesAUtc,
  expandirEventosEnRango,
  formatearFechaIso,
  obtenerFechaIsoEnZona,
  sumarDiasFechaPura,
} from '../../dominio/servicios/calculadora-calendario';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioCalendario } from '../../nucleo/servicio-calendario';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioNotificacionesPush } from '../../nucleo/servicio-notificaciones-push';

type VistaCalendario = 'mes' | 'semana' | 'agenda';
type FiltroMisiones = 'proximas' | 'dia';

interface OpcionSelect {
  readonly valor: string;
  readonly etiqueta: string;
}

function extraerHoraMinutoEnZona(isoUtc: string | null, zona: string): string {
  if (!isoUtc) {
    return '20:00';
  }
  const fecha = new Date(isoUtc);
  if (Number.isNaN(fecha.getTime())) {
    return '20:00';
  }
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: zona,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(fecha);
  const hora = partes.find((p) => p.type === 'hour')?.value ?? '20';
  const minuto = partes.find((p) => p.type === 'minute')?.value ?? '00';
  return `${hora}:${minuto}`;
}

@Component({
  selector: 'ayde-pagina-calendario',
  imports: [FormsModule, RouterLink, IconoSf, BotonFuncional],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-calendario.html',
  styleUrl: './pagina-calendario.scss',
})
export class PaginaCalendario {
  protected readonly servicioCalendario = inject(ServicioCalendario);
  protected readonly servicioPush = inject(ServicioNotificacionesPush);
  private readonly servicioContador = inject(ServicioContadorHitos);
  private readonly escenario = inject(ServicioEscenario);
  private readonly rutaActiva = inject(ActivatedRoute);

  private readonly modalRef = viewChild<ElementRef<HTMLDialogElement>>('modalEvento');

  protected readonly diasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  protected readonly categorias: readonly { valor: CategoriaEventoCalendario; etiqueta: string }[] = [
    { valor: 'cita', etiqueta: 'Cita romántica' },
    { valor: 'viaje', etiqueta: 'Viaje o escapada' },
    { valor: 'aniversario', etiqueta: 'Aniversario' },
    { valor: 'especial', etiqueta: 'Momento especial' },
    { valor: 'recordatorio', etiqueta: 'Recordatorio' },
  ];
  protected readonly opcionesRecurrencia: readonly OpcionSelect[] = [
    { valor: '', etiqueta: 'Sin repetición' },
    { valor: 'FREQ=DAILY;INTERVAL=1', etiqueta: 'Todos los días' },
    { valor: 'FREQ=WEEKLY;INTERVAL=1', etiqueta: 'Cada semana' },
    { valor: 'FREQ=WEEKLY;INTERVAL=2', etiqueta: 'Cada 2 semanas' },
    { valor: 'FREQ=MONTHLY;INTERVAL=1', etiqueta: 'Cada mes' },
    { valor: 'FREQ=YEARLY;INTERVAL=1', etiqueta: 'Cada año' },
  ];
  protected readonly opcionesRecordatorio: readonly OpcionSelect[] = [
    { valor: '', etiqueta: 'Sin recordatorio push' },
    { valor: '0', etiqueta: 'A la hora exacta' },
    { valor: '15', etiqueta: '15 minutos antes' },
    { valor: '30', etiqueta: '30 minutos antes' },
    { valor: '60', etiqueta: '1 hora antes' },
    { valor: '1440', etiqueta: '1 día antes' },
  ];

  protected readonly hoyIso = obtenerFechaIsoEnZona(new Date(), this.servicioCalendario.zonaLocal);
  private readonly hoyPartes = analizarFechaPura(this.hoyIso) ?? { anio: 2026, mes: 12, dia: 15 };

  protected readonly vistaActiva = signal<VistaCalendario>('mes');
  protected readonly filtroMisiones = signal<FiltroMisiones>('proximas');
  protected readonly anioVisible = signal(this.hoyPartes.anio);
  protected readonly mesVisible = signal(this.hoyPartes.mes - 1);
  protected readonly fechaSeleccionada = signal(this.hoyIso);

  // Estado del formulario en el modal nativo <dialog>
  protected readonly eventoEditandoId = signal<string | null>(null);
  protected readonly formTitulo = signal('');
  protected readonly formDescripcion = signal('');
  protected readonly formCategoria = signal<CategoriaEventoCalendario>('cita');
  protected readonly formTodoElDia = signal(false);
  protected readonly formFecha = signal(this.hoyIso);
  protected readonly formHoraInicio = signal('20:00');
  protected readonly formHoraFin = signal('22:00');
  protected readonly formRrule = signal('');
  protected readonly formRecordatorio = signal('30');
  protected readonly avisoFormulario = signal<string | null>(null);

  private presionFueraDelModal = false;

  protected readonly tituloMesVisible = computed(() =>
    new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(this.anioVisible(), this.mesVisible(), 1)))
      .toUpperCase(),
  );

  protected readonly ocurrenciasMesVisible = computed<readonly OcurrenciaCalendario[]>(() => {
    const inicioMes = formatearFechaIso(this.anioVisible(), this.mesVisible() + 1, 1);
    const inicioRango = sumarDiasFechaPura(inicioMes, -7);
    const finRango = sumarDiasFechaPura(inicioMes, 42);
    return expandirEventosEnRango(
      this.servicioCalendario.eventos(),
      inicioRango,
      finRango,
      this.servicioCalendario.zonaLocal,
    );
  });

  protected readonly celdasMes = computed(() =>
    construirCuadriculaMes(
      this.anioVisible(),
      this.mesVisible(),
      this.hoyIso,
      this.ocurrenciasMesVisible(),
    ),
  );

  protected readonly diasSemanaVisible = computed(() => {
    const ancla = this.fechaSeleccionada();
    const ocurrencias = expandirEventosEnRango(
      this.servicioCalendario.eventos(),
      sumarDiasFechaPura(ancla, -7),
      sumarDiasFechaPura(ancla, 7),
      this.servicioCalendario.zonaLocal,
    );
    return construirSemanaCalendario(ancla, this.hoyIso, ocurrencias);
  });

  protected readonly ocurrenciasDelDiaSeleccionado = computed<readonly OcurrenciaCalendario[]>(
    () => {
      const fecha = this.fechaSeleccionada();
      return expandirEventosEnRango(
        this.servicioCalendario.eventos(),
        fecha,
        fecha,
        this.servicioCalendario.zonaLocal,
      );
    },
  );

  protected readonly misionesPanelDerecho = computed<readonly OcurrenciaCalendario[]>(() => {
    if (this.filtroMisiones() === 'dia') {
      return this.ocurrenciasDelDiaSeleccionado();
    }
    return this.servicioCalendario.proximasOcurrencias().slice(0, 6);
  });

  constructor() {
    this.escenario.activarEscena('cielo-nocturno');
    void this.inicializar();
  }

  private async inicializar(): Promise<void> {
    await Promise.all([
      this.servicioContador.cargar(),
      this.servicioCalendario.cargar(),
      this.servicioPush.verificarEstado(),
    ]);

    const eventoIdQuery = this.rutaActiva.snapshot.queryParamMap.get('evento');
    if (eventoIdQuery) {
      const encontrado = this.servicioCalendario.eventos().find((e) => e.id === eventoIdQuery);
      if (encontrado) {
        this.abrirModalEdicion(encontrado);
      }
    }
  }

  protected cambiarVista(vista: VistaCalendario): void {
    this.vistaActiva.set(vista);
  }

  protected irAHoy(): void {
    this.anioVisible.set(this.hoyPartes.anio);
    this.mesVisible.set(this.hoyPartes.mes - 1);
    this.fechaSeleccionada.set(this.hoyIso);
  }

  protected navegarAnterior(): void {
    if (this.vistaActiva() === 'semana') {
      const nueva = sumarDiasFechaPura(this.fechaSeleccionada(), -7);
      this.sincronizarAncla(nueva);
      return;
    }
    const mes = this.mesVisible();
    if (mes === 0) {
      this.mesVisible.set(11);
      this.anioVisible.update((a) => a - 1);
    } else {
      this.mesVisible.set(mes - 1);
    }
  }

  protected navegarSiguiente(): void {
    if (this.vistaActiva() === 'semana') {
      const nueva = sumarDiasFechaPura(this.fechaSeleccionada(), 7);
      this.sincronizarAncla(nueva);
      return;
    }
    const mes = this.mesVisible();
    if (mes === 11) {
      this.mesVisible.set(0);
      this.anioVisible.update((a) => a + 1);
    } else {
      this.mesVisible.set(mes + 1);
    }
  }

  protected seleccionarDia(fechaIso: string): void {
    this.sincronizarAncla(fechaIso);
    this.filtroMisiones.set('dia');
  }

  protected abrirModalNuevo(fechaPredefinida?: string): void {
    const fecha = fechaPredefinida ?? this.fechaSeleccionada();
    this.eventoEditandoId.set(null);
    this.formTitulo.set('');
    this.formDescripcion.set('');
    this.formCategoria.set('cita');
    this.formTodoElDia.set(false);
    this.formFecha.set(fecha);
    this.formHoraInicio.set('20:00');
    this.formHoraFin.set('22:00');
    this.formRrule.set('');
    this.formRecordatorio.set('30');
    this.avisoFormulario.set(null);
    this.mostrarDialogo();
  }

  protected abrirModalEdicion(evento: EventoCalendario): void {
    const zona = evento.zonaHoraria || this.servicioCalendario.zonaLocal;
    const fechaBase = evento.todoElDia
      ? (evento.fecha ?? this.fechaSeleccionada())
      : evento.iniciaEn
        ? obtenerFechaIsoEnZona(new Date(evento.iniciaEn), zona)
        : this.fechaSeleccionada();

    this.eventoEditandoId.set(evento.id);
    this.formTitulo.set(evento.titulo);
    this.formDescripcion.set(evento.descripcion);
    this.formCategoria.set(evento.categoria);
    this.formTodoElDia.set(evento.todoElDia);
    this.formFecha.set(fechaBase);
    this.formHoraInicio.set(extraerHoraMinutoEnZona(evento.iniciaEn, zona));
    this.formHoraFin.set(extraerHoraMinutoEnZona(evento.terminaEn ?? evento.iniciaEn, zona));
    this.formRrule.set(evento.rrule ?? '');
    this.formRecordatorio.set(
      evento.minutosRecordatorio !== null ? String(evento.minutosRecordatorio) : '',
    );
    this.avisoFormulario.set(null);
    this.mostrarDialogo();
  }

  protected cerrarModal(): void {
    const dialogo = this.modalRef()?.nativeElement;
    if (dialogo?.open) {
      dialogo.close('cancel');
    }
  }

  protected alCerrarModal(): void {
    const dialogo = this.modalRef()?.nativeElement;
    if (dialogo) {
      dialogo.returnValue = '';
    }
  }

  protected alPresionarModal(evento: PointerEvent): void {
    if ('closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const dialogo = this.modalRef()?.nativeElement;
    this.presionFueraDelModal = dialogo ? this.esClicFuera(evento, dialogo) : false;
  }

  protected alSoltarModal(evento: PointerEvent): void {
    if ('closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const dialogo = this.modalRef()?.nativeElement;
    if (dialogo && this.presionFueraDelModal && this.esClicFuera(evento, dialogo)) {
      dialogo.close();
    }
    this.presionFueraDelModal = false;
  }

  protected async guardarEvento(): Promise<void> {
    this.avisoFormulario.set(null);
    const fechaPartes = analizarFechaPura(this.formFecha());
    if (!fechaPartes) {
      this.avisoFormulario.set('Elige una fecha válida.');
      return;
    }

    const zona = this.servicioCalendario.zonaLocal;
    const todoElDia = this.formTodoElDia();
    let iniciaEn: string | null = null;
    let terminaEn: string | null = null;

    if (!todoElDia) {
      const [hIni = 20, mIni = 0] = this.formHoraInicio().split(':').map(Number);
      const [hFin = 22, mFin = 0] = this.formHoraFin().split(':').map(Number);
      const inicioUtc = convertirPartesLocalesAUtc(
        { anio: fechaPartes.anio, mes: fechaPartes.mes, dia: fechaPartes.dia, hora: hIni, minuto: mIni, segundo: 0 },
        zona,
      );
      const finUtc = convertirPartesLocalesAUtc(
        { anio: fechaPartes.anio, mes: fechaPartes.mes, dia: fechaPartes.dia, hora: hFin, minuto: mFin, segundo: 0 },
        zona,
      );
      if (finUtc.getTime() < inicioUtc.getTime()) {
        this.avisoFormulario.set('La hora de fin debe ser posterior a la hora de inicio.');
        return;
      }
      iniciaEn = inicioUtc.toISOString();
      terminaEn = finUtc.toISOString();
    }

    const entrada = {
      titulo: this.formTitulo(),
      descripcion: this.formDescripcion(),
      todoElDia,
      fecha: todoElDia ? this.formFecha() : null,
      iniciaEn,
      terminaEn,
      zonaHoraria: zona,
      rrule: this.formRrule().trim() || null,
      minutosRecordatorio: this.formRecordatorio() === '' ? null : Number(this.formRecordatorio()),
      categoria: this.formCategoria(),
    };

    const editando = this.eventoEditandoId();
    const resultado = editando
      ? await this.servicioCalendario.actualizarEvento(editando, entrada)
      : await this.servicioCalendario.crearEvento(entrada);

    if (resultado) {
      this.cerrarModal();
    } else {
      this.avisoFormulario.set(this.servicioCalendario.error() ?? 'No pudimos guardar el evento.');
    }
  }

  protected async eliminarEventoActual(): Promise<void> {
    const id = this.eventoEditandoId();
    if (!id) {
      return;
    }
    const ok = await this.servicioCalendario.eliminarEvento(id);
    if (ok) {
      this.cerrarModal();
    }
  }

  protected iconoCategoria(categoria: CategoriaEventoCalendario): NombreIconoSf {
    if (categoria === 'viaje') {
      return 'avion';
    }
    if (categoria === 'aniversario') {
      return 'trofeo';
    }
    if (categoria === 'especial') {
      return 'estrella';
    }
    if (categoria === 'recordatorio') {
      return 'campana';
    }
    return 'corazon';
  }

  protected formatearSubtituloOcurrencia(ocurrencia: OcurrenciaCalendario): string {
    const partes = analizarFechaPura(ocurrencia.fechaIso);
    const etiquetaFecha =
      ocurrencia.fechaIso === this.hoyIso
        ? 'Hoy'
        : partes
          ? new Intl.DateTimeFormat('es', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              timeZone: 'UTC',
            })
              .format(new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia)))
              .replace(/\./g, '')
          : ocurrencia.fechaIso;

    if (ocurrencia.evento.todoElDia || !ocurrencia.iniciaEnUtc) {
      return `${etiquetaFecha} · Todo el día`;
    }

    const hora = new Intl.DateTimeFormat('es', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: this.servicioCalendario.zonaLocal,
    }).format(new Date(ocurrencia.iniciaEnUtc));
    return `${etiquetaFecha}, ${hora}`;
  }

  protected formatearTituloDiaSeleccionado(): string {
    const partes = analizarFechaPura(this.fechaSeleccionada());
    if (!partes) {
      return this.fechaSeleccionada();
    }
    return new Intl.DateTimeFormat('es', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia)));
  }

  private sincronizarAncla(fechaIso: string): void {
    this.fechaSeleccionada.set(fechaIso);
    const partes = analizarFechaPura(fechaIso);
    if (partes) {
      this.anioVisible.set(partes.anio);
      this.mesVisible.set(partes.mes - 1);
    }
  }

  private mostrarDialogo(): void {
    const dialogo = this.modalRef()?.nativeElement;
    if (dialogo && !dialogo.open) {
      dialogo.showModal();
    }
  }

  private esClicFuera(evento: PointerEvent, dialogo: HTMLDialogElement): boolean {
    const r = dialogo.getBoundingClientRect();
    return (
      evento.clientX < r.left ||
      evento.clientX > r.right ||
      evento.clientY < r.top ||
      evento.clientY > r.bottom
    );
  }
}
