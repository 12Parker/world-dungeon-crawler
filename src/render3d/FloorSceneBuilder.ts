/**
 * FloorSceneBuilder — extrudes any RoomBlueprint directly into aligned Three.js PBR geometry
 * so 3D walls, pillars, moonshine vats, subway poles, doors, Safe Rooms, portals, and stairwells
 * match GameSimulation collision coordinates 100%.
 */
import * as THREE from 'three';
import type { RoomBlueprint } from '../engine/FloorGenerator';
import { normalizeModel, sharedAssetLoader } from './AssetLoader';
import type { ProceduralPBRTextures } from './ProceduralPBRTextures';

export const WORLD_SCALE = 36; // 36px (2D) = 1.0m (3D)
export const ROOM_PX_W = 1040;
export const ROOM_PX_H = 620;

export function toWorldX(px: number): number {
  return (px - ROOM_PX_W / 2) / WORLD_SCALE;
}

export function toWorldZ(py: number): number {
  return (py - ROOM_PX_H / 2) / WORLD_SCALE;
}

export function toWorldSize(px: number): number {
  return px / WORLD_SCALE;
}

export interface BuiltRoomVisuals {
  group: THREE.Group;
  stairRing: THREE.Mesh | null;
  portalRing: THREE.Mesh | null;
  trackLightGroup: THREE.Group | null;
  vatBubbles: THREE.Mesh[];
  torchLights: THREE.PointLight[];
}

