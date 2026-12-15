import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BotonBubu } from '../../compartido/boton-bubu/boton-bubu';
import { TarjetaVidrio } from '../../compartido/tarjeta-vidrio/tarjeta-vidrio';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { CLAVE_BIENVENIDA_VISTA, guardarAlmacenLocal } from '../../nucleo/almacen-local';
import { SIGNIFICADOS_AYDE, type SignificadoLetra } from './significados-ayde';

@Component({
  selector: 'ayde-pagina-bienvenida',
  imports: [BotonBubu, TarjetaVidrio],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-bienvenida.html',
  styleUrl: './pagina-bienvenida.scss',
})
export class PaginaBienvenida {
  private readonly escenario = inject(ServicioEscenario);
  private readonly enrutador = inject(Router);

  protected readonly significados = SIGNIFICADOS_AYDE;
  protected readonly letraSeleccionada = signal<SignificadoLetra | null>(null);
  protected readonly descubiertas = signal<ReadonlySet<SignificadoLetra['letra']>>(new Set());

  protected readonly todasDescubiertas = computed(
    () => this.descubiertas().size === this.significados.length,
  );

  constructor() {
    this.escenario.activarEscena('bienvenida-ayde');
  }

  protected estaDescubierta(letra: SignificadoLetra['letra']): boolean {
    return this.descubiertas().has(letra);
  }

  protected seleccionarLetra(item: SignificadoLetra, evento: MouseEvent): void {
    this.letraSeleccionada.set(item);

    const siguiente = new Set(this.descubiertas());
    siguiente.add(item.letra);
    this.descubiertas.set(siguiente);

    const ancho = typeof window !== 'undefined' && window.innerWidth > 0 ? window.innerWidth : 1;
    const alto = typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 1;
    const xNormalizado = evento.clientX > 0 ? evento.clientX / ancho : 0.5;
    const yNormalizado = evento.clientY > 0 ? evento.clientY / alto : 0.45;
    this.escenario.emitirToque(xNormalizado, yNormalizado);
  }

  protected async continuarAlInicio(): Promise<void> {
    guardarAlmacenLocal(CLAVE_BIENVENIDA_VISTA, '1');
    await this.enrutador.navigateByUrl('/');
  }
}
