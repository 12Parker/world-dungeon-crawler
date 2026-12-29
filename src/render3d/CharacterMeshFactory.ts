/**
 * CharacterMeshFactory — modular 3D rigs powered by verified CC0-1.0 KayKit & Quaternius GLBs,
 * real skeletal AnimationMixer playback, Carl's heart-patterned boxers & live gear sockets,
 * and a bespoke sculpted 3D Princess Donut Persian show cat.
 * Procedural PBR proxy rigs remain active as instant first-frame placeholders before GLBs resolve.
 */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { KatiaMorphStance } from '../types/game';
import { AnimRigController, normalizeModel, sharedAssetLoader, tintModel } from './AssetLoader';
import type { ProceduralPBRTextures } from './ProceduralPBRTextures';

export interface CarlRig3D {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  glbHolder: THREE.Group;
  proceduralBody: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bareFeet: THREE.Group[];
  boots: THREE.Group[];
  jacket: THREE.Mesh;
  gauntlets: THREE.Mesh[];
  kneepads: THREE.Mesh[];
  conductorHat: THREE.Group;
  auraRing: THREE.Mesh;
  donut: THREE.Group;
  donutTail: THREE.Group;
  anim: AnimRigController | null;
  hasGLB: boolean;
}

/** High-detail bespoke sculpted 3D Princess Donut (fluffy orange Persian + emerald eyes + jeweled gold tiara). */
export function createSculptedDonut3D(): { donut: THREE.Group; tail: THREE.Group } {
  const donut = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0xe66414, roughness: 0.92 });
  const fluff = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.96 });
  const darkOrange = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.92 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.9, roughness: 0.18 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.5 });
  const emerald = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.35, roughness: 0.15 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Plush rounded Persian body + fluffy mane ruff
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), fur);
  torso.scale.set(1.02, 0.85, 1.28);
  torso.castShadow = true;
  donut.add(torso);

  const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), fluff);
  ruff.scale.set(1.18, 0.95, 0.85);
  ruff.position.set(0, 0.04, 0.14);
  donut.add(ruff);

  // Cute sitting paws
  for (const s of [-1, 1]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), fluff);
    paw.scale.set(0.95, 0.65, 1.35);
    paw.position.set(s * 0.11, -0.14, 0.16);
    donut.add(paw);
  }

  // Round Persian head + puffy cheeks
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), fur);
  head.scale.set(1.08, 0.96, 1.0);
  head.position.set(0, 0.2, 0.17);
  head.castShadow = true;
  donut.add(head);

  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), fluff);
    cheek.position.set(s * 0.12, 0.16, 0.22);
    donut.add(cheek);

    // Tufted ears
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), fur);
    ear.position.set(s * 0.115, 0.35, 0.16);
    ear.rotation.z = -s * 0.28;
    donut.add(ear);
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.075, 5), pink);
    innerEar.position.set(s * 0.115, 0.34, 0.18);
    innerEar.rotation.z = -s * 0.28;
    donut.add(innerEar);

    // Expressive emerald eyes + pupils + catchlights
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), emerald);
    eye.position.set(s * 0.068, 0.22, 0.31);
    donut.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), pupilMat);
    pupil.position.set(s * 0.068, 0.22, 0.345);
    donut.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), glintMat);
    glint.position.set(s * 0.056, 0.236, 0.358);
    donut.add(glint);
  }

  // Tiny pink Persian nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), pink);
  nose.scale.set(1.2, 0.8, 0.9);
  nose.position.set(0, 0.185, 0.345);
  donut.add(nose);

  // 5-Point Jeweled Gold Tiara
  const tiaraBase = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 8, 18), gold);
  tiaraBase.rotation.x = Math.PI / 2;
  tiaraBase.position.set(0, 0.345, 0.18);
  donut.add(tiaraBase);
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.42;
    const h = i === 0 ? 0.11 : Math.abs(i) === 1 ? 0.08 : 0.055;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.024, h, 5), gold);
    spike.position.set(Math.sin(a) * 0.1, 0.345 + h * 0.5, 0.18 + Math.cos(a) * 0.1);
    donut.add(spike);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036), new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xdb2777, emissiveIntensity: 0.6 }));
  gem.position.set(0, 0.41, 0.285);
  donut.add(gem);

  // Multi-segment fluffy plume tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.04, -0.22);
  const segSpecs: [number, number, number, number][] = [
    [0, 0.05, -0.05, 0.065],
    [0, 0.14, -0.1, 0.08],
    [0, 0.24, -0.08, 0.092],
    [0, 0.33, -0.02, 0.078],
    [0, 0.38, 0.06, 0.056],
  ];
  for (let i = 0; i < segSpecs.length; i++) {
    const [tx, ty, tz, tr] = segSpecs[i];
    const puff = new THREE.Mesh(new THREE.SphereGeometry(tr, 10, 8), i % 2 === 0 ? fur : darkOrange);
    puff.position.set(tx, ty, tz);
    tail.add(puff);
  }
  donut.add(tail);

  return { donut, tail };
}

