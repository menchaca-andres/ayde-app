import * as THREE from 'three';
import type { ContextoEscena, EscenaBase } from '../registro';

interface EstadoTulipan {
  x: number;
  yBase: number;
  z: number;
  altura: number;
  fase: number;
  impulso: number;
}

interface EstadoPetalo {
  x: number;
  y: number;
  z: number;
  velocidadX: number;
  velocidadY: number;
  fase: number;
}

class EscenaTulipanes implements EscenaBase {
  private contexto: ContextoEscena | null = null;
  private mallaTallos: THREE.InstancedMesh | null = null;
  private mallaFlores: THREE.InstancedMesh | null = null;
  private mallaPetalos: THREE.InstancedMesh | null = null;
  private geometriaTallo: THREE.CylinderGeometry | null = null;
  private geometriaFlor: THREE.SphereGeometry | null = null;
  private geometriaPetalo: THREE.CircleGeometry | null = null;
  private materialTallo: THREE.MeshBasicMaterial | null = null;
  private materialFlor: THREE.MeshBasicMaterial | null = null;
  private materialPetalo: THREE.MeshBasicMaterial | null = null;

  private tulipanes: EstadoTulipan[] = [];
  private petalos: EstadoPetalo[] = [];
  private readonly matrizTemporal = new THREE.Object3D();
  private tiempo = 0;

