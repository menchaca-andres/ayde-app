import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { CategoriaEventoCalendario } from '@ayde/contratos';
import { CALIDADES_GRAFICAS, TEMAS, type IdentificadorTema } from '@ayde/tokens-diseno';
import { IconoSf, type NombreIconoSf } from '../../compartido/icono-sf/icono-sf';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import type { IdentificadorEscena } from '../../graficos/registro';
import { EstrategiaReusoPestanas } from '../../nucleo/estrategia-reuso-pestanas';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioCalendario } from '../../nucleo/servicio-calendario';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioCuentos } from '../../nucleo/servicio-cuentos';
import { ServicioMensajes } from '../../nucleo/servicio-mensajes';
import { ServicioNotificacionesPush } from '../../nucleo/servicio-notificaciones-push';
import { ServicioPerfilesRelacion } from '../../nucleo/servicio-perfiles-relacion';
import { ServicioTema } from '../../temas/servicio-tema';

interface DiaCalendarioMini {
  readonly clave: string;
  readonly numero: number | null;
  readonly esHoy: boolean;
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

function construirMesActual(): { nombreMes: string; celdas: readonly DiaCalendarioMini[] } {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = ahora.getMonth();
  const hoy = ahora.getDate();

  const nombreMes = new Intl.DateTimeFormat('es', { month: 'long' })
    .format(new Date(anio, mes, 1))
    .toUpperCase();

  const primerDiaSemana = (new Date(anio, mes, 1).getDay() + 6) % 7; // Lunes = 0
  const totalDias = new Date(anio, mes + 1, 0).getDate();

  const celdas: DiaCalendarioMini[] = [];
  for (let i = 0; i < primerDiaSemana; i++) {
    celdas.push({ clave: `vacio-${i}`, numero: null, esHoy: false });
  }
  for (let dia = 1; dia <= totalDias; dia++) {
    celdas.push({ clave: `dia-${dia}`, numero: dia, esHoy: dia === hoy });
  }

  return { nombreMes, celdas };
}

@Component({
  selector: 'ayde-pagina-inicio',
  imports: [RouterLink, IconoSf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-inicio.html',
  styleUrl: './pagina-inicio.scss',
})
export class PaginaInicio {
  protected readonly servicioContador = inject(ServicioContadorHitos);
  protected readonly servicioCalendario = inject(ServicioCalendario);
  protected readonly servicioCuentos = inject(ServicioCuentos);
  protected readonly servicioMensajes = inject(ServicioMensajes);
  protected readonly servicioPerfiles = inject(ServicioPerfilesRelacion);
  protected readonly servicioPush = inject(ServicioNotificacionesPush);
  protected readonly servicioTema = inject(ServicioTema);
  protected readonly escenario = inject(ServicioEscenario);
  private readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly reusoPestanas = inject(EstrategiaReusoPestanas);
  private readonly enrutador = inject(Router);

  protected readonly Math = Math;
  protected readonly nivelesCalidad = CALIDADES_GRAFICAS;
  protected readonly opcionesTema = Object.values(TEMAS);
  protected readonly opcionesEscena: readonly { id: IdentificadorEscena; nombre: string }[] = [
    { id: 'cielo-nocturno', nombre: 'Luciérnagas' },
    { id: 'faroles', nombre: 'Faroles' },
    { id: 'tulipanes', nombre: 'Tulipanes' },
  ];
  protected readonly diasSemana = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  protected readonly calendarioActual = construirMesActual();

  protected readonly rangoFechas = computed(() => {
    const resumen = this.servicioContador.resumen();
    if (!resumen) {
      return null;
    }
    return `${formatearFechaCorta(resumen.fechaInicio)} — ${formatearFechaCorta(resumen.fechaActualLocal)}`;
  });

  protected readonly logrosDestacados = computed(() =>
    this.servicioContador.hitosDesbloqueados().slice(0, 3),
  );

  protected readonly mensajeDestacado = computed(() => {
    const recibidos = this.servicioMensajes.recibidos();
    if (recibidos.length > 0) {
      return recibidos[0] ?? null;
    }
    return this.servicioMensajes.mensajes()[0] ?? null;
  });

  protected readonly proximoProgramado = computed(() =>
    this.servicioMensajes
      .enviados()
      .find((m) => m.estado === 'programado' && m.tipo !== 'instantaneo') ?? null,
  );

  protected readonly cuentoDestacado = computed(
    () => this.servicioCuentos.publicados()[0] ?? this.servicioCuentos.cuentos()[0] ?? null,
  );

  protected readonly proximasMisiones = computed(() =>
    this.servicioCalendario.proximasOcurrencias().slice(0, 3),
  );

  constructor() {
    this.escenario.restaurarEscenaPreferida();
    void this.servicioContador.cargar();
    void this.servicioMensajes.cargar();
    void this.servicioCuentos.cargar();
    void this.servicioCalendario.cargar();
    void this.servicioPerfiles.cargar();
    void this.servicioPush.verificarEstado();
  }

  protected iconoCategoriaEvento(categoria: CategoriaEventoCalendario): NombreIconoSf {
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

  protected iconoHito(icono: string): NombreIconoSf {
    if (icono === 'corazon' || icono === 'flor' || icono === 'brujula' || icono === 'estrella') {
      return icono;
    }
    return 'trofeo';
  }

  protected formatearHoraProgramada(fechaIso: string): string {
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

  protected cambiarTema(tema: IdentificadorTema): void {
    this.servicioTema.establecerTema(tema);
  }

  protected cambiarEscena(escenaId: IdentificadorEscena): void {
    if (this.servicioTema.calidadGrafica() === 'baja') {
      this.servicioTema.establecerCalidadGrafica('media');
    }
    this.escenario.establecerEscenaPreferida(escenaId);
  }

  protected async cerrarSesion(): Promise<void> {
    this.reusoPestanas.limpiarCache();
    await this.servicioAutenticacion.cerrarSesion();
    await this.enrutador.navigateByUrl('/acceso');
  }
}