export function createCarlRig3D(pbr: ProceduralPBRTextures): CarlRig3D {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const glbHolder = new THREE.Group();
  glbHolder.visible = false;
  bodyPivot.add(glbHolder);

  const proceduralBody = new THREE.Group();
  bodyPivot.add(proceduralBody);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3ad86, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1b, roughness: 0.85 });
  const boxerMat = new THREE.MeshStandardMaterial({ map: pbr.getBoxersTexture(), roughness: 0.85 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.55, metalness: 0.1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.78, roughness: 0.3 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x2d2a26, roughness: 0.9 });

  // Procedural fallback body
  const legGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.65, 10);
  const leftLeg = new THREE.Mesh(legGeo, skinMat);
  leftLeg.position.set(-0.15, 0.42, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, skinMat);
  rightLeg.position.set(0.15, 0.42, 0);
  rightLeg.castShadow = true;
  proceduralBody.add(leftLeg, rightLeg);

  const kneepads: THREE.Mesh[] = [];
  const bareFeet: THREE.Group[] = [];
  const boots: THREE.Group[] = [];
  for (const leg of [leftLeg, rightLeg]) {
    const kp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.24), metalMat);
    kp.position.set(0, -0.02, 0.04);
    kp.castShadow = true;
    leg.add(kp);
    kneepads.push(kp);

    const bare = new THREE.Group();
    const footMain = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.3), skinMat);
    footMain.position.set(0, -0.36, 0.06);
    bare.add(footMain);
    leg.add(bare);
    bareFeet.push(bare);

    const boot = new THREE.Group();
    const bm = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.18, 0.34), bootMat);
    bm.position.set(0, -0.32, 0.06);
    boot.add(bm);
    boot.visible = false;
    leg.add(boot);
    boots.push(boot);
  }

  const boxers = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.34), boxerMat);
  boxers.position.set(0, 0.82, 0);
  proceduralBody.add(boxers);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.32), skinMat);
  torso.position.set(0, 1.24, 0);
  proceduralBody.add(torso);
  const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 0.38), jacketMat);
  jacket.position.set(0, 1.25, 0);
  proceduralBody.add(jacket);

  const makeArm = (side: number): { arm: THREE.Group; gauntlet: THREE.Mesh } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 1.46, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.56, 8), skinMat);
    upper.position.y = -0.25;
    arm.add(upper);
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.28, 0.21), metalMat);
    gauntlet.position.y = -0.45;
    arm.add(gauntlet);
    return { arm, gauntlet };
  };
  const lA = makeArm(-1);
  const rA = makeArm(1);
  proceduralBody.add(lA.arm, rA.arm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 14), skinMat);
  head.position.set(0, 1.78, 0);
  proceduralBody.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.set(0, 1.81, -0.02);
  proceduralBody.add(hair);

  // Conductor's Hat socket attached to bodyPivot (always works with both procedural & GLB Carl!)
  const conductorHat = new THREE.Group();
  const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }));
  const hatBadge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.06), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 }));
  hatBadge.position.set(0, 0.02, 0.22);
  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.22), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
  brim.position.set(0, -0.08, 0.2);
  conductorHat.add(hatBase, hatBadge, brim);
  conductorHat.position.set(0, 1.98, 0);
  conductorHat.visible = false;
  bodyPivot.add(conductorHat);

  // Selection / barefoot status ring
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 32),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.82 }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  // Bespoke sculpted Princess Donut perched near Carl's shoulder
  const { donut, tail: donutTail } = createSculptedDonut3D();
  donut.position.set(0.46, 1.56, -0.1);
  bodyPivot.add(donut);

  const rig: CarlRig3D = {
    root,
    bodyPivot,
    glbHolder,
    proceduralBody,
    leftLeg,
    rightLeg,
    leftArm: lA.arm,
    rightArm: rA.arm,
    bareFeet,
    boots,
    jacket,
    gauntlets: [lA.gauntlet, rA.gauntlet],
    kneepads,
    conductorHat,
    auraRing,
    donut,
    donutTail,
    anim: null,
    hasGLB: false,
  };

  // Upgrade to CC0 Quaternius barefoot Beach.glb with Carl's iconic heart-patterned boxers!
  sharedAssetLoader.loadGLB('carl').then((res) => {
    if (!res) return;
    res.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const swap = (mat: THREE.Material): THREE.Material => {
        if (mat.name === 'Red_Dark' && mat instanceof THREE.MeshStandardMaterial) {
          const boxerCopy = mat.clone();
          boxerCopy.color.setHex(0xffffff);
          boxerCopy.map = pbr.getBoxersTexture();
          boxerCopy.needsUpdate = true;
          return boxerCopy;
        }
        return mat;
      };
      obj.material = Array.isArray(obj.material) ? obj.material.map(swap) : swap(obj.material);
    });
    const norm = normalizeModel(res.scene, 1.88);
    glbHolder.clear();
    glbHolder.add(norm);
    glbHolder.visible = true;
    proceduralBody.visible = false;
    rig.hasGLB = true;
    if (res.animations.length > 0) {
      rig.anim = new AnimRigController(res.scene, res.animations);
    }
  });

  return rig;
}

