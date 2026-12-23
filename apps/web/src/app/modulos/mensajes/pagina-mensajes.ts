import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { esquemaCrearMensaje, type TipoMensaje } from '@ayde/contratos';
import { BotonBubu } from '../../compartido/boton-bubu/boton-bubu';
import { IconoSf } from '../../compartido/icono-sf/icono-sf';
import type { Mensaje } from '../../dominio/entidades/mensaje';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioMensajes } from '../../nucleo/servicio-mensajes';
import { ServicioNotificacionesPush } from '../../nucleo/servicio-notificaciones-push';

type PestanaBandeja = 'recibidos' | 'programados' | 'enviados';

interface OpcionFrecuencia {
  readonly valor: string;
  readonly etiqueta: string;
}

const OPCIONES_FRECUENCIA: readonly OpcionFrecuencia[] = [
  { valor: 'FREQ=DAILY;INTERVAL=1', etiqueta: 'Cada día' },
  { valor: 'FREQ=WEEKLY;INTERVAL=1', etiqueta: 'Cada semana' },
  { valor: 'FREQ=MONTHLY;INTERVAL=1', etiqueta: 'Cada mes' },
  { valor: 'FREQ=YEARLY;INTERVAL=1', etiqueta: 'Cada año' },
];

const ETIQUETAS_ESTADO: Record<Mensaje['estado'], string> = {
  borrador: 'Borrador',
  programado: 'Programado',
  enviando: 'Enviando',
  enviado: 'Enviado',
  leido: 'Leído',
  fallido: 'No entregado',
};

