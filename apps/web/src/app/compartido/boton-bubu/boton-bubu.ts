import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'ayde-boton-bubu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './boton-bubu.html',
  styleUrl: './boton-bubu.scss',
})
export class BotonBubu {
  readonly etiqueta = input.required<string>();
  readonly tipo = input<'button' | 'submit'>('button');
  readonly deshabilitado = input<boolean>(false);
  readonly compacto = input<boolean>(false);
  readonly pulsado = output<void>();
}
