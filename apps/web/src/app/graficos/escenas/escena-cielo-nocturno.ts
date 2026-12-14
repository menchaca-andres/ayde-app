import * as THREE from 'three';
import type { ContextoEscena, EscenaBase } from '../registro';

interface EstadoFarol {
  x: number;
  y: number;
  z: number;
  velocidadY: number;
  fase: number;
  escala: number;
}

class EscenaCieloNocturno implements EscenaBase {
  private contexto: ContextoEscena | null = null;
  private mallaFaroles: THREE.InstancedMesh | null = null;
  private puntosEstrellas: THREE.Points | null = null;
  private geometriaFarol: THREE.BufferGeometry | null = null;
  private materialFarol: THREE.Material | null = null;
  private geometriaEstrellas: THREE.BufferGeometry | null = null;
  private materialEstrellas: THREE.Material | null = null;

  private readonly ficticio = new THREE.Object3D();
  private faroles: EstadoFarol[] = [];
  private tiempoAcumulado = 0;

  iniciar(contexto: ContextoEscena): void {
    this.contexto = contexto;
    const { escena, camara, calidad } = contexto;

    camara.position.set(0, 0, 14);
    camara.lookAt(0, 0, 0);

    const cantidadFaroles = calidad === 'alta' ? 75 : 35;
    const cantidadEstrellas = calidad === 'alta' ? 240 : 120;

    // 1. Estrellas suaves en el fondo nocturno
    const posicionesEstrellas = new Float32Array(cantidadEstrellas * 3);
    for (let i = 0; i < cantidadEstrellas; i++) {
      posicionesEstrellas[i * 3] = (Math.random() - 0.5) * 38;
      posicionesEstrellas[i * 3 + 1] = (Math.random() - 0.5) * 24;
      posicionesEstrellas[i * 3 + 2] = -6 - Math.random() * 14;
    }

    this.geometriaEstrellas = new THREE.BufferGeometry();
    this.geometriaEstrellas.setAttribute(
      'position',
      new THREE.BufferAttribute(posicionesEstrellas, 3),
    );
    this.materialEstrellas = new THREE.PointsMaterial({
      color: 0xfff6e8,
      size: calidad === 'alta' ? 0.14 : 0.12,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.puntosEstrellas = new THREE.Points(this.geometriaEstrellas, this.materialEstrellas);
    escena.add(this.puntosEstrellas);

    // 2. Faroles cálidos flotantes con InstancedMesh (1 solo draw call)
    this.geometriaFarol = new THREE.CylinderGeometry(0.14, 0.11, 0.34, 8);
    this.materialFarol = new THREE.MeshBasicMaterial({
      color: 0xffd7a8,
      transparent: true,
      opacity: 0.85,
    });

    this.mallaFaroles = new THREE.InstancedMesh(
      this.geometriaFarol,
      this.materialFarol,
      cantidadFaroles,
    );

    const colorTemporal = new THREE.Color();
    const paletaFaroles = [0xffd7a8, 0xffb3c9, 0xfff0cc, 0xd8c8ff];

    this.faroles = [];
    for (let i = 0; i < cantidadFaroles; i++) {
      const farol: EstadoFarol = {
        x: (Math.random() - 0.5) * 22,
        y: (Math.random() - 0.5) * 16,
        z: -4 + Math.random() * 8,
        velocidadY: 0.25 + Math.random() * 0.45,
        fase: Math.random() * Math.PI * 2,
        escala: 0.55 + Math.random() * 0.85,
      };
      this.faroles.push(farol);

      colorTemporal.setHex(paletaFaroles[i % paletaFaroles.length] ?? 0xffd7a8);
      this.mallaFaroles.setColorAt(i, colorTemporal);
    }

    if (this.mallaFaroles.instanceColor) {
      this.mallaFaroles.instanceColor.needsUpdate = true;
    }

    this.sincronizarMatrices();
    escena.add(this.mallaFaroles);
  }

  actualizar(deltaSegundos: number): void {
    this.tiempoAcumulado += deltaSegundos;

    for (let i = 0; i < this.faroles.length; i++) {
      const farol = this.faroles[i];
      if (!farol) {
        continue;
      }
      farol.y += farol.velocidadY * deltaSegundos;
      if (farol.y > 9.5) {
        farol.y = -9.5;
        farol.x = (Math.random() - 0.5) * 22;
      }
    }

    this.sincronizarMatrices();

    if (this.puntosEstrellas) {
      this.puntosEstrellas.rotation.z = Math.sin(this.tiempoAcumulado * 0.08) * 0.025;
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
      if (this.mallaFaroles) {
        this.contexto.escena.remove(this.mallaFaroles);
      }
      if (this.puntosEstrellas) {
        this.contexto.escena.remove(this.puntosEstrellas);
      }
    }

    this.mallaFaroles?.dispose();
    this.geometriaFarol?.dispose();
    this.materialFarol?.dispose();
    this.geometriaEstrellas?.dispose();
    this.materialEstrellas?.dispose();

    this.mallaFaroles = null;
    this.puntosEstrellas = null;
    this.geometriaFarol = null;
    this.materialFarol = null;
    this.geometriaEstrellas = null;
    this.materialEstrellas = null;
    this.faroles = [];
    this.contexto = null;
  }

  private sincronizarMatrices(): void {
    if (!this.mallaFaroles) {
      return;
    }

    for (let i = 0; i < this.faroles.length; i++) {
      const farol = this.faroles[i];
      if (!farol) {
        continue;
      }
      const vaivenX = Math.sin(this.tiempoAcumulado * 0.7 + farol.fase) * 0.35;
      this.ficticio.position.set(farol.x + vaivenX, farol.y, farol.z);
      this.ficticio.rotation.set(0, this.tiempoAcumulado * 0.3 + farol.fase, vaivenX * 0.15);
      this.ficticio.scale.setScalar(farol.escala);
      this.ficticio.updateMatrix();
      this.mallaFaroles.setMatrixAt(i, this.ficticio.matrix);
    }

    this.mallaFaroles.instanceMatrix.needsUpdate = true;
  }
}

export function crearEscenaCieloNocturno(): EscenaBase {
  return new EscenaCieloNocturno();
}
