/**
 * CharacterMeshFactory — modular articulated 3D PBR rigs with live gear sockets.
 * Carl visibly reflects equipped gear (boxers, jacket, gauntlets, kneepads, conductor hat,
 * bare feet vs. orthopedic boots), Donut rides near his shoulder with a gold tiara, Mongo
 * darts with a feathered tail, Katia swaps between 3 distinct shapes, Elle orbits ice shards,
 * and every boss has a bespoke multi-part 3D silhouette.
 */
import * as THREE from 'three';
import type { KatiaMorphStance } from '../types/game';
import { sharedAssetLoader } from './AssetLoader';
import type { ProceduralPBRTextures } from './ProceduralPBRTextures';

export interface CarlRig3D {
  root: THREE.Group;
  bodyPivot: THREE.Group;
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
  donutTail: THREE.Mesh;
}

export function createCarlRig3D(pbr: ProceduralPBRTextures): CarlRig3D {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3ad86, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1b, roughness: 0.85 });
  const boxerMat = new THREE.MeshStandardMaterial({ map: pbr.getBoxersTexture(), roughness: 0.85 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.55, metalness: 0.1 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.78, roughness: 0.3 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x2d2a26, roughness: 0.9 });

  // Legs + knee pads + bare feet / boots sockets
  const legGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.65, 10);
  const leftLeg = new THREE.Mesh(legGeo, skinMat);
  leftLeg.position.set(-0.15, 0.42, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(legGeo, skinMat);
  rightLeg.position.set(0.15, 0.42, 0);
  rightLeg.castShadow = true;
  bodyPivot.add(leftLeg, rightLeg);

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
    footMain.castShadow = true;
    bare.add(footMain);
    for (let k = -1; k <= 1; k++) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), skinMat);
      toe.position.set(k * 0.052, -0.37, 0.21);
      bare.add(toe);
    }
    leg.add(bare);
    bareFeet.push(bare);

    const boot = new THREE.Group();
    const bm = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.18, 0.34), bootMat);
    bm.position.set(0, -0.32, 0.06);
    bm.castShadow = true;
    boot.add(bm);
    boot.visible = false;
    leg.add(boot);
    boots.push(boot);
  }

  // Heart-patterned boxer shorts
  const boxers = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.34), boxerMat);
  boxers.position.set(0, 0.82, 0);
  boxers.castShadow = true;
  bodyPivot.add(boxers);

  // Bare torso underneath
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.32), skinMat);
  torso.position.set(0, 1.24, 0);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Leather Jacket socket (slightly wider outer shell)
  const jacket = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.64, 0.38), jacketMat);
  jacket.position.set(0, 1.25, 0);
  jacket.castShadow = true;
  bodyPivot.add(jacket);

  // Arms + Sapper Gauntlets
  const makeArm = (side: number): { arm: THREE.Group; gauntlet: THREE.Mesh } => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.38, 1.46, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.56, 8), skinMat);
    upper.position.y = -0.25;
    upper.castShadow = true;
    arm.add(upper);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), skinMat);
    fist.position.y = -0.54;
    arm.add(fist);
    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.28, 0.21), metalMat);
    gauntlet.position.y = -0.45;
    gauntlet.castShadow = true;
    arm.add(gauntlet);
    return { arm, gauntlet };
  };
  const lA = makeArm(-1);
  const rA = makeArm(1);
  bodyPivot.add(lA.arm, rA.arm);

  // Head + Hair + Beard
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 14), skinMat);
  head.position.set(0, 1.78, 0);
  head.castShadow = true;
  bodyPivot.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.245, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.set(0, 1.81, -0.02);
  bodyPivot.add(hair);

  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), hairMat);
  beard.position.set(0, 1.66, 0.14);
  bodyPivot.add(beard);

  // Souvenir Conductor's Hat socket
  const conductorHat = new THREE.Group();
  const hatBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.25, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }),
  );
  const hatBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.08, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.2 }),
  );
  hatBadge.position.set(0, 0.02, 0.24);
  const brim = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.04, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }),
  );
  brim.position.set(0, -0.08, 0.2);
  conductorHat.add(hatBase, hatBadge, brim);
  conductorHat.position.set(0, 2.02, 0);
  conductorHat.visible = false;
  bodyPivot.add(conductorHat);

  // Subtle selection / barefoot status ring on the ground
  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 32),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  root.add(auraRing);

  // Princess Donut (fluffy orange Persian show cat perched near Carl's shoulder!)
  const donut = new THREE.Group();
  const catFur = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.92 });
  const catBelly = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.95 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.85, roughness: 0.2 });

  const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), catFur);
  dBody.scale.set(1.0, 0.82, 1.25);
  dBody.castShadow = true;
  donut.add(dBody);
  const dChest = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), catBelly);
  dChest.position.set(0, -0.02, 0.16);
  donut.add(dChest);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), catFur);
  dHead.position.set(0, 0.18, 0.17);
  dHead.castShadow = true;
  donut.add(dHead);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 5), catFur);
    ear.position.set(s * 0.1, 0.34, 0.16);
    donut.add(ear);
  }
  const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.022, 6, 12), goldMat);
  tiara.rotation.x = Math.PI / 2;
  tiara.position.set(0, 0.33, 0.18);
  donut.add(tiara);
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.038), new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
  jewel.position.set(0, 0.36, 0.26);
  donut.add(jewel);
  const donutTail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.32, 6), catFur);
  donutTail.position.set(0, 0.12, -0.28);
  donutTail.rotation.x = -0.5;
  donut.add(donutTail);

  donut.position.set(0.45, 1.62, -0.15);
  bodyPivot.add(donut);

  // Try optional GLB upgrade seamlessly (Option A!)
  sharedAssetLoader.loadOptionalGLB('carl').then((glb) => {
    if (glb) {
      glb.scale.setScalar(1);
      bodyPivot.clear();
      bodyPivot.add(glb);
      bodyPivot.add(donut);
    }
  });

  return {
    root,
    bodyPivot,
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
  };
}