export function buildRoom3D(bp: RoomBlueprint, pbr: ProceduralPBRTextures): BuiltRoomVisuals {
  const group = new THREE.Group();
  const rw = toWorldSize(ROOM_PX_W);
  const rd = toWorldSize(ROOM_PX_H);
  const isCircus = bp.kind === 'circus' || /circus|big top/i.test(bp.title);

  // 1. Floor Slab
  const floorTex = pbr.getFloorSet(bp.theme, isCircus);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.08,
    roughness: bp.theme === 'iron_tangle_train' ? 0.55 : 0.85,
    metalness: bp.theme === 'iron_tangle_train' ? 0.35 : 0.05,
  });
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(rw, rd), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = bp.theme === 'cinderblock' ? -0.02 : 0;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Sculpted 3D flagstone tiles (single InstancedMesh draw call) on Floor 1
  if (bp.theme === 'cinderblock') {
    sharedAssetLoader.loadGLB('prop_floor').then((res) => {
      if (!res) return;
      let srcMesh: THREE.Mesh | null = null;
      res.scene.traverse((o) => {
        if (!srcMesh && o instanceof THREE.Mesh) srcMesh = o;
      });
      if (!srcMesh) return;
      const found = srcMesh as THREE.Mesh;
      const geom = found.geometry;
      geom.computeBoundingBox();
      const bbox = geom.boundingBox!;
      const rawW = Math.max(0.01, bbox.max.x - bbox.min.x);
      const rawH = Math.max(0.01, bbox.max.y - bbox.min.y);
      const rawD = Math.max(0.01, bbox.max.z - bbox.min.z);
      const cxRaw = (bbox.min.x + bbox.max.x) * 0.5;
      const czRaw = (bbox.min.z + bbox.max.z) * 0.5;
      const tileGeom = found.geometry.clone();
      tileGeom.translate(-cxRaw, -bbox.max.y, -czRaw);
      const mat = Array.isArray(found.material) ? found.material[0] : found.material;
      const cols = 5;
      const rows = 3;
      const tileW = rw / cols;
      const tileD = rd / rows;
      const tileH = 0.22;
      const sx = tileW / rawW;
      const sy = tileH / rawH;
      const sz = tileD / rawD;
      const inst = new THREE.InstancedMesh(tileGeom, mat, cols * rows);
      inst.receiveShadow = true;
      inst.castShadow = false;
      const dummy = new THREE.Object3D();
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const k = (r * 3 + c) % 4;
          dummy.position.set(
            -rw / 2 + (c + 0.5) * tileW,
            0,
            -rd / 2 + (r + 0.5) * tileD,
          );
          dummy.rotation.set(0, k * (Math.PI / 2), 0);
          dummy.scale.set(k % 2 === 1 ? tileD / rawW : sx, sy, k % 2 === 1 ? tileW / rawD : sz);
          dummy.updateMatrix();
          inst.setMatrixAt(idx++, dummy.matrix);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    });
  }

  // 2. Perimeter Walls (cutouts implied by glowing door frames)
  const wallTex = pbr.getWallSet(bp.theme);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex.map,
    bumpMap: wallTex.bumpMap,
    bumpScale: 0.1,
    roughness: 0.78,
    metalness: bp.theme === 'iron_tangle_train' ? 0.45 : 0.08,
  });
  const perimH = bp.theme === 'overworld_sky' ? 1.15 : 2.3;
  const perimThick = 0.45;
  const perimSpecs: [string, number, number, number, number][] = [
    ['N', 0, -rd / 2 - perimThick / 2, rw + perimThick * 2, perimThick],
    ['S', 0, rd / 2 + perimThick / 2, rw + perimThick * 2, perimThick],
    ['W', -rw / 2 - perimThick / 2, 0, perimThick, rd],
    ['E', rw / 2 + perimThick / 2, 0, perimThick, rd],
  ];
  const replacePerimMeshes: { side: string; mesh: THREE.Mesh; px: number; pz: number; pw: number; pd: number }[] = [];
  for (const [side, px, pz, pw, pd] of perimSpecs) {
    // Low foreground South wall so overhead camera never gets blocked
    const lowH = side === 'S' ? 0.55 : perimH;
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, lowH, pd), wallMat);
    m.position.set(px, lowH / 2, pz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    if (side !== 'S' && (bp.theme === 'cinderblock' || bp.theme === 'overworld_sky')) {
      replacePerimMeshes.push({ side, mesh: m, px, pz, pw, pd });
    }
  }

  // Helper: tile prop_wall GLB segments flush along a horizontal or vertical span
  const addTiledWallSpan = (
    template: THREE.Object3D,
    rawSize: THREE.Vector3,
    rawCenter: THREE.Vector3,
    rawMinY: number,
    cx: number,
    cz: number,
    length: number,
    thick: number,
    height: number,
    vertical: boolean,
  ): THREE.Group => {
    const span = new THREE.Group();
    const aspect = Math.max(0.45, rawSize.x / Math.max(0.01, rawSize.y));
    const count = Math.max(1, Math.round(length / (height * aspect)));
    const segLen = length / count;
    const sx = segLen / Math.max(0.01, rawSize.x);
    const sy = height / Math.max(0.01, rawSize.y);
    const sz = Math.max(0.32, thick) / Math.max(0.01, rawSize.z);
    for (let i = 0; i < count; i++) {
      const offset = -length / 2 + segLen * (i + 0.5);
      const clone = template.clone(true);
      clone.scale.set(sx, sy, sz);
      clone.position.set(-rawCenter.x * sx, -rawMinY * sy, -rawCenter.z * sz);
      const holder = new THREE.Group();
      holder.add(clone);
      if (vertical) {
        holder.rotation.y = Math.PI / 2;
        holder.position.set(cx, 0, cz + offset);
      } else {
        holder.position.set(cx + offset, 0, cz);
      }
      span.add(holder);
    }
    return span;
  };

  if (replacePerimMeshes.length > 0) {
    sharedAssetLoader.loadGLB('prop_wall').then((res) => {
      if (!res) return;
      res.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(res.scene);
      const rawSize = new THREE.Vector3();
      const rawCenter = new THREE.Vector3();
      box.getSize(rawSize);
      box.getCenter(rawCenter);
      const doorGap = 2.4;
      for (const spec of replacePerimMeshes) {
        group.remove(spec.mesh);
        if (spec.side === 'N') {
          if (bp.doors.N) {
            const halfLen = (rw - doorGap) / 2;
            if (halfLen > 0.4) {
              group.add(addTiledWallSpan(res.scene, rawSize, rawCenter, box.min.y, -(doorGap / 2 + halfLen / 2), spec.pz, halfLen, perimThick, perimH, false));
              group.add(addTiledWallSpan(res.scene, rawSize, rawCenter, box.min.y, doorGap / 2 + halfLen / 2, spec.pz, halfLen, perimThick, perimH, false));
            }
          } else {
            group.add(addTiledWallSpan(res.scene, rawSize, rawCenter, box.min.y, 0, spec.pz, rw + perimThick, perimThick, perimH, false));
          }
        } else {
          const hasDoor = spec.side === 'W' ? Boolean(bp.doors.W) : Boolean(bp.doors.E);
          if (hasDoor) {
            const halfLen = (rd - doorGap) / 2;
            if (halfLen > 0.4) {
              group.add(addTiledWallSpan(res.scene, rawSize, rawCenter, box.min.y, spec.px, -(doorGap / 2 + halfLen / 2), halfLen, perimThick, perimH, true));
              group.add(addTiledWallSpan(res.scene, rawSize, rawCenter, box.min.y, spec.px, doorGap / 2 + halfLen / 2, halfLen, perimThick, perimH, true));
            }
          } else {
            group.add(addTiledWallSpan(res.scene, rawSize, rawCenter, box.min.y, spec.px, 0, rd, perimThick, perimH, true));
          }
        }
      }
    });
  }

  // 3. Floor-specific Architectural Dressing
  let trackLightGroup: THREE.Group | null = null;
  if (bp.theme === 'overworld_sky') {
    // Starry cavern dome sky ring
    const starPts: number[] = [];
    for (let i = 0; i < 220; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 18 + Math.random() * 14;
      starPts.push(Math.cos(a) * r, 3 + Math.random() * 16, Math.sin(a) * r);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(starPts, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xbfe4ff, size: 0.28, sizeAttenuation: true }));
    group.add(pts);

    if (isCircus) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.2, 4.5, 48),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      group.add(ring);
    }
  } else if (bp.theme === 'iron_tangle_train') {
    // Subway track sleepers + benches + passing tunnel light streaks outside windows
    trackLightGroup = new THREE.Group();
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 });
    for (let x = -rw * 0.7; x < rw * 0.7; x += 1.6) {
      for (const side of [-1, 1]) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 1.5), sleeperMat);
        tie.position.set(x, -0.3, side * (rd / 2 + 1.6));
        trackLightGroup.add(tie);
      }
    }
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (let i = 0; i < 4; i++) {
      const streak = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), streakMat);
      streak.position.set(-rw / 2 + i * 9, 1.4, -rd / 2 - 2.4);
      trackLightGroup.add(streak);
    }
    group.add(trackLightGroup);

    // Scuffed blue subway bench seats along top/bottom interior walls
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 });
    for (let px = 140; px < ROOM_PX_W - 140; px += 190) {
      const seatN = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.52, 0.72), seatMat);
      seatN.position.set(toWorldX(px), 0.26, -rd / 2 + 0.5);
      seatN.castShadow = true;
      seatN.receiveShadow = true;
      group.add(seatN);
    }
  }

  // 4. Interior Walls, Pillars, Moonshine Vats & Stainless Subway Poles
  const vatBubbles: THREE.Mesh[] = [];
  const torchLights: THREE.PointLight[] = [];
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.88, roughness: 0.2 });
  const woodVatMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
  const hoochMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x65a30d,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    transparent: true,
    opacity: 0.72,
  });

  for (const w of bp.walls) {
    const cx = toWorldX(w.x + w.w / 2);
    const cz = toWorldZ(w.y + w.h / 2);
    const sw = toWorldSize(w.w);
    const sd = toWorldSize(w.h);

    if (w.kind === 'train_pole') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(sw * 0.42, sw * 0.42, 3.2, 16), steelMat);
      pole.position.set(cx, 1.6, cz);
      pole.castShadow = true;
      group.add(pole);
    } else if (w.kind === 'moonshine_vat') {
      const r = Math.min(sw, sd) * 0.52;
      const vat = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 1.25, 20), woodVatMat);
      vat.position.set(cx, 0.625, cz);
      vat.castShadow = true;
      vat.receiveShadow = true;
      group.add(vat);
      sharedAssetLoader.loadGLB('prop_keg').then((res) => {
        if (!res) return;
        const norm = normalizeModel(res.scene, 1.25);
        norm.position.set(cx, 0, cz);
        group.remove(vat);
        group.add(norm);
      });

      // Glowing green moonshine spill puddle on the floor just forward of the keg spigot
      const liquid = new THREE.Mesh(new THREE.CircleGeometry(r * 0.56, 20), hoochMat);
      liquid.rotation.x = -Math.PI / 2;
      liquid.position.set(cx, 0.035, cz + r * 0.88);
      group.add(liquid);
      vatBubbles.push(liquid);
    } else {
      const h = w.kind === 'pillar' ? 2.45 : 1.75;
      const block = new THREE.Mesh(new THREE.BoxGeometry(sw, h, sd), wallMat);
      block.position.set(cx, h / 2, cz);
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);
      if (w.kind === 'pillar' && bp.theme !== 'iron_tangle_train') {
        sharedAssetLoader.loadGLB('prop_pillar').then((res) => {
          if (!res) return;
          const norm = normalizeModel(res.scene, 2.75);
          norm.position.set(cx, 0, cz);
          group.remove(block);
          group.add(norm);
        });
      } else if (w.kind === 'wall' && bp.theme !== 'iron_tangle_train') {
        sharedAssetLoader.loadGLB('prop_wall').then((res) => {
          if (!res) return;
          res.scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(res.scene);
          const rawSize = new THREE.Vector3();
          const rawCenter = new THREE.Vector3();
          box.getSize(rawSize);
          box.getCenter(rawCenter);
          const vertical = sd > sw;
          const length = vertical ? sd : sw;
          const thick = vertical ? sw : sd;
          const span = addTiledWallSpan(res.scene, rawSize, rawCenter, box.min.y, cx, cz, length, thick, h, vertical);
          group.remove(block);
          group.add(span);
        });
      }

      if (w.kind === 'pillar' && bp.theme === 'overworld_sky') {
        const rune = new THREE.Mesh(
          new THREE.RingGeometry(0.55, 0.68, 24),
          new THREE.MeshBasicMaterial({ color: 0xa78bfa, side: THREE.DoubleSide, transparent: true, opacity: 0.72 }),
        );
        rune.rotation.x = -Math.PI / 2;
        rune.position.set(cx, 0.04, cz);
        group.add(rune);
      }
    }
  }

  // 5. Breach Doorway Arches
  const doorGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.48, side: THREE.DoubleSide });
  const doorDefs: [string, number, number, number, number][] = [];
  if (bp.doors.N) doorDefs.push(['N', toWorldX(ROOM_PX_W / 2), -rd / 2 + 0.15, 2.8, 0.6]);
  if (bp.doors.S) doorDefs.push(['S', toWorldX(ROOM_PX_W / 2), rd / 2 - 0.15, 2.8, 0.6]);
  if (bp.doors.W) doorDefs.push(['W', -rw / 2 + 0.15, toWorldZ(ROOM_PX_H / 2), 0.6, 2.8]);
  if (bp.doors.E) doorDefs.push(['E', rw / 2 - 0.15, toWorldZ(ROOM_PX_H / 2), 0.6, 2.8]);
  for (const [dir, dx, dz, dw, dd] of doorDefs) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.12, dd), doorGlowMat);
    pad.position.set(dx, 0.06, dz);
    group.add(pad);
    if (dir !== 'S') {
      sharedAssetLoader.loadGLB('prop_arch').then((res) => {
        if (!res) return;
        const norm = normalizeModel(res.scene, 2.65);
        norm.position.set(dx, 0, dz);
        if (dir === 'E' || dir === 'W') norm.rotation.y = Math.PI / 2;
        group.add(norm);
      });
    }
    if (dir === 'N' || dir === 'E' || dir === 'W') {
      const tx = dir === 'N' ? dx - 2.1 : dx;
      const tz = dir === 'N' ? dz + 0.55 : dz - 2.0;
      const tLight = new THREE.PointLight(0xffae42, 14, 13, 1.65);
      tLight.position.set(tx, 2.05, tz);
      group.add(tLight);
      torchLights.push(tLight);
      // prop_arch.glb already carries two lit wall torches on every N/E/W doorway
    }
  }

  // Always place 2 warm standing brazier torches along the north wall of Floor 1 rooms
  if (bp.theme === 'cinderblock') {
    for (const offset of [-6.8, 6.8]) {
      const tx = offset;
      const tz = -rd / 2 + 0.85;
      const tLight = new THREE.PointLight(0xffae42, 15, 14, 1.6);
      tLight.position.set(tx, 1.85, tz);
      group.add(tLight);
      torchLights.push(tLight);
      sharedAssetLoader.loadGLB('prop_torch').then((res) => {
        if (!res) return;
        const norm = normalizeModel(res.scene, 1.55);
        norm.position.set(tx, 0, tz);
        group.add(norm);
      });
    }
  }

  // 6. Safe Room Pad (subtle border so beveled stone flagstones stay crisp!)
  if (bp.safeRoom) {
    const sr = bp.safeRoom;
    const sw = toWorldSize(sr.w);
    const sd = toWorldSize(sr.h);
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(sw, sd),
      new THREE.MeshBasicMaterial({ color: 0xd9a441, transparent: true, opacity: 0.08, side: THREE.DoubleSide }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(toWorldX(sr.x + sr.w / 2), 0.025, toWorldZ(sr.y + sr.h / 2));
    group.add(pad);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(sw, 0.05, sd)),
      new THREE.LineBasicMaterial({ color: 0x34d399 }),
    );
    edges.position.set(toWorldX(sr.x + sr.w / 2), 0.035, toWorldZ(sr.y + sr.h / 2));
    group.add(edges);
    const tLight = new THREE.PointLight(0xffd28a, 14, 12, 1.6);
    tLight.position.set(toWorldX(sr.x + sr.w * 0.5), 2.4, toWorldZ(sr.y + sr.h * 0.5));
    group.add(tLight);
    sharedAssetLoader.loadGLB('prop_table').then((res) => {
      if (!res) return;
      const norm = normalizeModel(res.scene, 0.92);
      norm.position.set(toWorldX(sr.x + 58), 0, toWorldZ(sr.y + 44));
      group.add(norm);
    });
  }

  // 7. Stairwell Pad
  let stairRing: THREE.Mesh | null = null;
  if (bp.stairwell) {
    const st = bp.stairwell;
    const r = toWorldSize(st.radius);
    stairRing = new THREE.Mesh(
      new THREE.RingGeometry(r * 0.68, r, 32),
      new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide }),
    );
    stairRing.rotation.x = -Math.PI / 2;
    stairRing.position.set(toWorldX(st.x), 0.04, toWorldZ(st.y));
    group.add(stairRing);

    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(r * 0.65, 32),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }),
    );
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(toWorldX(st.x), 0.02, toWorldZ(st.y));
    group.add(inner);
    sharedAssetLoader.loadGLB('prop_stairs').then((res) => {
      if (!res) return;
      const norm = normalizeModel(res.scene, 1.35);
      norm.position.set(toWorldX(st.x), -0.02, toWorldZ(st.y));
      group.add(norm);
    });
  }

  // 8. Floor 4 Employee Portal
  let portalRing: THREE.Mesh | null = null;
  if (bp.employeePortal) {
    const ep = bp.employeePortal;
    const r = toWorldSize(ep.radius);
    portalRing = new THREE.Mesh(
      new THREE.TorusGeometry(r * 0.8, 0.12, 12, 32),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.2 }),
    );
    portalRing.position.set(toWorldX(ep.x), 1.15, toWorldZ(ep.y));
    group.add(portalRing);
  }

  // 9. Atmospheric non-colliding corner props (KayKit Dungeon Remastered)
  if (bp.theme !== 'iron_tangle_train') {
    const cornerProps: [string, number, number, number, number][] = [
      ['prop_crates', -rw / 2 + 1.4, -rd / 2 + 1.35, 1.55, 0.3],
      ['prop_rubble', rw / 2 - 1.55, -rd / 2 + 1.3, 0.95, 0.9],
      ['prop_chest', rw / 2 - 1.65, rd / 2 - 1.4, 0.85, -0.5],
      ['prop_rubble', -rw / 2 + 1.6, rd / 2 - 1.35, 0.85, 2.1],
    ];
    for (const [key, px, pz, h, rot] of cornerProps) {
      if (bp.safeRoom && px < -rw / 4 && pz < -rd / 6) continue;
      sharedAssetLoader.loadGLB(key).then((res) => {
        if (!res) return;
        const norm = normalizeModel(res.scene, h);
        norm.position.set(px, 0, pz);
        norm.rotation.y = rot;
        group.add(norm);
      });
    }
  }

  return { group, stairRing, portalRing, trackLightGroup, vatBubbles, torchLights };
}
