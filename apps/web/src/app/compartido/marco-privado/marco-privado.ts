import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioMensajes } from '../../nucleo/servicio-mensajes';
import { IconoSf, type NombreIconoSf } from '../icono-sf/icono-sf';

interface EnlaceNavegacion {
  readonly ruta: string;
  readonly etiqueta: string;
  readonly etiquetaMovil: string;
  readonly icono: NombreIconoSf;
  readonly exacto: boolean;
  readonly mostrarNoLeidos?: boolean;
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
    etiquetaMovil: 'Calendario',
    icono: 'calendario',
    exacto: false,
  },
];

@Component({
  selector: 'ayde-marco-privado',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, IconoSf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './marco-privado.html',
  styleUrl: './marco-privado.scss',
})
export class MarcoPrivado {
  protected readonly servicioMensajes = inject(ServicioMensajes);
  private readonly servicioAutenticacion = inject(ServicioAutenticacion);
  private readonly enrutador = inject(Router);

  protected readonly enlaces = ENLACES_NAVEGACION;

  constructor() {
    void this.servicioMensajes.cargar();
  }

  protected async cerrarSesion(): Promise<void> {
    await this.servicioAutenticacion.cerrarSesion();
    await this.enrutador.navigateByUrl('/acceso');
  }
}
