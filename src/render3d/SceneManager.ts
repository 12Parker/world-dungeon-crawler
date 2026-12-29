/**
 * SceneManager — WebGL2 Three.js 3D viewport driving the BG3-style overhead free-orbit view
 * and smooth over-the-shoulder cinematic dialogue framing. Reads state directly from the
 * headless GameSimulation.ts via getRenderState() with zero simulation duplication.
 */
import * as THREE from 'three';
import type { GameSimulation } from '../engine/GameSimulation';
import { CameraDirector } from './CameraDirector';
import { AnimRigController, normalizeModel, sharedAssetLoader } from './AssetLoader';
import {
  createCarlRig3D,
  createDonutRig3D,
  createSurvivorRig3D,
  createElleRig3D,
  createEnemyMesh3D,
  createKatiaRig3D,
  createMongoRig3D,
  createMordecaiRig3D,
  updateKatiaStance3D,
  type CarlRig3D,
} from './CharacterMeshFactory';
import { buildRoom3D, ROOM_PX_H, ROOM_PX_W, toWorldSize, toWorldX, toWorldZ, type BuiltRoomVisuals } from './FloorSceneBuilder';
import { ProceduralPBRTextures } from './ProceduralPBRTextures';

let cachedWebGL2: boolean | null = null;
export function isWebGL2Available(): boolean {
  if (cachedWebGL2 !== null) return cachedWebGL2;
  try {
    const c = document.createElement('canvas');
    const gl = window.WebGL2RenderingContext ? c.getContext('webgl2') : null;
    cachedWebGL2 = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    cachedWebGL2 = false;
  }
  return cachedWebGL2;
}

