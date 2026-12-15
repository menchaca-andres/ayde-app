import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconoSf, type NombreIconoSf } from '../icono-sf/icono-sf';

@Component({
  selector: 'ayde-boton-funcional',
  imports: [IconoSf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './boton-funcional.html',
  styleUrl: './boton-funcional.scss',
})
export class BotonFuncional {
  readonly etiqueta = input.required<string>();
  readonly icono = input<NombreIconoSf | null>(null);
  readonly tipo = input<'button' | 'submit'>('button');
  readonly deshabilitado = input<boolean>(false);
  readonly pulsado = output<void>();
}
