/**
 * TurntableStage — studio-lit 3D pedestal renderer for the BG3-style Character Sheet & Equipment menu.
 * Lets the player drag to spin Carl & Donut 360° and see live gear socket changes immediately.
 */
import * as THREE from 'three';
import type { AnimRigController } from './AssetLoader';
import { createCarlRig3D, createDonutRig3D, type CarlRig3D } from './CharacterMeshFactory';
import { ProceduralPBRTextures } from './ProceduralPBRTextures';

export class TurntableStage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private carl: CarlRig3D;
  private donut: THREE.Group;
  private pedestal: THREE.Group;
  private yaw = 0.18;
  private raf = 0;
  private contextLost = false;
  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    canvas.addEventListener('webglcontextlost', this.onContextLost, false);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.2, 30);
    this.camera.position.set(0, 1.48, 4.55);
    this.camera.lookAt(0, 0.90, 0);

    // Warm torchlit key + soft amber fill + cool cyan rim (BG3 hero pedestal style)
    this.scene.add(new THREE.HemisphereLight(0xf3e8d2, 0x261f1a, 1.08));
    const key = new THREE.DirectionalLight(0xffe7be, 2.2);
    key.position.set(3, 5, 4);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rim.position.set(-4, 2.5, -3);
    this.scene.add(rim);

    this.pedestal = new THREE.Group();
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.3, 0.24, 36),
      new THREE.MeshStandardMaterial({ color: 0x2e2b28, roughness: 0.78, metalness: 0.18 }),
    );
    stone.position.y = -0.12;
    const rune = new THREE.Mesh(
      new THREE.RingGeometry(0.98, 1.12, 48),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
    );
    rune.rotation.x = -Math.PI / 2;
    rune.position.y = 0.01;
    this.pedestal.add(stone, rune);
    this.scene.add(this.pedestal);

    this.carl = createCarlRig3D(new ProceduralPBRTextures());
    this.carl.auraRing.visible = false;
    this.carl.root.position.set(0.24, 0, -0.04);
    this.pedestal.add(this.carl.root);

    this.donut = createDonutRig3D();
    this.donut.position.set(-0.56, 0, 0.30);
    this.donut.rotation.y = 0.28;
    this.pedestal.add(this.donut);

    let last = performance.now();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (this.contextLost) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.pedestal.rotation.y = this.yaw;
      if (this.carl.hasGLB) this.carl.conductorHat.visible = false;
      if (this.carl.anim) this.carl.anim.update(dt);
      const dAnim = this.donut.userData.anim as AnimRigController | undefined;
      if (dAnim) dAnim.update(dt);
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
    this.carl.conductorHat.visible = !this.carl.hasGLB && opts.conductorHat;
  }

  public dispose(): void {
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
