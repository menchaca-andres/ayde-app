import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { EstrategiaReusoPestanas } from '../../nucleo/estrategia-reuso-pestanas';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioCalendario } from '../../nucleo/servicio-calendario';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioCuentos } from '../../nucleo/servicio-cuentos';
import { ServicioMensajes } from '../../nucleo/servicio-mensajes';
import { ServicioNotificacionesPush } from '../../nucleo/servicio-notificaciones-push';
import { ServicioPerfilesRelacion } from '../../nucleo/servicio-perfiles-relacion';
import { ServicioScrollEscritorio } from '../../nucleo/servicio-scroll-escritorio';
import { ServicioTema } from '../../temas/servicio-tema';
import { IconoSf, type NombreIconoSf } from '../icono-sf/icono-sf';
import { VisorFoto } from '../visor-foto/visor-foto';

interface EnlaceNavegacion {
  readonly ruta: string;
  readonly etiqueta: string;
  readonly etiquetaMovil: string;
  readonly icono: NombreIconoSf;
  readonly exacto: boolean;
  readonly mostrarNoLeidos?: boolean;
  readonly mostrarAvatar?: boolean;
}

const ENLACES_NAVEGACION: readonly EnlaceNavegacion[] = [
  { ruta: '/', etiqueta: 'Inicio', etiquetaMovil: 'Inicio', icono: 'inicio', exacto: true },
  {
    ruta: '/contador',
    etiqueta: 'Contador',
    etiquetaMovil: 'Contador',
    icono: 'contador',
    exacto: false,
  },
  {
    ruta: '/mensajes',
    etiqueta: 'Mensajitos',
    etiquetaMovil: 'Mensajes',
    icono: 'mensajes',
    exacto: false,
    mostrarNoLeidos: true,
  },
  {
    ruta: '/cuentos',
    etiqueta: 'Cuentos',
    etiquetaMovil: 'Cuentos',
    icono: 'cuentos',
    exacto: false,
  },
  {
    ruta: '/calendario',
    etiqueta: 'Calendario',
    etiquetaMovil: 'Agenda',
    icono: 'calendario',
    exacto: false,
  },
  {
    ruta: '/perfil',
    etiqueta: 'Perfil',
    etiquetaMovil: 'Perfil',
    icono: 'usuario',
    exacto: false,
    mostrarAvatar: true,
  },
];

@Component({
  selector: 'ayde-marco-privado',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, IconoSf, VisorFoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marco-privado.html',
  styleUrl: './marco-privado.scss',
})
export class MarcoPrivado {
  protected readonly servicioMensajes = inject(ServicioMensajes);
  protected readonly servicioPerfiles = inject(ServicioPerfilesRelacion);
  protected readonly servicioTema = inject(ServicioTema);
  private readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly servicioContador = inject(ServicioContadorHitos);
  private readonly servicioCuentos = inject(ServicioCuentos);
  private readonly servicioCalendario = inject(ServicioCalendario);
  private readonly servicioPush = inject(ServicioNotificacionesPush);
  private readonly reusoPestanas = inject(EstrategiaReusoPestanas);
  protected readonly scrollEscritorio = inject(ServicioScrollEscritorio);
  private readonly enrutador = inject(Router);

  protected readonly enlaces = ENLACES_NAVEGACION;

  constructor() {
    // Precarga una sola vez al entrar a la app; Realtime mantiene todo al día sin recargas.
    void this.servicioContador.cargar();
    void this.servicioMensajes.cargar();
    void this.servicioCuentos.cargar();
    void this.servicioCalendario.cargar();
    void this.servicioPerfiles.cargar();
    void this.servicioPush.verificarEstado();
  }

  protected async cerrarSesion(): Promise<void> {
    this.reusoPestanas.limpiarCache();
    await this.servicioAutenticacion.cerrarSesion();
    await this.enrutador.navigateByUrl('/acceso');
  }
}