  iniciar(contexto: ContextoEscena): void {
    this.contexto = contexto;
    const { escena, camara, calidad } = contexto;

    camara.position.set(0, 0.4, 12.5);
    camara.lookAt(0, -0.8, 0);

    const cantidad = calidad === 'alta' ? 120 : 58;

    this.geometriaTallo = new THREE.CylinderGeometry(0.055, 0.07, 2.2, 6);
    this.geometriaTallo.translate(0, 1.1, 0);
    this.materialTallo = new THREE.MeshBasicMaterial({
      color: 0x4ca17b,
      transparent: true,
      opacity: 0.85,
    });

    this.geometriaFlor = new THREE.SphereGeometry(0.36, 10, 8);
    this.geometriaFlor.scale(0.85, 1.35, 0.85);
    this.materialFlor = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
    });

    this.mallaTallos = new THREE.InstancedMesh(this.geometriaTallo, this.materialTallo, cantidad);
    this.mallaFlores = new THREE.InstancedMesh(this.geometriaFlor, this.materialFlor, cantidad);

    const coloresFlor = [
      new THREE.Color(0xff6da7),
      new THREE.Color(0xff8e7e),
      new THREE.Color(0xffd26b),
      new THREE.Color(0xd29bff),
    ];

    this.tulipanes = [];
    for (let i = 0; i < cantidad; i++) {
      const item: EstadoTulipan = {
        x: (Math.random() - 0.5) * 18,
        yBase: -5.2 + Math.random() * 2.8,
        z: -4.5 + Math.random() * 7.5,
        altura: 0.95 + Math.random() * 0.8,
        fase: Math.random() * Math.PI * 2,
        impulso: 0,
      };
      this.tulipanes.push(item);

      const color = coloresFlor[i % coloresFlor.length] ?? coloresFlor[0]!;
      this.mallaFlores.setColorAt(i, color);
      this.actualizarTulipan(i, item);
    }

    this.mallaTallos.instanceMatrix.needsUpdate = true;
    this.mallaFlores.instanceMatrix.needsUpdate = true;
    if (this.mallaFlores.instanceColor) {
      this.mallaFlores.instanceColor.needsUpdate = true;
    }

    escena.add(this.mallaTallos);
    escena.add(this.mallaFlores);

    // Pétalos flotando por toda la pantalla en InstancedMesh para que la escena sea inconfundible
    const cantidadPetalos = calidad === 'alta' ? 70 : 32;
    this.geometriaPetalo = new THREE.CircleGeometry(0.16, 7);
    this.geometriaPetalo.scale(0.7, 1.35, 1);
    this.materialPetalo = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mallaPetalos = new THREE.InstancedMesh(
      this.geometriaPetalo,
      this.materialPetalo,
      cantidadPetalos,
    );

    this.petalos = [];
    for (let i = 0; i < cantidadPetalos; i++) {
      const p: EstadoPetalo = {
        x: (Math.random() - 0.5) * 18,
        y: (Math.random() - 0.5) * 13,
        z: -3 + Math.random() * 7,
        velocidadX: 0.35 + Math.random() * 0.45,
        velocidadY: -0.28 - Math.random() * 0.35,
        fase: Math.random() * Math.PI * 2,
      };
      this.petalos.push(p);
      this.mallaPetalos.setColorAt(i, coloresFlor[i % coloresFlor.length] ?? coloresFlor[0]!);
      this.actualizarPetalo(i, p);
    }

    this.mallaPetalos.instanceMatrix.needsUpdate = true;
    if (this.mallaPetalos.instanceColor) {
      this.mallaPetalos.instanceColor.needsUpdate = true;
    }
    escena.add(this.mallaPetalos);
  }

  actualizar(deltaSegundos: number): void {
    this.tiempo += deltaSegundos;
    if (!this.mallaTallos || !this.mallaFlores) {
      return;
    }

    for (let i = 0; i < this.tulipanes.length; i++) {
      const t = this.tulipanes[i];
      if (!t) {
        continue;
      }
      t.impulso *= Math.max(0, 1 - deltaSegundos * 3);
      this.actualizarTulipan(i, t);
    }

    this.mallaTallos.instanceMatrix.needsUpdate = true;
    this.mallaFlores.instanceMatrix.needsUpdate = true;

    if (this.mallaPetalos) {
      for (let i = 0; i < this.petalos.length; i++) {
        const p = this.petalos[i];
        if (!p) {
          continue;
        }
        p.x += p.velocidadX * deltaSegundos;
        p.y += p.velocidadY * deltaSegundos;
        if (p.y < -7) {
          p.y = 7;
        }
        if (p.x > 10) {
          p.x = -10;
        }
        this.actualizarPetalo(i, p);
      }
      this.mallaPetalos.instanceMatrix.needsUpdate = true;
    }
  }

  reaccionarToque(xNormalizado: number): void {
    const objetivoX = (xNormalizado - 0.5) * 16;
    for (const t of this.tulipanes) {
      const distancia = Math.abs(t.x - objetivoX);
      if (distancia < 5) {
        t.impulso = Math.min(0.45, t.impulso + (5 - distancia) * 0.09);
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
      if (this.mallaTallos) {
        this.contexto.escena.remove(this.mallaTallos);
      }
      if (this.mallaFlores) {
        this.contexto.escena.remove(this.mallaFlores);
      }
      if (this.mallaPetalos) {
        this.contexto.escena.remove(this.mallaPetalos);
      }
    }

    this.mallaTallos?.dispose();
    this.mallaFlores?.dispose();
    this.mallaPetalos?.dispose();
    this.geometriaTallo?.dispose();
    this.geometriaFlor?.dispose();
    this.geometriaPetalo?.dispose();
    this.materialTallo?.dispose();
    this.materialFlor?.dispose();
    this.materialPetalo?.dispose();

    this.mallaTallos = null;
    this.mallaFlores = null;
    this.mallaPetalos = null;
    this.geometriaTallo = null;
    this.geometriaFlor = null;
    this.geometriaPetalo = null;
    this.materialTallo = null;
    this.materialFlor = null;
    this.materialPetalo = null;
    this.tulipanes = [];
    this.petalos = [];
    this.contexto = null;
  }

  private actualizarTulipan(indice: number, t: EstadoTulipan): void {
    const inclinacion =
      Math.sin(this.tiempo * 1.2 + t.x * 0.25 + t.fase) * (0.14 + t.impulso);

    this.matrizTemporal.position.set(t.x, t.yBase, t.z);
    this.matrizTemporal.rotation.set(0, 0, inclinacion);
    this.matrizTemporal.scale.set(1, t.altura, 1);
    this.matrizTemporal.updateMatrix();
    this.mallaTallos?.setMatrixAt(indice, this.matrizTemporal.matrix);

    const largo = 2.25 * t.altura;
    const puntaX = t.x - Math.sin(inclinacion) * largo;
    const puntaY = t.yBase + Math.cos(inclinacion) * largo;
    this.matrizTemporal.position.set(puntaX, puntaY, t.z);
    this.matrizTemporal.rotation.set(0, t.fase, inclinacion * 1.2);
    this.matrizTemporal.scale.setScalar(0.9 + t.altura * 0.22);
    this.matrizTemporal.updateMatrix();
    this.mallaFlores?.setMatrixAt(indice, this.matrizTemporal.matrix);
  }

  private actualizarPetalo(indice: number, p: EstadoPetalo): void {
    this.matrizTemporal.position.set(
      p.x + Math.sin(this.tiempo * 1.3 + p.fase) * 0.4,
      p.y,
      p.z,
    );
    this.matrizTemporal.rotation.set(
      this.tiempo * 1.1 + p.fase,
      this.tiempo * 0.9 + p.fase,
      this.tiempo * 0.7,
    );
    this.matrizTemporal.scale.setScalar(1);
    this.matrizTemporal.updateMatrix();
    this.mallaPetalos?.setMatrixAt(indice, this.matrizTemporal.matrix);
  }
}

export function crearEscenaTulipanes(): EscenaBase {
  return new EscenaTulipanes();
}