export function createMongoRig3D(): THREE.Group {
  const g = new THREE.Group();
  const placeholder = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.65 }),
  );
  placeholder.position.y = 0.45;
  g.add(placeholder);

  // Red spiked collar stays visible around Mongo
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.032, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 }),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.66, 0.34);
  g.add(collar);

  sharedAssetLoader.loadGLB('mongo').then((res) => {
    if (!res) return;
    tintModel(res.scene, 0x14b8a6, 0.55);
    const norm = normalizeModel(res.scene, 1.08);
    g.remove(placeholder);
    g.add(norm);
    if (res.animations.length > 0) {
      g.userData.anim = new AnimRigController(res.scene, res.animations);
    }
  });
  return g;
}

export function createKatiaRig3D(): { root: THREE.Group; shieldMesh: THREE.Mesh; ramMesh: THREE.Mesh; anchorMesh: THREE.Mesh } {
  const root = new THREE.Group();
  const placeholder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 1.45, 10),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 }),
  );
  placeholder.position.y = 0.72;
  root.add(placeholder);

  const shieldMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.35, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, transparent: true, opacity: 0.72 }),
  );
  shieldMesh.position.set(0, 0.88, 0.56);
  root.add(shieldMesh);

  const ramMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.3, 6),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.3 }),
  );
  ramMesh.rotation.x = Math.PI / 2;
  ramMesh.position.set(0, 0.9, 0.6);
  ramMesh.visible = false;
  root.add(ramMesh);

  const anchorMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.92, 0.38, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 }),
  );
  anchorMesh.position.y = 0.2;
  anchorMesh.visible = false;
  root.add(anchorMesh);

  sharedAssetLoader.loadGLB('katia').then((res) => {
    if (!res) return;
    const norm = normalizeModel(res.scene, 1.86);
    root.remove(placeholder);
    root.add(norm);
    if (res.animations.length > 0) {
      root.userData.anim = new AnimRigController(res.scene, res.animations);
    }
  });

  return { root, shieldMesh, ramMesh, anchorMesh };
}

