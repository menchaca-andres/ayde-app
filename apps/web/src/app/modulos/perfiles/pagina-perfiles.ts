import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import type { ModoConteo } from '@ayde/contratos';
import { CALIDADES_GRAFICAS, TEMAS, type IdentificadorTema } from '@ayde/tokens-diseno';
import { BotonFuncional } from '../../compartido/boton-funcional/boton-funcional';
import { IconoSf } from '../../compartido/icono-sf/icono-sf';
import {
  analizarFechaPura,
  obtenerFechaIsoEnZona,
  obtenerZonaHorariaLocal,
} from '../../dominio/servicios/calculadora-calendario';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import type { IdentificadorEscena } from '../../graficos/registro';
import { EstrategiaReusoPestanas } from '../../nucleo/estrategia-reuso-pestanas';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioCalendario } from '../../nucleo/servicio-calendario';
import {
  ServicioPerfilesRelacion,
  calcularResumenCumpleanos,
} from '../../nucleo/servicio-perfiles-relacion';
import { ServicioTema } from '../../temas/servicio-tema';

function formatearFechaLarga(fechaIso: string | null | undefined): string {
  if (!fechaIso) {
    return 'Sin fecha registrada';
  }
  const partes = analizarFechaPura(fechaIso);
  if (!partes) {
    return fechaIso;
  }
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia)));
}

@Component({
  selector: 'ayde-pagina-perfiles',
  imports: [FormsModule, IconoSf, BotonFuncional],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-perfiles.html',
  styleUrl: './pagina-perfiles.scss',
})
export class PaginaPerfiles {
  protected readonly servicioPerfiles = inject(ServicioPerfilesRelacion);
  protected readonly servicioTema = inject(ServicioTema);
  protected readonly escenario = inject(ServicioEscenario);
  private readonly servicioCalendario = inject(ServicioCalendario);
  private readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly reusoPestanas = inject(EstrategiaReusoPestanas);
  private readonly enrutador = inject(Router);

  protected readonly nivelesCalidad = CALIDADES_GRAFICAS;
  protected readonly opcionesTema = Object.values(TEMAS);
  protected readonly opcionesEscena: readonly { id: IdentificadorEscena; nombre: string }[] = [
    { id: 'cielo-nocturno', nombre: 'Luciérnagas' },
    { id: 'faroles', nombre: 'Faroles' },
    { id: 'tulipanes', nombre: 'Tulipanes' },
  ];

  protected readonly hoyIso = obtenerFechaIsoEnZona(new Date(), obtenerZonaHorariaLocal());

  // Formulario de perfil propio
  protected readonly nombreVisible = signal('');
  protected readonly fechaNacimiento = signal('');
  protected readonly zonaHoraria = signal(obtenerZonaHorariaLocal());
  protected readonly avisoPerfil = signal<string | null>(null);

  // Formulario de relación compartida
  protected readonly fechaInicioRelacion = signal('');
  protected readonly modoConteo = signal<ModoConteo>('dia_1');
  protected readonly avisoRelacion = signal<string | null>(null);
  protected readonly avisoCumpleCalendario = signal<string | null>(null);

  private perfilHidratadoId: string | null = null;
  private relacionHidratadaId: string | null = null;

  protected readonly resumenCumplePropio = computed(() =>
    calcularResumenCumpleanos(
      this.fechaNacimiento() || this.servicioPerfiles.perfilPropio()?.fechaNacimiento,
      this.hoyIso,
    ),
  );

  protected readonly resumenCumplePareja = computed(() =>
    calcularResumenCumpleanos(this.servicioPerfiles.perfilPareja()?.fechaNacimiento, this.hoyIso),
  );

  protected readonly urlAvatarPropio = computed<string | null>(() => {
    const id = this.servicioPerfiles.perfilPropio()?.avatarRecursoId;
    return id ? (this.servicioPerfiles.urlsAvatar()[id] ?? null) : null;
  });