export function createMongoRig3D(): THREE.Group {
  const g = new THREE.Group();
  const teal = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.65 });
  const crest = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.5 });
  const collar = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), teal);
  body.scale.set(0.85, 0.72, 1.45);
  body.position.y = 0.48;
  body.castShadow = true;
  g.add(body);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), teal);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.52, -0.68);
  g.add(tail);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.38, 8), teal);
  neck.position.set(0, 0.68, 0.38);
  neck.rotation.x = 0.45;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.42), crest);
  head.position.set(0, 0.85, 0.55);
  head.castShadow = true;
  g.add(head);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 6, 12), collar);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 0.68, 0.36);
  g.add(ring);

  return g;
}

export function createKatiaRig3D(): { root: THREE.Group; shieldMesh: THREE.Mesh; ramMesh: THREE.Mesh; anchorMesh: THREE.Mesh } {
  const root = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.82, roughness: 0.25 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xecd0ba, roughness: 0.7 });

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 1.4, 12), metal);
  core.position.y = 0.75;
  core.castShadow = true;
  root.add(core);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skin);
  head.position.y = 1.66;
  head.castShadow = true;
  root.add(head);

  const shieldMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.35, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, transparent: true, opacity: 0.82 }),
  );
  shieldMesh.position.set(0, 0.85, 0.48);
  root.add(shieldMesh);

  const ramMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.55, 1.3, 6),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.7, roughness: 0.3 }),
  );
  ramMesh.rotation.x = Math.PI / 2;
  ramMesh.position.set(0, 0.9, 0.52);
  ramMesh.visible = false;
  root.add(ramMesh);

  const anchorMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.92, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 }),
  );
  anchorMesh.position.y = 0.25;
  anchorMesh.visible = false;
  root.add(anchorMesh);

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
  const robe = new THREE.MeshStandardMaterial({ color: 0x67e8f9, roughness: 0.45, metalness: 0.2 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf3e8dc, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.25, 12), robe);
  body.position.y = 0.78;
  body.castShadow = true;
  root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), skin);
  head.position.y = 1.56;
  root.add(head);

  const shards = new THREE.Group();
  shards.position.y = 1.1;
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 0.8, roughness: 0.15 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), iceMat);
    s.position.set(Math.cos(a) * 0.65, 0, Math.sin(a) * 0.65);
    shards.add(s);
  }
  root.add(shards);
  return { root, shards };
}

export function createMordecaiRig3D(): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 });
  const vest = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8, roughness: 0.25 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.05, 12), vest);
  body.position.y = 0.65;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), fur);
  head.scale.set(0.95, 0.9, 1.35);
  head.position.set(0, 1.36, 0.08);
  head.castShadow = true;
  g.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 12), fur);
    ear.rotation.x = Math.PI / 2;
    ear.position.set(s * 0.22, 1.56, -0.02);
    g.add(ear);
    const lens = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 12), gold);
    lens.position.set(s * 0.09, 1.4, 0.36);
    g.add(lens);
  }
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.08), gold);
  book.position.set(0.28, 0.88, 0.24);
  g.add(book);

  sharedAssetLoader.loadOptionalGLB('mordecai').then((glb) => {
    if (glb) {
      g.clear();
      g.add(glb);
    }
  });
  return g;
}