export function updateKatiaStance3D(
  rig: { shieldMesh: THREE.Mesh; ramMesh: THREE.Mesh; anchorMesh: THREE.Mesh },
  stance: KatiaMorphStance,
): void {
  rig.shieldMesh.visible = stance === 'SHIELD';
  rig.ramMesh.visible = stance === 'RAM';
  rig.anchorMesh.visible = stance === 'ANCHOR';
}

export function createElleRig3D(): { root: THREE.Group; shards: THREE.Group } {
  const root = new THREE.Group();
  const placeholder = new THREE.Mesh(
    new THREE.ConeGeometry(0.36, 1.3, 10),
    new THREE.MeshStandardMaterial({ color: 0x67e8f9, roughness: 0.45 }),
  );
  placeholder.position.y = 0.75;
  root.add(placeholder);

  const shards = new THREE.Group();
  shards.position.y = 1.15;
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 0.9, roughness: 0.15 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), iceMat);
    s.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
    shards.add(s);
  }
  root.add(shards);

  sharedAssetLoader.loadGLB('elle').then((res) => {
    if (!res) return;
    tintModel(res.scene, 0x67e8f9, 0.35);
    const norm = normalizeModel(res.scene, 1.72);
    root.remove(placeholder);
    root.add(norm);
    if (res.animations.length > 0) {
      root.userData.anim = new AnimRigController(res.scene, res.animations);
    }
  });
  return { root, shards };
}

export function createMordecaiRig3D(): THREE.Group {
  const g = new THREE.Group();
  const placeholder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.32, 1.05, 10),
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 }),
  );
  placeholder.position.y = 0.55;
  g.add(placeholder);

  // Brass ledger & gold spectacles props stay anchored to Mordecai
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.08), gold);
  book.position.set(0.32, 0.78, 0.28);
  g.add(book);

  sharedAssetLoader.loadGLB('mordecai').then((res) => {
    if (!res) return;
    const norm = normalizeModel(res.scene, 1.18);
    g.remove(placeholder);
    g.add(norm);
    if (res.animations.length > 0) {
      g.userData.anim = new AnimRigController(res.scene, res.animations);
    }
  });
  return g;
}

export function createSurvivorRig3D(): THREE.Group {
  const g = new THREE.Group();
  const beacon = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.85, 24),
    new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide }),
  );
  beacon.rotation.x = -Math.PI / 2;
  beacon.position.y = 0.04;
  g.add(beacon);

  const placeholder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.3, 1.35, 10),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.35 }),
  );
  placeholder.position.y = 0.72;
  g.add(placeholder);

  sharedAssetLoader.loadGLB('survivor').then((res) => {
    if (!res) return;
    const norm = normalizeModel(res.scene, 1.75);
    g.remove(placeholder);
    g.add(norm);
    if (res.animations.length > 0) {
      g.userData.anim = new AnimRigController(res.scene, res.animations);
    }
  });
  return g;
}

interface EnemyGLBSpec {
  key: string;
  height: number;
  tint?: number;
  tintStrength?: number;
}

const ENEMY_GLB_MAP: Record<string, EnemyGLBSpec> = {
  goblin: { key: 'goblin', height: 1.32, tint: 0x6ea843, tintStrength: 0.6 },
  meth_llama: { key: 'meth_llama', height: 1.65, tint: 0xd49b4b, tintStrength: 0.25 },
  revup_cultist: { key: 'revup_cultist', height: 1.74, tint: 0x45b5a8, tintStrength: 0.45 },
  bonker: { key: 'bonker', height: 1.98, tint: 0x9c7853, tintStrength: 0.22 },
  ruin_stalker: { key: 'ruin_stalker', height: 1.85, tint: 0x5889c4, tintStrength: 0.45 },
  shock_chomper: { key: 'shock_chomper', height: 0.96, tint: 0x38b6d6, tintStrength: 0.5 },
  gobdozer_boss: { key: 'gobdozer_boss', height: 2.35, tint: 0xd96528, tintStrength: 0.35 },
  magister_boss: { key: 'magister_boss', height: 2.48, tint: 0x8b5cf6, tintStrength: 0.3 },
  hoarder_miniboss: { key: 'bonker', height: 2.25, tint: 0xa38252, tintStrength: 0.4 },
  juicer_miniboss: { key: 'bonker', height: 2.32, tint: 0xe07a38, tintStrength: 0.42 },
  circus_miniboss: { key: 'survivor', height: 2.22, tint: 0xc97b38, tintStrength: 0.45 },
  pooka_miniboss: { key: 'survivor', height: 2.15, tint: 0xd97706, tintStrength: 0.42 },
};

