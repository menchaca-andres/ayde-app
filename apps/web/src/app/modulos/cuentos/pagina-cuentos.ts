import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  esquemaCrearCuento,
  esquemaGuardarCapitulo,
  type BloqueCuento,
} from '@ayde/contratos';
import { BotonBubu } from '../../compartido/boton-bubu/boton-bubu';
import { IconoSf } from '../../compartido/icono-sf/icono-sf';
import type { Cuento } from '../../dominio/entidades/cuento';
import { ServicioEscenario } from '../../graficos/motor/servicio-escenario';
import { esIdentificadorEscenaValido } from '../../graficos/registro';
import { VisorEscena3d } from '../../graficos/visor/visor-escena-3d';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioCuentos } from '../../nucleo/servicio-cuentos';

@Component({
  selector: 'ayde-pagina-cuentos',
  imports: [FormsModule, BotonBubu, IconoSf, VisorEscena3d],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-cuentos.html',
  styleUrl: './pagina-cuentos.scss',
})
export class PaginaCuentos {
  protected readonly servicioCuentos = inject(ServicioCuentos);
  private readonly autenticacion = inject(ServicioAutenticacion);
  private readonly escenario = inject(ServicioEscenario);

  protected readonly cuentoActivoId = signal<string | null>(null);
  protected readonly capituloIndice = signal(0);
  protected readonly modoLectura = signal(false);
  protected readonly modoEditor = signal(false);
  protected readonly mostrandoNuevoCuento = signal(false);

  protected readonly nuevoTitulo = signal('');
  protected readonly nuevoResumen = signal('');

  protected readonly tituloCapituloEdicion = signal('');
  protected readonly bloquesEdicion = signal<BloqueCuento[]>([]);
  protected readonly capituloEdicionId = signal<string | undefined>(undefined);
  protected readonly estadoGuardado = signal<string | null>(null);
  protected readonly errorFormulario = signal<string | null>(null);

  protected readonly cuentoActivo = computed<Cuento | null>(() => {
    const id = this.cuentoActivoId();
    const todos = this.servicioCuentos.cuentos();
    if (id) {
      return todos.find((c) => c.id === id) ?? todos[0] ?? null;
    }
    return todos[0] ?? null;
  });

  protected readonly capitulosActivos = computed(() => {
    const cuento = this.cuentoActivo();
    if (!cuento) {
      return [];
    }
    return this.servicioCuentos.capitulosPorCuento()[cuento.id] ?? [];
  });

  protected readonly capituloActual = computed(() => {
    const lista = this.capitulosActivos();
    if (lista.length === 0) {
      return null;
    }
    const indiceSeguro = Math.min(this.capituloIndice(), lista.length - 1);
    return lista[indiceSeguro] ?? null;
  });

  protected readonly porcentajeLectura = computed(() => {
    const total = this.capitulosActivos().length;
    if (total === 0) {
      return 0;
    }
    return Math.round(((Math.min(this.capituloIndice(), total - 1) + 1) / total) * 100);
  });

  protected readonly soyAutorActivo = computed(() => {
    const cuento = this.cuentoActivo();
    const uid = this.autenticacion.usuarioActual()?.id;
    return Boolean(cuento && uid && cuento.autorId === uid);
  });

  protected readonly tieneEfectoPetalos = computed(() => {
    if (this.modoLectura()) {
      return false;
    }
    return Boolean(
      this.capituloActual()?.bloques.some((b) => b.tipo === 'efecto' && b.nombre === 'petalos'),
    );
  });

  protected readonly urlPortadaActiva = computed(() => {
    const cuento = this.cuentoActivo();
    if (cuento?.portadaRecursoId) {
      const local = this.servicioCuentos.urlsMedios()[cuento.portadaRecursoId];
      if (local) {
        return local;
      }
    }
    return '/imagenes/cuento-tulipanes.jpg';
  });

