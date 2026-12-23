import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { BotonBubu } from '../../compartido/boton-bubu/boton-bubu';
import { IconoSf } from '../../compartido/icono-sf/icono-sf';
import { REPOSITORIO_MULTIMEDIA } from '../../dominio/tokens-inyeccion';
import { CLIENTE_SUPABASE } from '../../nucleo/cliente-supabase';
import { procesarImagenEnWorker } from '../../nucleo/procesador-imagenes';
import { ServicioAutenticacion } from '../../nucleo/servicio-autenticacion';
import { ServicioContadorHitos } from '../../nucleo/servicio-contador-hitos';
import { ServicioMensajes } from '../../nucleo/servicio-mensajes';
import { ServicioPerfilesRelacion } from '../../nucleo/servicio-perfiles-relacion';

interface SegmentoDibujo {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly color: string;
  readonly grosor: number;
}

interface ColorPincel {
  readonly hex: string;
  readonly nombre: string;
}

const FONDO_LIENZO = '#fdf6e8';

const COLORES_PINCEL: readonly ColorPincel[] = [
  { hex: '#241b18', nombre: 'Tinta' },
  { hex: '#e85a8a', nombre: 'Rosa' },
  { hex: '#c62848', nombre: 'Rojo' },
  { hex: '#2b6cb0', nombre: 'Azul' },
  { hex: '#d4912a', nombre: 'Miel' },
  { hex: FONDO_LIENZO, nombre: 'Borrador' },
];

const GROSORES_PINCEL: readonly { readonly valor: number; readonly etiqueta: string }[] = [
  { valor: 3, etiqueta: 'Fino' },
  { valor: 6, etiqueta: 'Medio' },
  { valor: 12, etiqueta: 'Grueso' },
];