  protected readonly urlAvatarPareja = computed<string | null>(() => {
    const id = this.servicioPerfiles.perfilPareja()?.avatarRecursoId;
    return id ? (this.servicioPerfiles.urlsAvatar()[id] ?? null) : null;
  });

  constructor() {
    this.escenario.restaurarEscenaPreferida();
    void this.servicioPerfiles.cargar();

    effect(() => {
      const propio = this.servicioPerfiles.perfilPropio();
      if (propio && this.perfilHidratadoId !== propio.id) {
        this.perfilHidratadoId = propio.id;
        this.nombreVisible.set(propio.nombreVisible);
        this.fechaNacimiento.set(propio.fechaNacimiento ?? '');
        this.zonaHoraria.set(propio.zonaHoraria || obtenerZonaHorariaLocal());
      }
    });

    effect(() => {
      const rel = this.servicioPerfiles.relacion();
      if (rel && this.relacionHidratadaId !== `${rel.id}:${rel.fechaInicio}:${rel.modoConteo}`) {
        this.relacionHidratadaId = `${rel.id}:${rel.fechaInicio}:${rel.modoConteo}`;
        this.fechaInicioRelacion.set(rel.fechaInicio);
        this.modoConteo.set(rel.modoConteo);
      }
    });
  }

  protected async guardarPerfil(): Promise<void> {
    this.avisoPerfil.set(null);
    const ok = await this.servicioPerfiles.guardarPerfilPropio({
      nombreVisible: this.nombreVisible(),
      fechaNacimiento: this.fechaNacimiento().trim() || null,
      zonaHoraria: this.zonaHoraria().trim() || obtenerZonaHorariaLocal(),
    });
    if (ok) {
      this.avisoPerfil.set('Tu perfil se guardó y sincronizó.');
    }
  }

  protected async alCambiarFotoPerfil(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    if (!archivo) {
      return;
    }
    this.avisoPerfil.set(null);
    const ok = await this.servicioPerfiles.subirFotoPerfil(archivo);
    if (ok) {
      this.avisoPerfil.set('Fotografía actualizada en formato WebP.');
    }
    entrada.value = '';
  }

  protected usarZonaDispositivo(): void {
    this.zonaHoraria.set(obtenerZonaHorariaLocal());
  }

  protected async guardarRelacion(): Promise<void> {
    this.avisoRelacion.set(null);
    const ok = await this.servicioPerfiles.actualizarRelacion({
      fechaInicio: this.fechaInicioRelacion(),
      modoConteo: this.modoConteo(),
    });
    if (ok) {
      this.avisoRelacion.set(
        'Fecha de inicio actualizada para ambos. El contador y los hitos ya se recalcularon.',
      );
    }
  }

  protected async agregarCumpleanosParejaAlCalendario(): Promise<void> {
    const pareja = this.servicioPerfiles.perfilPareja();
    if (!pareja?.fechaNacimiento) {
      return;
    }
    this.avisoCumpleCalendario.set(null);

    const creado = await this.servicioCalendario.crearEvento({
      titulo: `Cumpleaños de ${pareja.nombreVisible}`,
      descripcion: 'Celebrar este día tan especial juntos.',
      todoElDia: true,
      fecha: pareja.fechaNacimiento,
      zonaHoraria: obtenerZonaHorariaLocal(),
      rrule: 'FREQ=YEARLY;INTERVAL=1',
      minutosRecordatorio: 1440,
      categoria: 'aniversario',
    });

    if (creado) {
      this.avisoCumpleCalendario.set('Cumpleaños guardado con recordatorio anual en el calendario.');
    }
  }

  protected formatearFecha(fechaIso: string | null | undefined): string {
    return formatearFechaLarga(fechaIso);
  }

  protected inicialNombre(nombre: string | null | undefined): string {
    return (nombre?.trim().charAt(0) || 'A').toUpperCase();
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
