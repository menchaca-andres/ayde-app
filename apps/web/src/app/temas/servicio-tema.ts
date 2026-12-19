import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import {
  TEMAS,
  type IdentificadorTema,
  type NivelCalidadGrafica,
} from '@ayde/tokens-diseno';
import { guardarAlmacenLocal, leerAlmacenLocal } from '../nucleo/almacen-local';

const CLAVE_TEMA = 'ayde:preferencia:tema:v1';
const CLAVE_CALIDAD = 'ayde:preferencia:calidad:v1';
const CLAVE_KUROMI = 'ayde:preferencia:kuromi:v1';
const PALABRA_SECRETA = 'kuromi';

const COLOR_BARRA_TEMA: Record<IdentificadorTema, string> = {
  romantico: '#340c1d',
  divertido: '#271558',
  arcade: '#07193f',
};

const HOJAS_FUENTES_LAZY: Partial<Record<IdentificadorTema, string>> = {};

@Injectable({ providedIn: 'root' })
export class ServicioTema {
  private readonly documento = inject(DOCUMENT);
  private readonly referenciaDestruccion = inject(DestroyRef);

  private readonly estadoTema = signal<IdentificadorTema>(this.leerTemaGuardado());
  private readonly estadoCalidad = signal<NivelCalidadGrafica>(this.detectarCalidadInicial());
  private readonly estadoModoKuromi = signal<boolean>(leerAlmacenLocal(CLAVE_KUROMI) === '1');
  private readonly estadoAvisoSecreto = signal<string | null>(null);

  readonly temaActivo = this.estadoTema.asReadonly();
  readonly calidadGrafica = this.estadoCalidad.asReadonly();
  readonly modoKuromi = this.estadoModoKuromi.asReadonly();
  readonly avisoEasterEgg = this.estadoAvisoSecreto.asReadonly();

  private readonly fuentesCargadas = new Set<IdentificadorTema>();
  private secuenciaTeclas = '';
  private toquesSecretos = 0;
  private ultimoToqueMs = 0;
  private temporizadorAviso: ReturnType<typeof setTimeout> | null = null;

  private readonly alPresionarTecla = (evento: KeyboardEvent): void => {
    const objetivo = evento.target as HTMLElement | null;
    if (
      objetivo &&
      (objetivo.tagName === 'INPUT' ||
        objetivo.tagName === 'TEXTAREA' ||
        objetivo.tagName === 'SELECT' ||
        objetivo.isContentEditable)
    ) {
      return;
    }

    if (evento.key.length !== 1) {
      return;
    }

    this.secuenciaTeclas = (this.secuenciaTeclas + evento.key.toLowerCase()).slice(
      -PALABRA_SECRETA.length,
    );
    if (this.secuenciaTeclas === PALABRA_SECRETA) {
      this.secuenciaTeclas = '';
      this.alternarModoKuromi();
    }
  };

  constructor() {
    effect(() => {
      const tema = this.estadoTema();
      const definicion = TEMAS[tema];
      const kuromi = this.estadoModoKuromi();
      const raiz = this.documento.documentElement;

      this.cargarFuenteTemaSiNecesario(tema);

      raiz.style.setProperty('--color-acento', kuromi ? 'var(--kuromi)' : definicion.colorAcento);
      raiz.style.setProperty('--fuente-titulo-tema', definicion.fuenteTitulo);
      raiz.style.setProperty('--fuente-cuerpo-tema', definicion.fuenteCuerpo);
      raiz.dataset['tema'] = tema;
      raiz.dataset['calidadGrafica'] = this.estadoCalidad();
      if (kuromi) {
        raiz.dataset['modoKuromi'] = 'activo';
      } else {
        delete raiz.dataset['modoKuromi'];
      }

      const metaTema = this.documento.querySelector('meta[name="theme-color"]');
      if (metaTema) {
        metaTema.setAttribute('content', kuromi ? '#1d1035' : COLOR_BARRA_TEMA[tema]);
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.alPresionarTecla);
      this.referenciaDestruccion.onDestroy(() => {
        window.removeEventListener('keydown', this.alPresionarTecla);
        if (this.temporizadorAviso) {
          clearTimeout(this.temporizadorAviso);
        }
      });
    }
  }

  establecerTema(tema: IdentificadorTema): void {
    this.estadoTema.set(tema);
    guardarAlmacenLocal(CLAVE_TEMA, tema);
  }

  establecerCalidadGrafica(calidad: NivelCalidadGrafica): void {
    this.estadoCalidad.set(calidad);
    guardarAlmacenLocal(CLAVE_CALIDAD, calidad);
  }

  alternarModoKuromi(): void {
    const nuevo = !this.estadoModoKuromi();
    this.estadoModoKuromi.set(nuevo);
    guardarAlmacenLocal(CLAVE_KUROMI, nuevo ? '1' : '0');
    this.mostrarAviso(
      nuevo
        ? 'Modo Kuromi desbloqueado: paleta nocturna traviesa activada.'
        : 'Regresamos a la atmósfera nocturna clásica.',
    );
  }

  registrarToqueSecreto(): void {
    const ahora = Date.now();
    if (ahora - this.ultimoToqueMs > 1800) {
      this.toquesSecretos = 0;
    }
    this.ultimoToqueMs = ahora;
    this.toquesSecretos += 1;

    if (this.toquesSecretos >= 5) {
      this.toquesSecretos = 0;
      this.alternarModoKuromi();
    }
  }

  cerrarAvisoEasterEgg(): void {
    this.estadoAvisoSecreto.set(null);
  }

  private mostrarAviso(mensaje: string): void {
    this.estadoAvisoSecreto.set(mensaje);
    if (this.temporizadorAviso) {
      clearTimeout(this.temporizadorAviso);
    }
    this.temporizadorAviso = setTimeout(() => {
      this.estadoAvisoSecreto.set(null);
    }, 4500);
  }

  private cargarFuenteTemaSiNecesario(tema: IdentificadorTema): void {
    const url = HOJAS_FUENTES_LAZY[tema];
    if (!url || this.fuentesCargadas.has(tema) || !this.documento.head) {
      return;
    }

    const idLink = `ayde-fuente-tema-${tema}`;
    if (!this.documento.getElementById(idLink)) {
      const enlace = this.documento.createElement('link');
      enlace.id = idLink;
      enlace.rel = 'stylesheet';
      enlace.href = url;
      this.documento.head.appendChild(enlace);
    }
    this.fuentesCargadas.add(tema);
  }

  private leerTemaGuardado(): IdentificadorTema {
    const guardado = leerAlmacenLocal(CLAVE_TEMA);
    if (guardado === 'romantico' || guardado === 'divertido' || guardado === 'arcade') {
      return guardado;
    }
    return 'romantico';
  }

  private detectarCalidadInicial(): NivelCalidadGrafica {
    const guardada = leerAlmacenLocal(CLAVE_CALIDAD);
    if (guardada === 'alta' || guardada === 'media' || guardada === 'baja') {
      return guardada;
    }
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return 'media';
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'baja';
    }

    // Dispositivos táctiles o con poca RAM arrancan en 'media': mantienen 3D y estética
    // Liquid Glass pero sin backdrop-filter costoso sobre WebGL (60 fps reales en Android gama entrada).
    const esTactil = window.matchMedia('(pointer: coarse)').matches;
    const memoriaGb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    if (esTactil || (typeof memoriaGb === 'number' && memoriaGb <= 4)) {
      return 'media';
    }

    const nucleos = navigator.hardwareConcurrency ?? 4;
    return nucleos >= 6 ? 'alta' : 'media';
  }
}
