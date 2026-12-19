import type { NivelCalidadGrafica } from '@ayde/tokens-diseno';
import * as THREE from 'three';
import {
  REGISTRO_ESCENAS,
  type EscenaBase,
  type IdentificadorEscena,
} from '../registro';

type CalidadWebgl = Exclude<NivelCalidadGrafica, 'baja'>;

export class MotorWebgl {
  private readonly lienzo: HTMLCanvasElement;
  private readonly renderizador: THREE.WebGLRenderer;
  private readonly escena: THREE.Scene;
  private readonly camara: THREE.PerspectiveCamera;

  private calidad: CalidadWebgl;
  private escenaActual: EscenaBase | null = null;
  private idEscenaActual: IdentificadorEscena | null = null;
  private tokenCambio = 0;

  private idCuadro: number | null = null;
  private ultimoTiempo = 0;
  private pestanaVisible = true;
  private enPantalla = true;
  private enScroll = false;
  private temporizadorScroll: ReturnType<typeof setTimeout> | null = null;
  private liberado = false;

  private readonly observadorTamano: ResizeObserver | null;
  private readonly observadorInterseccion: IntersectionObserver | null;

  constructor(lienzo: HTMLCanvasElement, calidad: CalidadWebgl) {
    this.lienzo = lienzo;
    this.calidad = calidad;

    this.renderizador = new THREE.WebGLRenderer({
      canvas: lienzo,
      alpha: true,
      antialias: calidad === 'alta',
      powerPreference: 'high-performance',
    });

    this.escena = new THREE.Scene();
    this.camara = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

    this.aplicarCalidadYDimensiones();

    document.addEventListener('visibilitychange', this.alCambiarVisibilidad);
    window.addEventListener('scroll', this.alDesplazar, { passive: true });

    this.observadorTamano =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => this.aplicarCalidadYDimensiones())
        : null;
    this.observadorTamano?.observe(lienzo);

    this.observadorInterseccion =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entradas) => {
            this.enPantalla = entradas[0]?.isIntersecting ?? true;
            this.sincronizarBucle();
          })
        : null;
    this.observadorInterseccion?.observe(lienzo);
  }

  async activarEscena(id: IdentificadorEscena): Promise<void> {
    if (this.liberado || this.idEscenaActual === id) {
      return;
    }

    const tokenLocal = ++this.tokenCambio;
    const modulo = await REGISTRO_ESCENAS[id]();

    if (this.liberado || tokenLocal !== this.tokenCambio) {
      return;
    }

    this.escenaActual?.liberar();
    const nuevaEscena = modulo.crearEscena();
    await nuevaEscena.iniciar({
      escena: this.escena,
      camara: this.camara,
      calidad: this.calidad,
    });

    if (this.liberado || tokenLocal !== this.tokenCambio) {
      nuevaEscena.liberar();
      return;
    }

    this.escenaActual = nuevaEscena;
    this.idEscenaActual = id;
    this.aplicarCalidadYDimensiones();

    if (typeof this.renderizador.compileAsync === 'function') {
      await this.renderizador.compileAsync(this.escena, this.camara);
    }

    this.sincronizarBucle();
  }

  async cambiarCalidad(calidad: CalidadWebgl): Promise<void> {
    if (this.liberado || this.calidad === calidad) {
      return;
    }

    this.calidad = calidad;
    this.aplicarCalidadYDimensiones();

    if (this.idEscenaActual) {
      const idActual = this.idEscenaActual;
      this.idEscenaActual = null;
      await this.activarEscena(idActual);
    }
  }

  emitirToque(xNormalizado: number, yNormalizado: number): void {
    this.escenaActual?.reaccionarToque?.(xNormalizado, yNormalizado);
  }

  liberar(): void {
    if (this.liberado) {
      return;
    }
    this.liberado = true;
    this.detenerBucle();

    document.removeEventListener('visibilitychange', this.alCambiarVisibilidad);
    window.removeEventListener('scroll', this.alDesplazar);
    if (this.temporizadorScroll) {
      clearTimeout(this.temporizadorScroll);
      this.temporizadorScroll = null;
    }
    this.observadorTamano?.disconnect();
    this.observadorInterseccion?.disconnect();

    this.escenaActual?.liberar();
    this.escenaActual = null;
    this.idEscenaActual = null;
    this.renderizador.dispose();
  }

  private readonly alCambiarVisibilidad = (): void => {
    this.pestanaVisible = document.visibilityState === 'visible';
    this.sincronizarBucle();
  };

  private readonly alDesplazar = (): void => {
    if (!this.enScroll) {
      this.enScroll = true;
      this.sincronizarBucle();
    }
    if (this.temporizadorScroll) {
      clearTimeout(this.temporizadorScroll);
    }
    this.temporizadorScroll = setTimeout(() => {
      this.enScroll = false;
      this.temporizadorScroll = null;
      this.sincronizarBucle();
    }, 140);
  };

  private aplicarCalidadYDimensiones(): void {
    const ancho = Math.max(1, this.lienzo.clientWidth || window.innerWidth);
    const alto = Math.max(1, this.lienzo.clientHeight || window.innerHeight);
    const dprMaximo = this.calidad === 'alta' ? 1.75 : 1.25;

    this.renderizador.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprMaximo));
    this.renderizador.setSize(ancho, alto, false);
    this.camara.aspect = ancho / alto;
    this.camara.updateProjectionMatrix();
    this.escenaActual?.redimensionar(ancho, alto);
  }

  private sincronizarBucle(): void {
    const debeCorrer =
      !this.liberado &&
      this.pestanaVisible &&
      this.enPantalla &&
      !this.enScroll &&
      this.escenaActual !== null;
    if (debeCorrer && this.idCuadro === null) {
      this.ultimoTiempo = performance.now();
      this.idCuadro = requestAnimationFrame(this.bucle);
    } else if (!debeCorrer && this.idCuadro !== null) {
      this.detenerBucle();
    }
  }

  private detenerBucle(): void {
    if (this.idCuadro !== null) {
      cancelAnimationFrame(this.idCuadro);
      this.idCuadro = null;
    }
  }

  private readonly bucle = (ahora: number): void => {
    if (
      this.liberado ||
      !this.pestanaVisible ||
      !this.enPantalla ||
      this.enScroll ||
      !this.escenaActual
    ) {
      this.idCuadro = null;
      return;
    }

    const intervaloMs = ahora - this.ultimoTiempo;
    if (this.calidad === 'media' && intervaloMs < 32) {
      this.idCuadro = requestAnimationFrame(this.bucle);
      return;
    }

    const deltaSegundos = Math.min(0.05, Math.max(0, intervaloMs / 1000));
    this.ultimoTiempo = ahora;

    this.escenaActual.actualizar(deltaSegundos);
    this.renderizador.render(this.escena, this.camara);

    this.idCuadro = requestAnimationFrame(this.bucle);
  };
}