export function createEnemyMesh3D(
  kind: string,
  radiusPx: number,
  colorHex: string,
  isBoss = false,
  isMiniBoss = false,
  isRage = false,
): THREE.Group {
  const g = new THREE.Group();
  const r = Math.max(0.32, radiusPx / 32);

  // Ground aggro ring
  const ringCol = isRage ? 0xef4444 : isBoss || isMiniBoss ? 0xf59e0b : 0xdc2626;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.92, r * 1.08, 24),
    new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  g.add(ring);

  // Immediate placeholder (kept for Krakaren & Rage Elemental bespoke sculpts!)
  const placeholder = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: isBoss ? 0.45 : 0.7,
    emissive: isRage ? new THREE.Color(0x991b1b) : new THREE.Color(0x000000),
    emissiveIntensity: isRage ? 0.95 : 0,
  });

  if (kind === 'krakaren_boss') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 16, 12), baseMat);
    dome.position.y = r * 0.95;
    dome.castShadow = true;
    placeholder.add(dome);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, r * 1.35, 8), new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.4 }));
      tent.position.set(Math.cos(a) * r * 0.85, 0.45, Math.sin(a) * r * 0.85);
      tent.rotation.z = Math.cos(a) * 0.65;
      tent.rotation.x = Math.sin(a) * 0.65;
      placeholder.add(tent);
    }
    g.add(placeholder);
    return g;
  }

  if (isRage) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.48), baseMat);
      puff.position.set(Math.cos(a) * r * 0.45, 0.9 + Math.sin(a) * 0.25, Math.sin(a) * r * 0.45);
      placeholder.add(puff);
    }
    g.add(placeholder);
    return g;
  }

  // Temporary cylinder while GLB streams in
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.55, r * 1.45, 8), baseMat);
  body.position.y = r * 0.72;
  placeholder.add(body);
  g.add(placeholder);

  // Special multi-ghoul fused Amalgam boss using 3 KayKit ghoul_minion.glb!
  if (kind === 'ghoul_amalgam_boss') {
    sharedAssetLoader.loadGLB('ghoul_minion').then((res) => {
      if (!res) return;
      g.remove(placeholder);
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.75, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.9 }),
      );
      core.position.y = 1.05;
      g.add(core);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const clone = SkeletonUtils.clone(res.scene) as THREE.Group;
        tintModel(clone, 0xd94848, 0.4);
        const norm = normalizeModel(clone, 2.0);
        norm.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
        norm.rotation.y = -a;
        g.add(norm);
      }
    });
    return g;
  }

  const spec = ENEMY_GLB_MAP[kind];
  if (!spec) return g;

  sharedAssetLoader.loadGLB(spec.key).then((res) => {
    if (!res) return;
    if (spec.tint !== undefined) tintModel(res.scene, spec.tint, spec.tintStrength ?? 0.4);
    const norm = normalizeModel(res.scene, spec.height);
    g.remove(placeholder);
    g.add(norm);

    if (kind === 'gobdozer_boss') {
      // Attach gleaming steel bulldozer blade onto front of Tank2!
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.65, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xa8a29e, metalness: 0.85, roughness: 0.28 }),
      );
      blade.position.set(0, 0.35, 1.55);
      blade.castShadow = true;
      g.add(blade);
    } else if (kind === 'magister_boss') {
      const cryMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.95 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), cryMat);
        cr.position.set(Math.cos(a) * 1.15, 1.4, Math.sin(a) * 1.15);
        g.add(cr);
      }
    } else if (isMiniBoss) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.055, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.2 }),
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = spec.height + 0.14;
      g.add(crown);
    }

    if (res.animations.length > 0) {
      g.userData.anim = new AnimRigController(res.scene, res.animations);
    }
  });

  return g;
}
