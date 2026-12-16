import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IconoSf, type NombreIconoSf } from '../../compartido/icono-sf/icono-sf';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';

@Component({
  selector: 'ayde-pagina-proximamente',
  imports: [RouterLink, IconoSf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-proximamente.html',
  styleUrl: './pagina-proximamente.scss',
})
export class PaginaProximamente {
  private readonly ruta = inject(ActivatedRoute);
  private readonly escenario = inject(ServicioEscenario);

  protected readonly titulo: string =
    (this.ruta.snapshot.data['titulo'] as string | undefined) ?? 'Próximamente';
  protected readonly descripcion: string =
    (this.ruta.snapshot.data['descripcion'] as string | undefined) ??
    'Estamos preparando este espacio con mucho cariño.';
  protected readonly icono: NombreIconoSf =
    (this.ruta.snapshot.data['icono'] as NombreIconoSf | undefined) ?? 'destello';

  constructor() {
    this.escenario.activarEscena('cielo-nocturno');
  }
}
