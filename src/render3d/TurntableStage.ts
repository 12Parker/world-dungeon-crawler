/**
 * TurntableStage — studio-lit 3D pedestal renderer for the BG3-style Character Sheet & Equipment menu.
 * Lets the player drag to spin Carl & Donut 360° and see live gear socket changes immediately.
 */
import * as THREE from 'three';
import { createCarlRig3D, type CarlRig3D } from './CharacterMeshFactory';
import { ProceduralPBRTextures } from './ProceduralPBRTextures';

export class TurntableStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private carl: CarlRig3D;
  private pedestal: THREE.Group;
  private yaw = 0.25;
  private raf = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.2, 30);
    this.camera.position.set(0, 1.55, 4.35);
    this.camera.lookAt(0, 0.98, 0);

    // Studio key + warm amber rim + cool cyan fill
    this.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e1b18, 0.95));
    const key = new THREE.DirectionalLight(0xfff1d6, 2.0);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x22d3ee, 1.4);
    rim.position.set(-4, 2.5, -3);
    this.scene.add(rim);

    this.pedestal = new THREE.Group();
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.2, 0.24, 32),
      new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.72, metalness: 0.25 }),
    );
    stone.position.y = -0.12;
    const rune = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.02, 48),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.01;
    this.pedestal.add(stone, rune);
    this.scene.add(this.pedestal);

    this.carl = createCarlRig3D(new ProceduralPBRTextures());
    this.carl.auraRing.visible = false;
    this.pedestal.add(this.carl.root);

    let last = performance.now();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      this.pedestal.rotation.y = this.yaw;
      if (this.carl.anim) this.carl.anim.update(dt);
      this.carl.bodyPivot.position.y = Math.sin(t * 2.1) * 0.018;
      this.carl.donut.position.y = 1.56 + Math.sin(t * 2.5) * 0.03;
      this.carl.donutTail.rotation.z = Math.sin(t * 3.5) * 0.3;
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  public rotateBy(delta: number): void {
    this.yaw += delta;
  }

  public resize(w: number, h: number): void {
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  public syncGear(opts: { boots: boolean; jacket: boolean; gauntlets: boolean; kneepads: boolean; conductorHat: boolean }): void {
    this.carl.bareFeet.forEach((g) => (g.visible = !opts.boots));
    this.carl.boots.forEach((g) => (g.visible = opts.boots));
    this.carl.jacket.visible = opts.jacket;
    this.carl.gauntlets.forEach((g) => (g.visible = opts.gauntlets));
    this.carl.kneepads.forEach((g) => (g.visible = opts.kneepads));
    this.carl.conductorHat.visible = opts.conductorHat;
  }

  public dispose(): void {
    cancelAnimationFrame(this.raf);
    this.renderer.dispose();
  }
}