export class SceneManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly director = new CameraDirector();

  private pbr = new ProceduralPBRTextures();
  private carl: CarlRig3D;
  private carlYaw = 0;
  private donut: THREE.Group;
  private donutPos = new THREE.Vector3(-0.9, 0, 0.5);
  private donutYaw = 0;
  private mongo: THREE.Group;
  private katia: ReturnType<typeof createKatiaRig3D>;
  private elle: ReturnType<typeof createElleRig3D>;
  private mordecai: THREE.Group;

  private roomBuilt: BuiltRoomVisuals | null = null;
  private currentRoomKey = '';

  private enemyMeshes = new Map<string, THREE.Group>();
  private barrelMeshes = new Map<string, THREE.Group>();
  private junkMeshes = new Map<string, THREE.Mesh>();
  private bombMeshes = new Map<string, THREE.Mesh>();
  private projMeshes = new Map<string, THREE.Mesh>();
  private telegraphGroup = new THREE.Group();
  private ringGroup = new THREE.Group();

  private survivorMesh: THREE.Group | null = null;
  private clueMesh: THREE.Mesh | null = null;
  private genMesh: THREE.Group | null = null;

  private playerLight: THREE.PointLight;
  private ambientLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private cursorWorld = new THREE.Vector3(0, 0, 0);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.32;

    this.camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.2, 120);
    this.scene.background = new THREE.Color(0x131110);
    this.scene.fog = new THREE.FogExp2(0x131110, 0.014);

    this.ambientLight = new THREE.HemisphereLight(0xe0ecff, 0x3f3126, 1.12);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffe4b8, 1.75);
    this.keyLight.position.set(12, 22, 10);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 55;
    this.keyLight.shadow.camera.left = -20;
    this.keyLight.shadow.camera.right = 20;
    this.keyLight.shadow.camera.top = 15;
    this.keyLight.shadow.camera.bottom = -15;
    this.scene.add(this.keyLight);

    this.playerLight = new THREE.PointLight(0xffd28a, 18, 18, 1.5);
    this.playerLight.position.set(0, 3.2, 0);
    this.scene.add(this.playerLight);

    this.scene.add(this.telegraphGroup, this.ringGroup);

    // Core bespoke Blender 4.0 rigs
    this.carl = createCarlRig3D(this.pbr);
    this.scene.add(this.carl.root);

    this.donut = createDonutRig3D();
    this.scene.add(this.donut);

    this.mongo = createMongoRig3D();
    this.scene.add(this.mongo);

    this.katia = createKatiaRig3D();
    this.scene.add(this.katia.root);

    this.elle = createElleRig3D();
    this.scene.add(this.elle.root);

    this.mordecai = createMordecaiRig3D();
    this.mordecai.visible = false;
    this.scene.add(this.mordecai);
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  /** Converts pointer client coords to simulation 2D px coordinates using raycasting onto Y=0 ground. */
  public screenToSimXY(clientX: number, clientY: number, rect: DOMRect): { x: number; y: number } {
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      this.cursorWorld.copy(hit);
      const px = Math.max(0, Math.min(ROOM_PX_W, hit.x * 36 + ROOM_PX_W / 2));
      const py = Math.max(0, Math.min(ROOM_PX_H, hit.z * 36 + ROOM_PX_H / 2));
      return { x: px, y: py };
    }
    return { x: ROOM_PX_W / 2, y: ROOM_PX_H / 2 };
  }

  private clearDynamicRoomObjects(): void {
    for (const m of this.enemyMeshes.values()) this.scene.remove(m);
    this.enemyMeshes.clear();
    for (const m of this.barrelMeshes.values()) this.scene.remove(m);
    this.barrelMeshes.clear();
    for (const m of this.junkMeshes.values()) this.scene.remove(m);
    this.junkMeshes.clear();
    for (const m of this.bombMeshes.values()) this.scene.remove(m);
    this.bombMeshes.clear();
    for (const m of this.projMeshes.values()) this.scene.remove(m);
    this.projMeshes.clear();
    if (this.survivorMesh) {
      this.scene.remove(this.survivorMesh);
      this.survivorMesh = null;
    }
    if (this.clueMesh) {
      this.scene.remove(this.clueMesh);
      this.clueMesh = null;
    }
    if (this.genMesh) {
      this.scene.remove(this.genMesh);
      this.genMesh = null;
    }
  }

  public syncAndRender(sim: GameSimulation, dt: number): void {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    const rs = sim.getRenderState();
    const roomKey = `${rs.floor}:${rs.roomId}`;

    // Rebuild room geometry when floor or room changes
    if (roomKey !== this.currentRoomKey) {
      this.currentRoomKey = roomKey;
      if (this.roomBuilt) this.scene.remove(this.roomBuilt.group);
      this.clearDynamicRoomObjects();
      this.roomBuilt = buildRoom3D(rs.blueprint, this.pbr);
      this.scene.add(this.roomBuilt.group);

      // Update atmosphere per floor (Floor 1 warm torchlit stone matching the mockup!)
      const fogColors = { 1: 0x131110, 2: 0x141214, 3: 0x0b1326, 4: 0x090c12 };
      const bg = fogColors[rs.floor];
      this.scene.background = new THREE.Color(bg);
      (this.scene.fog as THREE.FogExp2).color.setHex(bg);
      this.ambientLight.intensity = rs.floor === 3 ? 1.12 : rs.floor === 2 ? 1.02 : 1.04;

      // Show Mordecai standing inside Safe Rooms!
      if (rs.blueprint.safeRoom) {
        this.mordecai.visible = true;
        this.mordecai.position.set(
          toWorldX(rs.blueprint.safeRoom.x + rs.blueprint.safeRoom.w - 42),
          0,
          toWorldZ(rs.blueprint.safeRoom.y + 60),
        );
      } else {
        this.mordecai.visible = false;
      }
    }

    const t = rs.animTime;

    // Animated environment props
    if (this.roomBuilt?.stairRing) {
      const mat = this.roomBuilt.stairRing.material as THREE.MeshBasicMaterial;
      mat.color.setHex(rs.stairwellOpen ? 0xf59e0b : 0x64748b);
    }
    if (this.roomBuilt?.portalRing) {
      this.roomBuilt.portalRing.rotation.z = t * 1.4;
      const mat = this.roomBuilt.portalRing.material as THREE.MeshStandardMaterial;
      mat.color.setHex(rs.portalUnlocked ? 0x10b981 : 0x22d3ee);
      mat.emissive.setHex(rs.portalUnlocked ? 0x059669 : 0x06b6d4);
    }
    if (this.roomBuilt?.trackLightGroup) {
      this.roomBuilt.trackLightGroup.position.x = -((t * 14) % 8);
    }
    for (const v of this.roomBuilt?.vatBubbles ?? []) {
      const pulse = 1 + Math.sin(t * 3.8 + v.position.x * 1.7) * 0.07;
      v.scale.set(pulse, pulse, 1);
    }
    for (let i = 0; i < (this.roomBuilt?.torchLights.length ?? 0); i++) {
      const tl = this.roomBuilt!.torchLights[i];
      tl.intensity = 13.5 + Math.sin(t * 11 + i * 2.3) * 2.0 + Math.sin(t * 23 + i) * 0.8;
    }

    // 1. Update Carl (smooth shortest-angle turn + live gear sockets + skeletal animations!)
    const px = toWorldX(rs.player.x);
    const pz = toWorldZ(rs.player.y);
    this.carl.root.position.set(px, 0, pz);
    const targetCarlYaw = -rs.player.facingAngle + Math.PI / 2;
    const carlDiff = Math.atan2(Math.sin(targetCarlYaw - this.carlYaw), Math.cos(targetCarlYaw - this.carlYaw));
    this.carlYaw += carlDiff * (1 - Math.exp(-16 * safeDt));
    this.carl.bodyPivot.rotation.y = this.carlYaw;
    const swing = rs.player.moving ? Math.sin(t * 14) * 0.45 : 0;
    this.carl.leftLeg.rotation.x = swing;
    this.carl.rightLeg.rotation.x = -swing;
    this.carl.leftArm.rotation.x = -swing * 0.7;
    const punch = rs.player.attackAnim > 0 ? Math.sin((rs.player.attackAnim / 0.2) * Math.PI) * 1.4 : 0;
    this.carl.rightArm.rotation.x = swing * 0.7 - punch;
    if (this.carl.hasGLB) {
      if (this.carl.anim) {
        this.carl.anim.setState(rs.player.attackAnim > 0 ? 'attack' : rs.player.moving ? 'move' : 'idle');
        this.carl.anim.update(safeDt);
      } else {
        this.carl.bodyPivot.position.y = rs.player.moving ? Math.abs(Math.sin(t * 14)) * 0.1 : Math.sin(t * 2.2) * 0.025;
        this.carl.glbHolder.rotation.z = rs.player.moving ? Math.sin(t * 14) * 0.045 : 0;
        this.carl.glbHolder.rotation.x = rs.player.attackAnim > 0 ? 0.22 : 0;
      }
    }

    // 1b. Princess Donut trots on the dungeon floor beside Carl's left-rear flank!
    const sideAngle = rs.player.facingAngle + Math.PI * 0.72;
    const targetDX = px + Math.cos(sideAngle) * 1.05;
    const targetDZ = pz + Math.sin(sideAngle) * 1.05;
    const dLerp = 1 - Math.exp(-6.5 * safeDt);
    const stepDX = (targetDX - this.donutPos.x) * dLerp;
    const stepDZ = (targetDZ - this.donutPos.z) * dLerp;
    this.donutPos.x += stepDX;
    this.donutPos.z += stepDZ;
    const dDist = Math.hypot(targetDX - this.donutPos.x, targetDZ - this.donutPos.z);
    this.donut.position.set(this.donutPos.x, 0, this.donutPos.z);
    const targetDonutYaw = dDist > 0.14 ? Math.atan2(stepDX, stepDZ) : this.carlYaw;
    const dDiff = Math.atan2(Math.sin(targetDonutYaw - this.donutYaw), Math.cos(targetDonutYaw - this.donutYaw));
    this.donutYaw += dDiff * (1 - Math.exp(-12 * safeDt));
    this.donut.rotation.y = this.donutYaw;
    const dAnim = this.donut.userData.anim as AnimRigController | undefined;
    if (dAnim) {
      dAnim.setState(dDist > 0.18 || rs.player.moving ? 'move' : 'idle');
      dAnim.update(safeDt);
    }

    this.carl.jacket.visible = rs.equippedSlots.has('jacket') || rs.stats.level >= 1;
    this.carl.gauntlets.forEach((m) => (m.visible = rs.equippedSlots.has('hands') || rs.stats.level >= 1));
    this.carl.kneepads.forEach((m) => (m.visible = rs.equippedSlots.has('knees')));
    this.carl.conductorHat.visible = !this.carl.hasGLB && rs.stats.conductorHatEquipped;
    this.carl.bareFeet.forEach((g) => (g.visible = !rs.stats.bootsEquipped));
    this.carl.boots.forEach((g) => (g.visible = rs.stats.bootsEquipped));
    const ringMat = this.carl.auraRing.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(rs.stats.phaseStepTimer > 0 ? 0x22d3ee : rs.stats.trollRegenTimer > 0 ? 0x34d399 : rs.stats.bootsEquipped ? 0x64748b : 0xf59e0b);

    this.playerLight.position.set(px, 3.1, pz);
    this.playerLight.color.setHex(rs.reflexActive ? 0x67e8f9 : 0xffd28a);

    // Mordecai subtly faces Carl + plays idle clip
    if (this.mordecai.visible) {
      this.mordecai.lookAt(px, 0, pz);
      (this.mordecai.userData.anim as AnimRigController | undefined)?.update(safeDt);
    }

    // 2. Companions with live skeletal AnimationMixer playback
    this.mongo.position.set(toWorldX(rs.mongo.x), 0, toWorldZ(rs.mongo.y));
    this.mongo.rotation.y = -rs.mongo.facing + Math.PI / 2;
    const mAnim = this.mongo.userData.anim as AnimRigController | undefined;
    if (mAnim) {
      mAnim.setState(rs.player.moving ? 'move' : 'idle');
      mAnim.update(safeDt);
    }

    this.katia.root.visible = rs.katia.active;
    if (rs.katia.active) {
      this.katia.root.position.set(toWorldX(rs.katia.x), 0, toWorldZ(rs.katia.y));
      updateKatiaStance3D(this.katia, rs.katia.stance);
      const kAnim = this.katia.root.userData.anim as AnimRigController | undefined;
      if (kAnim) {
        kAnim.setState(rs.player.moving ? 'move' : 'idle');
        kAnim.update(safeDt);
      }
    }

    this.elle.root.visible = rs.elle.active;
    if (rs.elle.active) {
      this.elle.root.position.set(toWorldX(rs.elle.x), Math.sin(t * 3) * 0.06, toWorldZ(rs.elle.y));
      this.elle.shards.rotation.y = t * 2.2;
      const eAnim = this.elle.root.userData.anim as AnimRigController | undefined;
      if (eAnim) {
        eAnim.setState(rs.player.moving ? 'move' : 'idle');
        eAnim.update(safeDt);
      }
    }

    // 3. Survivors / Clues / Ghoul Generators
    if (rs.blueprint.survivor && !rs.survivorRescued) {
      if (!this.survivorMesh) {
        this.survivorMesh = createSurvivorRig3D();
        this.survivorMesh.position.set(toWorldX(rs.blueprint.survivor.x), 0, toWorldZ(rs.blueprint.survivor.y));
        this.scene.add(this.survivorMesh);
      }
      this.survivorMesh.rotation.y = Math.sin(t * 1.4) * 0.25;
      (this.survivorMesh.userData.anim as AnimRigController | undefined)?.update(safeDt);
    } else if (this.survivorMesh) {
      this.scene.remove(this.survivorMesh);
      this.survivorMesh = null;
    }

    if (rs.blueprint.clue && !rs.clueCollected) {
      if (!this.clueMesh) {
        this.clueMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.72, 0.08),
          new THREE.MeshStandardMaterial({
            color: rs.blueprint.clue.kind === 'circus' ? 0xe879f9 : 0xfacc15,
            emissive: rs.blueprint.clue.kind === 'circus' ? 0xc026d3 : 0xd97706,
            emissiveIntensity: 0.75,
          }),
        );
        this.scene.add(this.clueMesh);
      }
      this.clueMesh.position.set(toWorldX(rs.blueprint.clue.x), 1.0 + Math.sin(t * 4) * 0.16, toWorldZ(rs.blueprint.clue.y));
      this.clueMesh.rotation.y = t * 1.6;
    } else if (this.clueMesh) {
      this.scene.remove(this.clueMesh);
      this.clueMesh = null;
    }

    if (rs.blueprint.generator && rs.generatorHp > 0) {
      if (!this.genMesh) {
        this.genMesh = new THREE.Group();
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 1.05, 1.4, 10),
          new THREE.MeshStandardMaterial({ color: 0x14532d, metalness: 0.6, roughness: 0.4 }),
        );
        base.position.y = 0.7;
        const core = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.45),
          new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.5 }),
        );
        core.position.y = 1.9;
        this.genMesh.add(base, core);
        this.genMesh.position.set(toWorldX(rs.blueprint.generator.x), 0, toWorldZ(rs.blueprint.generator.y));
        this.scene.add(this.genMesh);
      }
      this.genMesh.children[1].rotation.y = t * 3;
    } else if (this.genMesh) {
      this.scene.remove(this.genMesh);
      this.genMesh = null;
    }

    // 4. Sync Enemies & Telegraphs
    const liveEnemyIds = new Set(rs.enemies.map((e) => e.id));
    for (const [id, mesh] of this.enemyMeshes) {
      if (!liveEnemyIds.has(id)) {
        this.scene.remove(mesh);
        this.enemyMeshes.delete(id);
      }
    }
    this.telegraphGroup.clear();
    for (const e of rs.enemies) {
      let mesh = this.enemyMeshes.get(e.id);
      if (!mesh) {
        mesh = createEnemyMesh3D(e.kind, e.radius, e.color, e.isBoss, e.isMiniBoss, e.isRageElemental);
        this.enemyMeshes.set(e.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(toWorldX(e.x), 0, toWorldZ(e.y));
      mesh.lookAt(px, 0, pz);
      mesh.scale.setScalar(e.hitFlash > 0 ? 1.1 : 1.0);
      const enAnim = mesh.userData.anim as AnimRigController | undefined;
      if (enAnim) {
        enAnim.setState(e.hitFlash > 0 ? 'hit' : rs.inSafeRoom ? 'idle' : 'move');
        enAnim.update(safeDt);
      }

      if (e.activeTelegraph) {
        const tel = e.activeTelegraph;
        const pct = Math.min(1, tel.elapsed / tel.duration);
        if (tel.pattern === 'charge_lane') {
          const planeGeo = new THREE.PlaneGeometry(toWorldSize(280), toWorldSize(68));
          const lane = new THREE.Mesh(
            planeGeo,
            new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.24 + pct * 0.28, side: THREE.DoubleSide }),
          );
          lane.rotation.x = -Math.PI / 2;
          lane.rotation.z = -tel.angle;
          lane.position.set(
            toWorldX(e.x) + Math.cos(tel.angle) * toWorldSize(140),
            0.05,
            toWorldZ(e.y) + Math.sin(tel.angle) * toWorldSize(140),
          );
          const laneBorder = new THREE.LineSegments(
            new THREE.EdgesGeometry(planeGeo),
            new THREE.LineBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.92 }),
          );
          lane.add(laneBorder);
          this.telegraphGroup.add(lane);
        } else {
          const rad = tel.pattern === 'tentacle_cross' ? 145 : tel.pattern === 'arcane_nova' ? 135 : 125;
          const tx = tel.pattern === 'amalgam_leap' ? toWorldX(tel.targetX) : toWorldX(e.x);
          const tz = tel.pattern === 'amalgam_leap' ? toWorldZ(tel.targetY) : toWorldZ(e.y);
          const disc = new THREE.Mesh(
            new THREE.CircleGeometry(toWorldSize(rad) * pct, 32),
            new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.30, side: THREE.DoubleSide }),
          );
          disc.rotation.x = -Math.PI / 2;
          disc.position.set(tx, 0.05, tz);
          const rim = new THREE.Mesh(
            new THREE.RingGeometry(toWorldSize(rad) * 0.94, toWorldSize(rad), 40),
            new THREE.MeshBasicMaterial({ color: 0xff5a5a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
          );
          rim.rotation.x = -Math.PI / 2;
          rim.position.set(tx, 0.055, tz);
          this.telegraphGroup.add(disc, rim);
        }
      }
    }

    // 5. Barrels, Junk, Live Bombs, Projectiles & Shockwave Rings
    const bIds = new Set(rs.barrels.map((b) => b.id));
    for (const [id, m] of this.barrelMeshes) {
      if (!bIds.has(id)) {
        this.scene.remove(m);
        this.barrelMeshes.delete(id);
      }
    }
    for (const b of rs.barrels) {
      if (!this.barrelMeshes.has(b.id)) {
        const holder = new THREE.Group();
        holder.position.set(toWorldX(b.x), 0, toWorldZ(b.y));
        const fallback = new THREE.Mesh(
          new THREE.CylinderGeometry(0.36, 0.38, 0.92, 12),
          new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.25 }),
        );
        fallback.position.y = 0.46;
        fallback.castShadow = true;
        holder.add(fallback);
        this.barrelMeshes.set(b.id, holder);
        this.scene.add(holder);
        sharedAssetLoader.loadGLB('prop_barrel').then((res) => {
          if (!res) return;
          const norm = normalizeModel(res.scene, 1.0);
          holder.remove(fallback);
          holder.add(norm);
        });
      }
    }

    const jIds = new Set(rs.junk.map((j) => j.id));
    for (const [id, m] of this.junkMeshes) {
      if (!jIds.has(id)) {
        this.scene.remove(m);
        this.junkMeshes.delete(id);
      }
    }
    for (const j of rs.junk) {
      let mesh = this.junkMeshes.get(j.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.22, 0.32),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, emissive: 0x475569, emissiveIntensity: 0.35 }),
        );
        this.junkMeshes.set(j.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(toWorldX(j.x), 0.22 + Math.sin(t * 4 + j.x) * 0.06, toWorldZ(j.y));
      mesh.rotation.y = t * 1.4;
    }

    const bmIds = new Set(rs.bombs.map((b) => b.id));
    for (const [id, m] of this.bombMeshes) {
      if (!bmIds.has(id)) {
        this.scene.remove(m);
        this.bombMeshes.delete(id);
      }
    }
    for (const b of rs.bombs) {
      let mesh = this.bombMeshes.get(b.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(b.isDoomsday ? 0.58 : 0.28, 14, 14),
          new THREE.MeshStandardMaterial({
            color: b.isDoomsday ? 0x06b6d4 : b.isEnemyThrown ? 0xc026d3 : 0xef4444,
            emissive: b.isDoomsday ? 0x22d3ee : b.isEnemyThrown ? 0xa21caf : 0xf97316,
            emissiveIntensity: 1.2,
          }),
        );
        this.bombMeshes.set(b.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(toWorldX(b.x), b.isDoomsday ? 0.72 : 0.36, toWorldZ(b.y));
      mesh.scale.setScalar(1 + Math.abs(Math.sin(t * 14)) * 0.16);
    }

    const prIds = new Set(rs.projectiles.map((p) => p.id));
    for (const [id, m] of this.projMeshes) {
      if (!prIds.has(id)) {
        this.scene.remove(m);
        this.projMeshes.delete(id);
      }
    }
    for (const p of rs.projectiles) {
      let mesh = this.projMeshes.get(p.id);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(p.fromEnemy && p.capturable ? 0.3 : 0.15, 10, 10),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color) }),
        );
        this.projMeshes.set(p.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(toWorldX(p.x), 1.0, toWorldZ(p.y));
    }

    this.ringGroup.clear();
    for (const r of rs.blastRings) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(toWorldSize(r.maxR) * (1 - r.life * 0.5) * 0.85, toWorldSize(r.maxR) * (1 - r.life * 0.5), 32),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(r.color), transparent: true, opacity: Math.max(0, r.life), side: THREE.DoubleSide }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(toWorldX(r.x), 0.08, toWorldZ(r.y));
      this.ringGroup.add(mesh);
    }

    // 6. Camera Director update (free-orbit overhead OR cinematic over-the-shoulder dialogue!)
    this.director.update(
      this.camera,
      new THREE.Vector3(px, 0, pz),
      this.cursorWorld,
      rs.screenShake,
      safeDt,
    );

    this.renderer.render(this.scene, this.camera);
  }

  public getMordecaiWorldPos(): THREE.Vector3 {
    return this.mordecai.position.clone();
  }

  public getDebugState(): { roomKey: string; carlHasGLB: boolean; enemyCount: number; barrelCount: number } {
    return {
      roomKey: this.currentRoomKey,
      carlHasGLB: this.carl.hasGLB,
      enemyCount: this.enemyMeshes.size,
      barrelCount: this.barrelMeshes.size,
    };
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