@Component({
  selector: 'ayde-pagina-mensajes',
  imports: [FormsModule, RouterLink, BotonBubu, IconoSf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-mensajes.html',
  styleUrl: './pagina-mensajes.scss',
})
export class PaginaMensajes {
  protected readonly servicioMensajes = inject(ServicioMensajes);
  protected readonly servicioPush = inject(ServicioNotificacionesPush);
  private readonly autenticacion = inject(ServicioAutenticacion);
  private readonly rutaActiva = inject(ActivatedRoute);
  private readonly escenario = inject(ServicioEscenario);

  protected readonly opcionesFrecuencia = OPCIONES_FRECUENCIA;

  protected readonly pestana = signal<PestanaBandeja>('recibidos');
  protected readonly busqueda = signal('');
  protected readonly mensajeAbiertoId = signal<string | null>(null);
  protected readonly mostrarRedactor = signal(false);

  protected readonly titulo = signal('');
  protected readonly cuerpo = signal('');
  protected readonly tipo = signal<TipoMensaje>('instantaneo');
  protected readonly fechaHoraLocal = signal('');
  protected readonly recurrencia = signal('FREQ=DAILY;INTERVAL=1');
  protected readonly ocultarVistaPrevia = signal(false);
  protected readonly errorFormulario = signal<string | null>(null);
  protected readonly avisoExito = signal<string | null>(null);

  protected readonly programados = computed(() =>
    this.servicioMensajes
      .enviados()
      .filter((m) => m.estado === 'programado' && m.tipo !== 'instantaneo'),
  );

  protected readonly proximoProgramado = computed(() => this.programados()[0] ?? null);

  protected readonly mensajesVisibles = computed(() => {
    const actual = this.pestana();
    const base =
      actual === 'recibidos'
        ? this.servicioMensajes.recibidos()
        : actual === 'programados'
          ? this.programados()
          : this.servicioMensajes.enviados();

    const filtro = this.busqueda().trim().toLowerCase();
    if (!filtro) {
      return base;
    }
    return base.filter(
      (m) =>
        m.cuerpo.toLowerCase().includes(filtro) ||
        (m.titulo ?? '').toLowerCase().includes(filtro),
    );
  });

  protected readonly mensajeAbierto = computed(() => {
    const id = this.mensajeAbiertoId();
    if (id) {
      return this.servicioMensajes.mensajes().find((m) => m.id === id) ?? null;
    }
    return this.mensajesVisibles()[0] ?? null;
  });

  protected readonly esMioElAbierto = computed(() => {
    const abierto = this.mensajeAbierto();
    const uid = this.autenticacion.usuarioActual()?.id;
    return Boolean(abierto && uid && abierto.remitenteId === uid);
  });

  constructor() {
    this.escenario.restaurarEscenaPreferida();
    void this.servicioMensajes.cargar();
    void this.servicioPush.verificarEstado();

    const abrirId = this.rutaActiva.snapshot.queryParamMap.get('abrir');
    if (abrirId) {
      this.mensajeAbiertoId.set(abrirId);
    }

    effect(() => {
      const idExplicito = this.mensajeAbiertoId();
      if (!idExplicito) {
        return;
      }
      const abierto = this.servicioMensajes.mensajes().find((m) => m.id === idExplicito);
      const uid = this.autenticacion.usuarioActual()?.id;
      if (abierto && uid && abierto.destinatarioId === uid && abierto.leidoEn === null) {
        void this.servicioMensajes.marcarComoLeido(abierto.id);
      }
    });
  }

  protected cambiarPestana(nueva: PestanaBandeja): void {
    this.pestana.set(nueva);
    this.mostrarRedactor.set(false);
    this.mensajeAbiertoId.set(null);
  }

  protected abrirMensaje(mensaje: Mensaje): void {
    this.mostrarRedactor.set(false);
    this.mensajeAbiertoId.set(mensaje.id);
    const uid = this.autenticacion.usuarioActual()?.id;
    if (uid && mensaje.destinatarioId === uid && mensaje.leidoEn === null) {
      void this.servicioMensajes.marcarComoLeido(mensaje.id);
    }
  }

  protected abrirRedactor(tituloInicial = ''): void {
    this.mostrarRedactor.set(true);
    this.errorFormulario.set(null);
    this.avisoExito.set(null);
    if (tituloInicial) {
      this.titulo.set(tituloInicial);
    }
  }

  protected responderAbierto(): void {
    const actual = this.mensajeAbierto();
    const prefijo = actual?.titulo ? `Re: ${actual.titulo}` : 'Respuesta';
    this.abrirRedactor(prefijo.slice(0, 100));
  }

  protected cerrarRedactor(): void {
    this.mostrarRedactor.set(false);
    this.errorFormulario.set(null);
  }

  protected seleccionarTipo(nuevoTipo: TipoMensaje): void {
    this.tipo.set(nuevoTipo);
    this.errorFormulario.set(null);
  }

  protected async enviarMensajito(): Promise<void> {
    const tipoActual = this.tipo();
    let programadoEnIso: string | null = null;

    if (tipoActual === 'programado' || tipoActual === 'recurrente') {
      const valorLocal = this.fechaHoraLocal().trim();
      if (!valorLocal) {
        this.errorFormulario.set('Elige fecha y hora para programar este mensajito.');
        return;
      }
      const fecha = new Date(valorLocal);
      if (Number.isNaN(fecha.getTime())) {
        this.errorFormulario.set('La fecha y hora elegidas no son válidas.');
        return;
      }
      programadoEnIso = fecha.toISOString();
    }

    const validacion = esquemaCrearMensaje.safeParse({
      titulo: this.titulo().trim() ? this.titulo().trim() : null,
      cuerpo: this.cuerpo(),
      tipo: tipoActual,
      ocultarVistaPrevia: this.ocultarVistaPrevia(),
      programadoEn: programadoEnIso,
      recurrencia: tipoActual === 'recurrente' ? this.recurrencia() : null,
    });

    if (!validacion.success) {
      this.errorFormulario.set(
        validacion.error.issues[0]?.message ?? 'Revisa tu mensajito antes de enviarlo.',
      );
      return;
    }

    this.errorFormulario.set(null);
    const enviado = await this.servicioMensajes.enviarMensaje(validacion.data);
    if (enviado) {
      this.titulo.set('');
      this.cuerpo.set('');
      this.fechaHoraLocal.set('');
      this.tipo.set('instantaneo');
      this.ocultarVistaPrevia.set(false);
      this.mostrarRedactor.set(false);
      this.pestana.set(tipoActual === 'instantaneo' ? 'enviados' : 'programados');
      this.mensajeAbiertoId.set(enviado.id);
      this.avisoExito.set(
        tipoActual === 'instantaneo'
          ? 'Mensajito enviado.'
          : 'Mensajito programado en nuestra historia.',
      );
    } else {
      this.errorFormulario.set(
        this.servicioMensajes.error() ?? 'No fue posible enviar este mensajito.',
      );
    }
  }

  protected async eliminarMensajeAbierto(): Promise<void> {
    const abierto = this.mensajeAbierto();
    if (!abierto) {
      return;
    }
    const eliminado = await this.servicioMensajes.eliminarMensaje(abierto.id);
    if (eliminado) {
      this.mensajeAbiertoId.set(null);
    }
  }

  protected etiquetaEstado(estado: Mensaje['estado']): string {
    return ETIQUETAS_ESTADO[estado];
  }

  protected esNoLeido(mensaje: Mensaje): boolean {
    const uid = this.autenticacion.usuarioActual()?.id;
    return Boolean(
      uid &&
        mensaje.destinatarioId === uid &&
        mensaje.leidoEn === null &&
        mensaje.estado !== 'leido',
    );
  }

  protected formatearFechaHora(fechaIso: string): string {
    const fecha = new Date(fechaIso);
    if (Number.isNaN(fecha.getTime())) {
      return '';
    }
    return new Intl.DateTimeFormat('es', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
      .format(fecha)
      .replace(/\./g, '');
  }
}
