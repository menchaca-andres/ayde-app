import * as THREE from 'three';
import type { ContextoEscena, EscenaBase } from '../registro';

interface EstadoLuciernaga {
  x: number;
  y: number;
  z: number;
  velocidadY: number;
  fase: number;
  amplitud: number;
}

function crearTexturaBrilloSuave(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const lienzo = document.createElement('canvas');
  lienzo.width = 64;
  lienzo.height = 64;
  const ctx = lienzo.getContext('2d');
  if (!ctx) {
    return null;
  }

  const gradiente = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradiente.addColorStop(0, 'rgba(255, 246, 210, 1)');
  gradiente.addColorStop(0.28, 'rgba(245, 208, 138, 0.72)');
  gradiente.addColorStop(0.65, 'rgba(245, 208, 138, 0.16)');
  gradiente.addColorStop(1, 'rgba(245, 208, 138, 0)');

  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, 64, 64);

  const textura = new THREE.CanvasTexture(lienzo);
  textura.needsUpdate = true;
  return textura;
}

class EscenaCieloNocturno implements EscenaBase {
  private contexto: ContextoEscena | null = null;
  private puntosLuciernagas: THREE.Points | null = null;
  private puntosEstrellas: THREE.Points | null = null;
  private geometriaLuciernagas: THREE.BufferGeometry | null = null;
  private materialLuciernagas: THREE.PointsMaterial | null = null;
  private texturaLuciernaga: THREE.CanvasTexture | null = null;
  private geometriaEstrellas: THREE.BufferGeometry | null = null;
  private materialEstrellas: THREE.PointsMaterial | null = null;

  private luciernagas: EstadoLuciernaga[] = [];
  private posicionesLuciernagas: Float32Array | null = null;
  private tiempoAcumulado = 0;

  iniciar(contexto: ContextoEscena): void {
    this.contexto = contexto;
    const { escena, camara, calidad } = contexto;

    camara.position.set(0, 0, 14);
    camara.lookAt(0, 0, 0);

    const cantidadLuciernagas = calidad === 'alta' ? 42 : 20;
    const cantidadEstrellas = calidad === 'alta' ? 140 : 70;

    // 1. Estrellas muy tenues en el cielo profundo
    const posicionesEstrellas = new Float32Array(cantidadEstrellas * 3);
    for (let i = 0; i < cantidadEstrellas; i++) {
      posicionesEstrellas[i * 3] = (Math.random() - 0.5) * 38;
      posicionesEstrellas[i * 3 + 1] = (Math.random() - 0.5) * 24;
      posicionesEstrellas[i * 3 + 2] = -8 - Math.random() * 12;
    }

    this.geometriaEstrellas = new THREE.BufferGeometry();
    this.geometriaEstrellas.setAttribute(
      'position',
      new THREE.BufferAttribute(posicionesEstrellas, 3),
    );
    this.materialEstrellas = new THREE.PointsMaterial({
      color: 0xfffaf2,
      size: 0.08,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.puntosEstrellas = new THREE.Points(this.geometriaEstrellas, this.materialEstrellas);
    escena.add(this.puntosEstrellas);

    // 2. Luciérnagas cálidas con brillo radial suave (sin formas rígidas sobre el texto)
    this.texturaLuciernaga = crearTexturaBrilloSuave();
    this.posicionesLuciernagas = new Float32Array(cantidadLuciernagas * 3);
    this.luciernagas = [];

    for (let i = 0; i < cantidadLuciernagas; i++) {
      const item: EstadoLuciernaga = {
        x: (Math.random() - 0.5) * 24,
        y: (Math.random() - 0.5) * 16,
        z: -4 + Math.random() * 7,
        velocidadY: 0.14 + Math.random() * 0.24,
        fase: Math.random() * Math.PI * 2,
        amplitud: 0.35 + Math.random() * 0.45,
      };
      this.luciernagas.push(item);
      this.posicionesLuciernagas[i * 3] = item.x;
      this.posicionesLuciernagas[i * 3 + 1] = item.y;
      this.posicionesLuciernagas[i * 3 + 2] = item.z;
    }

    this.geometriaLuciernagas = new THREE.BufferGeometry();
    this.geometriaLuciernagas.setAttribute(
      'position',
      new THREE.BufferAttribute(this.posicionesLuciernagas, 3),
    );
    this.materialLuciernagas = new THREE.PointsMaterial({
      map: this.texturaLuciernaga ?? undefined,
      color: 0xffe49c,
      size: calidad === 'alta' ? 0.65 : 0.55,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.puntosLuciernagas = new THREE.Points(this.geometriaLuciernagas, this.materialLuciernagas);
    escena.add(this.puntosLuciernagas);
  }

  actualizar(deltaSegundos: number): void {
    this.tiempoAcumulado += deltaSegundos;

    if (this.posicionesLuciernagas && this.geometriaLuciernagas) {
      for (let i = 0; i < this.luciernagas.length; i++) {
        const l = this.luciernagas[i];
        if (!l) {
          continue;
        }
        l.y += l.velocidadY * deltaSegundos;
        if (l.y > 9.2) {
          l.y = -9.2;
          l.x = (Math.random() - 0.5) * 24;
        }

        const vaivenX = Math.sin(this.tiempoAcumulado * 0.65 + l.fase) * l.amplitud;
        this.posicionesLuciernagas[i * 3] = l.x + vaivenX;
        this.posicionesLuciernagas[i * 3 + 1] = l.y;
        this.posicionesLuciernagas[i * 3 + 2] = l.z;
      }

      const atributo = this.geometriaLuciernagas.getAttribute('position');
      if (atributo) {
        atributo.needsUpdate = true;
      }
    }

    if (this.materialLuciernagas) {
      this.materialLuciernagas.opacity = 0.72 + Math.sin(this.tiempoAcumulado * 1.4) * 0.14;
    }
  }

  redimensionar(ancho: number, alto: number): void {
    if (!this.contexto || alto === 0) {
      return;
    }
    this.contexto.camara.aspect = ancho / alto;
    this.contexto.camara.updateProjectionMatrix();
  }

  liberar(): void {
    if (this.contexto) {
      if (this.puntosLuciernagas) {
        this.contexto.escena.remove(this.puntosLuciernagas);
      }
      if (this.puntosEstrellas) {
        this.contexto.escena.remove(this.puntosEstrellas);
      }
    }

    this.geometriaLuciernagas?.dispose();
    this.materialLuciernagas?.dispose();
    this.texturaLuciernaga?.dispose();
    this.geometriaEstrellas?.dispose();
    this.materialEstrellas?.dispose();

    this.puntosLuciernagas = null;
    this.puntosEstrellas = null;
    this.geometriaLuciernagas = null;
    this.materialLuciernagas = null;
    this.texturaLuciernaga = null;
    this.geometriaEstrellas = null;
    this.materialEstrellas = null;
    this.posicionesLuciernagas = null;
    this.luciernagas = [];
    this.contexto = null;
  }
}

export function crearEscenaCieloNocturno(): EscenaBase {
  return new EscenaCieloNocturno();
}