  constructor() {
    this.escenario.restaurarEscenaPreferida();
    void this.servicioCuentos.cargar();

    effect(() => {
      const cuento = this.cuentoActivo();
      if (cuento) {
        void this.servicioCuentos.cargarCapitulos(cuento.id);
        if (cuento.portadaRecursoId) {
          void this.servicioCuentos.resolverUrlImagenOffline(cuento.portadaRecursoId);
        }
      }
    });

    effect(() => {
      const capitulo = this.capituloActual();
      if (!capitulo) {
        return;
      }
      for (const bloque of capitulo.bloques) {
        if (bloque.tipo === 'imagen') {
          void this.servicioCuentos.resolverUrlImagenOffline(bloque.recursoId);
        }
      }
    });

    effect(() => {
      if (this.modoLectura()) {
        this.escenario.desactivarEscena();
        return;
      }
      const bloqueEscena = this.capituloActual()?.bloques.find((b) => b.tipo === 'escena3d');
      if (
        bloqueEscena &&
        bloqueEscena.tipo === 'escena3d' &&
        esIdentificadorEscenaValido(bloqueEscena.escenaId)
      ) {
        this.escenario.activarEscena(bloqueEscena.escenaId);
      } else {
        this.escenario.restaurarEscenaPreferida();
      }
    });
  }

  protected seleccionarCuento(cuentoId: string): void {
    this.cuentoActivoId.set(cuentoId);
    this.capituloIndice.set(0);
    this.modoEditor.set(false);
    this.mostrandoNuevoCuento.set(false);
  }

  protected seleccionarCapitulo(indice: number): void {
    this.capituloIndice.set(indice);
    this.modoEditor.set(false);
  }

  protected siguienteCapitulo(): void {
    const total = this.capitulosActivos().length;
    if (this.capituloIndice() + 1 < total) {
      this.capituloIndice.update((i) => i + 1);
    }
  }

  protected alternarModoLectura(): void {
    this.modoLectura.update((activo) => !activo);
  }

  protected abrirNuevoCuento(): void {
    this.mostrandoNuevoCuento.update((v) => !v);
    this.errorFormulario.set(null);
  }

  protected async crearCuento(): Promise<void> {
    const validacion = esquemaCrearCuento.safeParse({
      titulo: this.nuevoTitulo(),
      resumen: this.nuevoResumen().trim() || null,
      temaId: 'romantico',
    });

    if (!validacion.success) {
      this.errorFormulario.set(validacion.error.issues[0]?.message ?? 'Revisa el título.');
      return;
    }

    this.errorFormulario.set(null);
    const creado = await this.servicioCuentos.crearBorrador(validacion.data);
    if (creado) {
      this.nuevoTitulo.set('');
      this.nuevoResumen.set('');
      this.mostrandoNuevoCuento.set(false);
      this.cuentoActivoId.set(creado.id);
      this.abrirEditorCapitulo(true);
    } else {
      this.errorFormulario.set(this.servicioCuentos.error() ?? 'No se pudo crear el cuento.');
    }
  }

  protected abrirEditorCapitulo(esNuevo = false): void {
    this.errorFormulario.set(null);
    this.estadoGuardado.set(null);

    if (esNuevo || !this.capituloActual()) {
      const siguientePosicion = this.capitulosActivos().length + 1;
      this.capituloEdicionId.set(undefined);
      this.tituloCapituloEdicion.set(`Capítulo ${siguientePosicion}: `);
      this.bloquesEdicion.set([{ tipo: 'texto', markdown: '' }]);
    } else {
      const actual = this.capituloActual()!;
      this.capituloEdicionId.set(actual.id);
      this.tituloCapituloEdicion.set(actual.titulo);
      this.bloquesEdicion.set(actual.bloques.map((b) => ({ ...b })));
    }

    this.modoEditor.set(true);
  }

  protected cerrarEditor(): void {
    this.modoEditor.set(false);
    this.errorFormulario.set(null);
  }

  protected agregarBloque(tipo: 'texto' | 'cita' | 'efecto' | 'separador'): void {
    const nuevo: BloqueCuento =
      tipo === 'texto'
        ? { tipo: 'texto', markdown: '' }
        : tipo === 'cita'
          ? { tipo: 'cita', texto: '' }
          : tipo === 'efecto'
            ? { tipo: 'efecto', nombre: 'petalos' }
            : { tipo: 'separador' };

    this.bloquesEdicion.update((lista) => [...lista, nuevo]);
  }