@Component({
  selector: 'ayde-pagina-pizarra',
  imports: [FormsModule, RouterLink, IconoSf, BotonBubu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pagina-pizarra.html',
  styleUrl: './pagina-pizarra.scss',
})
export class PaginaPizarra implements AfterViewInit {
  private readonly cliente = inject(CLIENTE_SUPABASE);
  private readonly repoMultimedia = inject(REPOSITORIO_MULTIMEDIA);
  private readonly autenticacion = inject(ServicioAutenticacion);
  private readonly servicioPerfiles = inject(ServicioPerfilesRelacion);
  private readonly servicioContador = inject(ServicioContadorHitos);
  private readonly servicioMensajes = inject(ServicioMensajes);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly referenciaLienzo = viewChild<ElementRef<HTMLCanvasElement>>('lienzo');

  protected readonly colores = COLORES_PINCEL;
  protected readonly grosores = GROSORES_PINCEL;

  protected readonly colorActivo = signal<string>('#241b18');
  protected readonly grosorActivo = signal<number>(6);
  protected readonly notaDibujo = signal<string>('');
  protected readonly enviando = signal<boolean>(false);
  protected readonly parejaConectada = signal<boolean>(false);
  protected readonly tieneTrazos = signal<boolean>(false);
  protected readonly aviso = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  private ctx: CanvasRenderingContext2D | null = null;
  private dibujando = false;
  private ultimoPunto: { x: number; y: number } | null = null;
  private trazos: SegmentoDibujo[][] = [];
  private trazoActual: SegmentoDibujo[] = [];
  private canalRealtime: RealtimeChannel | null = null;
  private colaBroadcast: SegmentoDibujo[] = [];
  private temporizadorBroadcast: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    void this.servicioPerfiles.cargar();
    void this.servicioContador.cargar();

    this.referenciaDestruccion.onDestroy(() => {
      if (this.temporizadorBroadcast) {
        clearTimeout(this.temporizadorBroadcast);
      }
      if (this.canalRealtime && this.cliente) {
        void this.cliente.removeChannel(this.canalRealtime);
        this.canalRealtime = null;
      }
    });
  }

  ngAfterViewInit(): void {
    this.inicializarLienzo();
    void this.conectarPizarraEnVivo();
  }

  protected alIniciarTrazo(evento: PointerEvent): void {
    const lienzo = this.referenciaLienzo()?.nativeElement;
    if (!lienzo || !this.ctx) {
      return;
    }

    evento.preventDefault();
    lienzo.setPointerCapture?.(evento.pointerId);
    const punto = this.normalizarPunto(evento, lienzo);
    this.dibujando = true;
    this.ultimoPunto = punto;
    this.trazoActual = [];
    this.aviso.set(null);
    this.error.set(null);

    const segmento: SegmentoDibujo = {
      x0: punto.x,
      y0: punto.y,
      x1: punto.x + 0.0005,
      y1: punto.y + 0.0005,
      color: this.colorActivo(),
      grosor: this.grosorActivo(),
    };
    this.dibujarSegmento(segmento);
    this.trazoActual.push(segmento);
    this.tieneTrazos.set(true);
    this.encolarBroadcast(segmento);
  }

  protected alMoverTrazo(evento: PointerEvent): void {
    if (!this.dibujando || !this.ultimoPunto) {
      return;
    }
    const lienzo = this.referenciaLienzo()?.nativeElement;
    if (!lienzo || !this.ctx) {
      return;
    }

    evento.preventDefault();
    const punto = this.normalizarPunto(evento, lienzo);
    const segmento: SegmentoDibujo = {
      x0: this.ultimoPunto.x,
      y0: this.ultimoPunto.y,
      x1: punto.x,
      y1: punto.y,
      color: this.colorActivo(),
      grosor: this.grosorActivo(),
    };

    this.dibujarSegmento(segmento);
    this.trazoActual.push(segmento);
    this.ultimoPunto = punto;
    this.encolarBroadcast(segmento);
  }

  protected alTerminarTrazo(): void {
    if (!this.dibujando) {
      return;
    }
    this.dibujando = false;
    this.ultimoPunto = null;
    if (this.trazoActual.length > 0) {
      this.trazos.push(this.trazoActual);
      this.trazoActual = [];
    }
    this.vaciarColaBroadcast();
  }

  protected deshacerUltimoTrazo(): void {
    if (this.trazos.length === 0) {
      return;
    }
    this.trazos.pop();
    this.redibujarTodo();
    this.tieneTrazos.set(this.trazos.length > 0);
  }

  protected limpiarLienzo(difundir = true): void {
    this.trazos = [];
    this.trazoActual = [];
    this.tieneTrazos.set(false);
    this.pintarFondoLienzo();
    if (difundir && this.canalRealtime) {
      void this.canalRealtime.send({
        type: 'broadcast',
        event: 'limpiar',
        payload: {},
      });
    }
  }

  protected async enviarDibujoComoNotificacion(): Promise<void> {
    if (!this.tieneTrazos()) {
      this.error.set('Haz un trazo primero antes de enviar tu dibujito.');
      return;
    }

    const lienzo = this.referenciaLienzo()?.nativeElement;
    const usuarioId = this.autenticacion.usuarioActual()?.id;
    const relacionId =
      this.servicioPerfiles.relacion()?.id ?? this.servicioContador.resumen()?.relacionId;

    if (!lienzo || !usuarioId || !relacionId) {
      this.error.set('Aún estamos cargando tu sesión. Intenta en un segundo.');
      return;
    }

    this.enviando.set(true);
    this.error.set(null);
    this.aviso.set(null);

    try {
      const blobPng = await new Promise<Blob | null>((resolver) =>
        lienzo.toBlob((blob) => resolver(blob), 'image/png'),
      );
      if (!blobPng) {
        throw new Error('No se pudo exportar el lienzo.');
      }

      const archivo = new File([blobPng], `dibujo-${Date.now()}.png`, { type: 'image/png' });
      const procesada = await procesarImagenEnWorker(archivo);
      const recurso = await this.repoMultimedia.subirImagenConVariantes({
        relacionId,
        propietarioId: usuarioId,
        anchoOriginal: procesada.anchoOriginal,
        altoOriginal: procesada.altoOriginal,
        blurhash: procesada.blurhash,
        variantes: procesada.variantes,
      });

      const nota = this.notaDibujo().trim();
      const enviado = await this.servicioMensajes.enviarMensaje({
        titulo: 'Te hice un dibujito',
        cuerpo: nota || 'Toca para ver el dibujito completo.',
        tipo: 'instantaneo',
        ocultarVistaPrevia: false,
        imagenRecursoId: recurso.id,
      });

      if (!enviado) {
        throw new Error(this.servicioMensajes.error() ?? 'No se pudo enviar el dibujito.');
      }

      this.notaDibujo.set('');
      this.aviso.set(
        'Dibujito enviado. Le aparecerá en su notificación y guardado en Mensajitos.',
      );
    } catch {
      this.error.set('No pudimos enviar el dibujito en este momento. Intenta de nuevo.');
    } finally {
      this.enviando.set(false);
    }
  }

  private inicializarLienzo(): void {
    const lienzo = this.referenciaLienzo()?.nativeElement;
    if (!lienzo) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const anchoCss = Math.max(300, Math.round(lienzo.clientWidth || 360));
    const altoCss = Math.max(240, Math.round(lienzo.clientHeight || 300));
    lienzo.width = Math.round(anchoCss * dpr);
    lienzo.height = Math.round(altoCss * dpr);

    const contexto = lienzo.getContext('2d');
    if (!contexto) {
      return;
    }

    contexto.scale(dpr, dpr);
    contexto.lineCap = 'round';
    contexto.lineJoin = 'round';
    this.ctx = contexto;
    this.pintarFondoLienzo();
  }

  private pintarFondoLienzo(): void {
    const lienzo = this.referenciaLienzo()?.nativeElement;
    if (!lienzo || !this.ctx) {
      return;
    }
    const ancho = lienzo.clientWidth || 360;
    const alto = lienzo.clientHeight || 300;
    this.ctx.fillStyle = FONDO_LIENZO;
    this.ctx.fillRect(0, 0, ancho, alto);
  }

  private dibujarSegmento(segmento: SegmentoDibujo): void {
    const lienzo = this.referenciaLienzo()?.nativeElement;
    if (!lienzo || !this.ctx) {
      return;
    }
    const ancho = lienzo.clientWidth || 360;
    const alto = lienzo.clientHeight || 300;

    this.ctx.strokeStyle = segmento.color;
    this.ctx.lineWidth = segmento.grosor;
    this.ctx.beginPath();
    this.ctx.moveTo(segmento.x0 * ancho, segmento.y0 * alto);
    this.ctx.lineTo(segmento.x1 * ancho, segmento.y1 * alto);
    this.ctx.stroke();
  }

  private redibujarTodo(): void {
    this.pintarFondoLienzo();
    for (const trazo of this.trazos) {
      for (const seg of trazo) {
        this.dibujarSegmento(seg);
      }
    }
  }

  private normalizarPunto(evento: PointerEvent, lienzo: HTMLCanvasElement): { x: number; y: number } {
    const rect = lienzo.getBoundingClientRect();
    const ancho = rect.width || 1;
    const alto = rect.height || 1;
    return {
      x: Math.min(1, Math.max(0, (evento.clientX - rect.left) / ancho)),
      y: Math.min(1, Math.max(0, (evento.clientY - rect.top) / alto)),
    };
  }

  private async conectarPizarraEnVivo(): Promise<void> {
    if (!this.cliente) {
      return;
    }

    if (!this.servicioPerfiles.relacion()) {
      await this.servicioPerfiles.cargar();
    }

    const relacionId =
      this.servicioPerfiles.relacion()?.id ?? this.servicioContador.resumen()?.relacionId;
    const usuarioId = this.autenticacion.usuarioActual()?.id;
    if (!relacionId || !usuarioId) {
      return;
    }

    const canal = this.cliente.channel(`ayde-pizarra-${relacionId}`, {
      config: {
        broadcast: { self: false },
        presence: { key: usuarioId },
      },
    });

    canal
      .on('broadcast', { event: 'trazos' }, ({ payload }) => {
        const segmentos = Array.isArray(payload?.['segmentos'])
          ? (payload['segmentos'] as SegmentoDibujo[])
          : [];
        if (segmentos.length > 0) {
          this.trazos.push(segmentos);
          for (const seg of segmentos) {
            this.dibujarSegmento(seg);
          }
          this.tieneTrazos.set(true);
        }
      })
      .on('broadcast', { event: 'limpiar' }, () => {
        this.limpiarLienzo(false);
      })
      .on('presence', { event: 'sync' }, () => {
        const estado = canal.presenceState();
        const presentes = Object.keys(estado).filter((id) => id !== usuarioId);
        this.parejaConectada.set(presentes.length > 0);
      })
      .subscribe((estado) => {
        if (estado === 'SUBSCRIBED') {
          void canal.track({ activo: true });
        }
      });

    this.canalRealtime = canal;
  }

  private encolarBroadcast(segmento: SegmentoDibujo): void {
    this.colaBroadcast.push(segmento);
    if (!this.temporizadorBroadcast) {
      this.temporizadorBroadcast = setTimeout(() => {
        this.vaciarColaBroadcast();
      }, 32);
    }
  }

  private vaciarColaBroadcast(): void {
    if (this.temporizadorBroadcast) {
      clearTimeout(this.temporizadorBroadcast);
      this.temporizadorBroadcast = null;
    }
    if (this.colaBroadcast.length === 0 || !this.canalRealtime) {
      this.colaBroadcast = [];
      return;
    }
    const lote = this.colaBroadcast;
    this.colaBroadcast = [];
    void this.canalRealtime.send({
      type: 'broadcast',
      event: 'trazos',
      payload: { segmentos: lote },
    });
  }
}
