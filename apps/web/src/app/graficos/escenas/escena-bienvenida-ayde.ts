import * as THREE from 'three';
import type { ContextoEscena, EscenaBase } from '../registro';

interface EstadoPetalo {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  rotacion: number;
  velocidadRotacion: number;
  escala: number;
}

class EscenaBienvenidaAyde implements EscenaBase {
  private contexto: ContextoEscena | null = null;
  private mallaPetalos: THREE.InstancedMesh | null = null;
  private geometriaPetalo: THREE.BufferGeometry | null = null;
  private materialPetalo: THREE.Material | null = null;

  private readonly ficticio = new THREE.Object3D();
  private petalos: EstadoPetalo[] = [];
  private indiceDestello = 0;

  iniciar(contexto: ContextoEscena): void {
    this.contexto = contexto;
    const { escena, camara, calidad } = contexto;

    camara.position.set(0, 0, 12);
    camara.lookAt(0, 0, 0);

    const cantidad = calidad === 'alta' ? 90 : 45;

    this.geometriaPetalo = new THREE.CircleGeometry(0.16, 6);
    this.materialPetalo = new THREE.MeshBasicMaterial({
      color: 0xffb3c9,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.mallaPetalos = new THREE.InstancedMesh(
      this.geometriaPetalo,
      this.materialPetalo,
      cantidad,
    );

    const colorTemporal = new THREE.Color();
    const paleta = [0xff8fb8, 0xfff6e8, 0xb9a2ff, 0xffd7a8];

    this.petalos = [];
    for (let i = 0; i < cantidad; i++) {
      this.petalos.push({
        x: (Math.random() - 0.5) * 18,
        y: (Math.random() - 0.5) * 14,
        z: -3 + Math.random() * 5,
        vx: (Math.random() - 0.5) * 0.25,
        vy: 0.18 + Math.random() * 0.3,
        rotacion: Math.random() * Math.PI * 2,
        velocidadRotacion: (Math.random() - 0.5) * 0.9,
        escala: 0.45 + Math.random() * 0.75,
      });

      colorTemporal.setHex(paleta[i % paleta.length] ?? 0xff8fb8);
      this.mallaPetalos.setColorAt(i, colorTemporal);
    }

    if (this.mallaPetalos.instanceColor) {
      this.mallaPetalos.instanceColor.needsUpdate = true;
    }

    this.sincronizarMatrices();
    escena.add(this.mallaPetalos);
  }

  reaccionarToque(xNormalizado: number, yNormalizado: number): void {
    const origenX = (xNormalizado - 0.5) * 12;
    const origenY = (0.5 - yNormalizado) * 9;

    const rafaga = Math.min(12, this.petalos.length);
    for (let i = 0; i < rafaga; i++) {
      const petalo = this.petalos[this.indiceDestello % this.petalos.length];
      this.indiceDestello += 1;
      if (!petalo) {
        continue;
      }

      const angulo = (Math.PI * 2 * i) / rafaga + Math.random() * 0.4;
      const impulso = 1.4 + Math.random() * 1.4;
      petalo.x = origenX;
      petalo.y = origenY;
      petalo.z = 1.2;
      petalo.vx = Math.cos(angulo) * impulso;
      petalo.vy = Math.sin(angulo) * impulso + 0.6;
    }
  }

  actualizar(deltaSegundos: number): void {
    for (let i = 0; i < this.petalos.length; i++) {
      const p = this.petalos[i];
      if (!p) {
        continue;
      }

      p.x += p.vx * deltaSegundos;
      p.y += p.vy * deltaSegundos;
      p.vx *= 0.985;
      p.vy = Math.max(0.22, p.vy * 0.985);
      p.rotacion += p.velocidadRotacion * deltaSegundos;

      if (p.y > 8.5 || Math.abs(p.x) > 12) {
        p.x = (Math.random() - 0.5) * 18;
        p.y = -8.5;
        p.z = -3 + Math.random() * 5;
        p.vx = (Math.random() - 0.5) * 0.25;
        p.vy = 0.2 + Math.random() * 0.3;
      }
    }

    this.sincronizarMatrices();
  }

  redimensionar(ancho: number, alto: number): void {
    if (!this.contexto || alto === 0) {
      return;
    }
    this.contexto.camara.aspect = ancho / alto;
    this.contexto.camara.updateProjectionMatrix();
  }

  liberar(): void {
    if (this.contexto && this.mallaPetalos) {
      this.contexto.escena.remove(this.mallaPetalos);
    }

    this.mallaPetalos?.dispose();
    this.geometriaPetalo?.dispose();
    this.materialPetalo?.dispose();

    this.mallaPetalos = null;
    this.geometriaPetalo = null;
    this.materialPetalo = null;
    this.petalos = [];
    this.contexto = null;
  }

  private sincronizarMatrices(): void {
    if (!this.mallaPetalos) {
      return;
    }

    for (let i = 0; i < this.petalos.length; i++) {
      const p = this.petalos[i];
      if (!p) {
        continue;
      }
      this.ficticio.position.set(p.x, p.y, p.z);
      this.ficticio.rotation.set(p.rotacion * 0.5, p.rotacion, p.rotacion * 0.25);
      this.ficticio.scale.set(p.escala, p.escala * 1.45, p.escala);
      this.ficticio.updateMatrix();
      this.mallaPetalos.setMatrixAt(i, this.ficticio.matrix);
    }

    this.mallaPetalos.instanceMatrix.needsUpdate = true;
  }
}

export function crearEscenaBienvenidaAyde(): EscenaBase {
  return new EscenaBienvenidaAyde();
}
