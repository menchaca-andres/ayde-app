import * as THREE from 'three';
import type { ContextoEscena, EscenaBase } from '../registro';

interface EstadoFarol {
  x: number;
  y: number;
  z: number;
  escala: number;
  velocidadY: number;
  fase: number;
  amplitudX: number;
  impulso: number;
}

function crearTexturaHaloCalido(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) {
    return null;
  }
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255, 240, 180, 1)');
  g.addColorStop(0.35, 'rgba(255, 184, 92, 0.78)');
  g.addColorStop(0.75, 'rgba(255, 138, 76, 0.22)');
  g.addColorStop(1, 'rgba(255, 138, 76, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const textura = new THREE.CanvasTexture(c);
  textura.needsUpdate = true;
  return textura;
}

class EscenaFaroles implements EscenaBase {
  private contexto: ContextoEscena | null = null;
  private mallaFaroles: THREE.InstancedMesh | null = null;
  private geometriaFarol: THREE.CylinderGeometry | null = null;
  private materialFarol: THREE.MeshBasicMaterial | null = null;
  private halos: THREE.Points | null = null;
  private geometriaHalos: THREE.BufferGeometry | null = null;
  private materialHalos: THREE.PointsMaterial | null = null;
  private texturaHalo: THREE.CanvasTexture | null = null;
  private posicionesHalos: Float32Array | null = null;

  private faroles: EstadoFarol[] = [];
  private readonly matrizTemporal = new THREE.Object3D();
  private tiempo = 0;

  iniciar(contexto: ContextoEscena): void {
    this.contexto = contexto;
    const { escena, camara, calidad } = contexto;

    camara.position.set(0, 0, 13);
    camara.lookAt(0, 0, 0);

    const cantidad = calidad === 'alta' ? 56 : 26;
    this.geometriaFarol = new THREE.CylinderGeometry(0.34, 0.22, 0.56, 12, 1, false);
    this.materialFarol = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });

    this.mallaFaroles = new THREE.InstancedMesh(
      this.geometriaFarol,
      this.materialFarol,
      cantidad,
    );

    const paleta = [
      new THREE.Color(0xffc966),
      new THREE.Color(0xff9f59),
      new THREE.Color(0xffe194),
      new THREE.Color(0xff8e7a),
    ];

    this.posicionesHalos = new Float32Array(cantidad * 3);
    this.faroles = [];
    for (let i = 0; i < cantidad; i++) {
      const item: EstadoFarol = {
        x: (Math.random() - 0.5) * 18,
        y: (Math.random() - 0.5) * 15,
        z: -5 + Math.random() * 7,
        escala: 0.72 + Math.random() * 0.75,
        velocidadY: 0.35 + Math.random() * 0.45,
        fase: Math.random() * Math.PI * 2,
        amplitudX: 0.35 + Math.random() * 0.5,
        impulso: 0,
      };
      this.faroles.push(item);

      const color = paleta[i % paleta.length] ?? paleta[0]!;
      this.mallaFaroles.setColorAt(i, color);
      this.actualizarInstancia(i, item);
    }

    this.mallaFaroles.instanceMatrix.needsUpdate = true;
    if (this.mallaFaroles.instanceColor) {
      this.mallaFaroles.instanceColor.needsUpdate = true;
    }
    escena.add(this.mallaFaroles);

    this.texturaHalo = crearTexturaHaloCalido();
    this.geometriaHalos = new THREE.BufferGeometry();
    this.geometriaHalos.setAttribute(
      'position',
      new THREE.BufferAttribute(this.posicionesHalos, 3),
    );
    this.materialHalos = new THREE.PointsMaterial({
      map: this.texturaHalo ?? undefined,
      color: 0xffc56e,
      size: calidad === 'alta' ? 1.8 : 1.4,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.halos = new THREE.Points(this.geometriaHalos, this.materialHalos);
    escena.add(this.halos);
  }

  actualizar(deltaSegundos: number): void {
    this.tiempo += deltaSegundos;
    if (!this.mallaFaroles) {
      return;
    }

    for (let i = 0; i < this.faroles.length; i++) {
      const f = this.faroles[i];
      if (!f) {
        continue;
      }
      f.y += (f.velocidadY + f.impulso) * deltaSegundos;
      f.impulso *= Math.max(0, 1 - deltaSegundos * 2.5);

      if (f.y > 8.5) {
        f.y = -8.5;
        f.x = (Math.random() - 0.5) * 18;
      }
      this.actualizarInstancia(i, f);
    }

    this.mallaFaroles.instanceMatrix.needsUpdate = true;
    const atributo = this.geometriaHalos?.getAttribute('position');
    if (atributo) {
      atributo.needsUpdate = true;
    }
  }

  reaccionarToque(xNormalizado: number): void {
    const objetivoX = (xNormalizado - 0.5) * 16;
    for (const f of this.faroles) {
      const distancia = Math.abs(f.x - objetivoX);
      if (distancia < 5.5) {
        f.impulso = Math.min(2.4, f.impulso + (5.5 - distancia) * 0.3);
      }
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
      if (this.halos) {
        this.contexto.escena.remove(this.halos);
      }
    }

    this.mallaFaroles?.dispose();
    this.geometriaFarol?.dispose();
    this.materialFarol?.dispose();
    this.geometriaHalos?.dispose();
    this.materialHalos?.dispose();
    this.texturaHalo?.dispose();

    this.mallaFaroles = null;
    this.geometriaFarol = null;
    this.materialFarol = null;
    this.halos = null;
    this.geometriaHalos = null;
    this.materialHalos = null;
    this.texturaHalo = null;
    this.posicionesHalos = null;
    this.faroles = [];
    this.contexto = null;
  }

  private actualizarInstancia(indice: number, f: EstadoFarol): void {
    const xActual = f.x + Math.sin(this.tiempo * 0.75 + f.fase) * f.amplitudX;
    this.matrizTemporal.position.set(xActual, f.y, f.z);
    this.matrizTemporal.rotation.set(
      Math.sin(this.tiempo * 0.6 + f.fase) * 0.08,
      this.tiempo * 0.3 + f.fase,
      Math.cos(this.tiempo * 0.7 + f.fase) * 0.1,
    );
    this.matrizTemporal.scale.setScalar(f.escala);
    this.matrizTemporal.updateMatrix();
    this.mallaFaroles?.setMatrixAt(indice, this.matrizTemporal.matrix);

    if (this.posicionesHalos) {
      this.posicionesHalos[indice * 3] = xActual;
      this.posicionesHalos[indice * 3 + 1] = f.y;
      this.posicionesHalos[indice * 3 + 2] = f.z - 0.1;
    }
  }
}

export function crearEscenaFaroles(): EscenaBase {
  return new EscenaFaroles();
}