export function createEnemyMesh3D(kind: string, radiusPx: number, colorHex: string, isBoss = false, isMiniBoss = false, isRage = false): THREE.Group {
  const g = new THREE.Group();
  const r = Math.max(0.32, radiusPx / 32);
  const baseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: isBoss ? 0.45 : 0.7,
    metalness: kind === 'gobdozer_boss' ? 0.68 : 0.15,
    emissive: isRage ? new THREE.Color(0x991b1b) : new THREE.Color(0x000000),
    emissiveIntensity: isRage ? 0.9 : 0,
  });

  if (kind === 'gobdozer_boss') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, r * 1.0, r * 1.8), baseMat);
    chassis.position.y = r * 0.65;
    chassis.castShadow = true;
    g.add(chassis);
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
    for (const s of [-1, 1]) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(r * 0.35, r * 0.55, r * 2.0), treadMat);
      tread.position.set(s * r * 0.92, r * 0.3, 0);
      tread.castShadow = true;
      g.add(tread);
    }
    const blade = new THREE.Mesh(new THREE.BoxGeometry(r * 2.25, r * 0.48, 0.2), new THREE.MeshStandardMaterial({ color: 0xa8a29e, metalness: 0.8, roughness: 0.3 }));
    blade.position.set(0, r * 0.28, r * 1.05);
    g.add(blade);
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.1, 8), treadMat);
    stack.position.set(-r * 0.45, r * 1.5, -r * 0.45);
    g.add(stack);
  } else if (kind === 'krakaren_boss') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 16, 12), baseMat);
    dome.position.y = r * 0.95;
    dome.castShadow = true;
    g.add(dome);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, r * 1.35, 8), new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.4 }));
      tent.position.set(Math.cos(a) * r * 0.85, 0.45, Math.sin(a) * r * 0.85);
      tent.rotation.z = Math.cos(a) * 0.65;
      tent.rotation.x = Math.sin(a) * 0.65;
      g.add(tent);
    }
  } else if (kind === 'magister_boss') {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, r * 2.1, 10), baseMat);
    robe.position.y = r * 1.1;
    robe.castShadow = true;
    g.add(robe);
    const cryMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.8 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.18), cryMat);
      cr.position.set(Math.cos(a) * r * 1.1, r * 1.1, Math.sin(a) * r * 1.1);
      g.add(cr);
    }
  } else if (kind === 'ghoul_amalgam_boss') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const lump = new THREE.Mesh(new THREE.SphereGeometry(r * 0.56, 10, 10), baseMat);
      lump.position.set(Math.cos(a) * r * 0.42, r * 0.65 + (i % 2) * 0.25, Math.sin(a) * r * 0.42);
      lump.castShadow = true;
      g.add(lump);
    }
  } else if (isRage) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.48), baseMat);
      puff.position.set(Math.cos(a) * r * 0.45, 0.9 + Math.sin(a) * 0.25, Math.sin(a) * r * 0.45);
      g.add(puff);
    }
  } else if (kind === 'meth_llama') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(r * 0.85, r * 0.72, r * 1.45), baseMat);
    body.position.y = r * 0.75;
    body.castShadow = true;
    g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, r * 1.1, 8), baseMat);
    neck.position.set(0, r * 1.45, r * 0.48);
    g.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.42), baseMat);
    head.position.set(0, r * 1.95, r * 0.55);
    g.add(head);
  } else {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.6, r * 1.55, 10), baseMat);
    body.position.y = r * 0.82;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(r * 0.44, 10, 10), baseMat);
    head.position.y = r * 1.8;
    head.castShadow = true;
    g.add(head);
    if (isMiniBoss) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.45, 0.06, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.2 }),
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = r * 2.15;
      g.add(crown);
    }
  }

  // Ground aggro ring
  const ringCol = isRage ? 0xef4444 : isBoss || isMiniBoss ? 0xf59e0b : 0xdc2626;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r * 0.92, r * 1.08, 24),
    new THREE.MeshBasicMaterial({ color: ringCol, side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  g.add(ring);

  sharedAssetLoader.loadOptionalGLB(kind).then((glb) => {
    if (glb) {
      g.clear();
      g.add(glb);
      g.add(ring);
    }
  });
  return g;
}
