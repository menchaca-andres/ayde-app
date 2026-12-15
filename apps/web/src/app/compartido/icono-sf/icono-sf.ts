import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type NombreIconoSf =
  | 'inicio'
  | 'contador'
  | 'mensajes'
  | 'cuentos'
  | 'calendario'
  | 'corazon'
  | 'avion'
  | 'trofeo'
  | 'lluvia'
  | 'campana'
  | 'correo'
  | 'lapiz'
  | 'responder'
  | 'estrella'
  | 'salir'
  | 'mas'
  | 'flor'
  | 'brujula'
  | 'usuarios'
  | 'usuario'
  | 'candado'
  | 'escudo'
  | 'destello';

@Component({
  selector: 'ayde-icono-sf',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './icono-sf.html',
  styleUrl: './icono-sf.scss',
})
export class IconoSf {
  readonly nombre = input.required<NombreIconoSf>();
  readonly tamano = input<number>(18);
}