  protected agregarEscena3d(escenaId: 'faroles' | 'tulipanes'): void {
    this.bloquesEdicion.update((lista) => [...lista, { tipo: 'escena3d', escenaId }]);
  }

  protected actualizarTextoBloque(indice: number, valor: string): void {
    this.bloquesEdicion.update((lista) =>
      lista.map((bloque, i) => {
        if (i !== indice) {
          return bloque;
        }
        if (bloque.tipo === 'texto') {
          return { ...bloque, markdown: valor };
        }
        if (bloque.tipo === 'cita') {
          return { ...bloque, texto: valor };
        }
        return bloque;
      }),
    );
  }

  protected eliminarBloque(indice: number): void {
    this.bloquesEdicion.update((lista) => lista.filter((_, i) => i !== indice));
  }

  protected async alSeleccionarFoto(evento: Event): Promise<void> {
    const entrada = evento.target as HTMLInputElement;
    const archivo = entrada.files?.[0];
    const cuento = this.cuentoActivo();
    if (!archivo || !cuento) {
      return;
    }

    const recurso = await this.servicioCuentos.subirFotoParaCuento(archivo, cuento.id);
    if (recurso) {
      this.bloquesEdicion.update((lista) => [
        ...lista,
        { tipo: 'imagen', recursoId: recurso.id, pie: '' },
      ]);
      this.estadoGuardado.set('Fotografía optimizada en WebP y guardada sin conexión.');
    } else {
      this.errorFormulario.set(this.servicioCuentos.error() ?? 'No se pudo subir la fotografía.');
    }
    entrada.value = '';
  }

  protected async guardarCapituloActual(): Promise<boolean> {
    const cuento = this.cuentoActivo();
    if (!cuento) {
      return false;
    }

    const bloquesLimpios = this.bloquesEdicion().filter((b) => {
      if (b.tipo === 'texto') {
        return b.markdown.trim().length > 0;
      }
      if (b.tipo === 'cita') {
        return b.texto.trim().length > 0;
      }
      return true;
    });

    const posicion = this.capituloEdicionId()
      ? (this.capitulosActivos().find((c) => c.id === this.capituloEdicionId())?.posicion ?? 1)
      : this.capitulosActivos().length + 1;

    const validacion = esquemaGuardarCapitulo.safeParse({
      titulo: this.tituloCapituloEdicion(),
      posicion,
      bloques: bloquesLimpios,
    });

    if (!validacion.success) {
      this.errorFormulario.set(
        validacion.error.issues[0]?.message ?? 'Revisa los campos del capítulo.',
      );
      return false;
    }

    this.errorFormulario.set(null);
    const guardado = await this.servicioCuentos.guardarCapitulo(
      cuento.id,
      validacion.data,
      this.capituloEdicionId(),
    );

    if (guardado) {
      this.capituloEdicionId.set(guardado.id);
      this.estadoGuardado.set('Borrador guardado.');
      const idx = this.capitulosActivos().findIndex((c) => c.id === guardado.id);
      if (idx >= 0) {
        this.capituloIndice.set(idx);
      }
      return true;
    }

    this.errorFormulario.set(this.servicioCuentos.error() ?? 'No se pudo guardar el capítulo.');
    return false;
  }

  protected async guardarYPublicar(): Promise<void> {
    const cuento = this.cuentoActivo();
    if (!cuento) {
      return;
    }
    const ok = await this.guardarCapituloActual();
    if (!ok) {
      return;
    }
    if (cuento.estado === 'borrador') {
      const publicado = await this.servicioCuentos.publicarCuento(cuento.id);
      if (!publicado) {
        this.errorFormulario.set(this.servicioCuentos.error() ?? 'No se pudo publicar.');
        return;
      }
    }
    this.modoEditor.set(false);
  }

  protected obtenerUrlRecurso(recursoId: string): string | null {
    return this.servicioCuentos.urlsMedios()[recursoId] ?? null;
  }
}
