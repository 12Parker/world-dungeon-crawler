/**
 * AssetLoader — Option A lazy GLB loader with SkeletonUtils cloning (safe for SkinnedMesh rigs),
 * bounding-box grounding/normalization, material tinting, and baked AnimationMixer playback.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface LoadedGLB {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export type AnimState = 'idle' | 'move' | 'attack' | 'hit';

/** Drives baked skeletal AnimationClips with smooth cross-fades. */
export class AnimRigController {
  public readonly mixer: THREE.AnimationMixer;
  private actions: Partial<Record<AnimState, THREE.AnimationAction>> = {};
  private current: THREE.AnimationAction | null = null;
  private currentState: AnimState = 'idle';

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(root);
    const pick = (re: RegExp) => clips.find((c) => re.test(c.name));

    const idleClip = pick(/(^|[|_])(idle|stand|breathe)($|[|_])/i) ?? pick(/idle/i) ?? clips[0];
    const moveClip = pick(/(^|[|_])(walk|run|jog|gallop|walking_a|running_a)($|[|_])/i) ?? pick(/walk|run/i);
    const atkClip = pick(/punch|chop|attack|shoot|bite|headbutt|spellcast/i);
    const hitClip = pick(/hit_a|hitreact|hit/i);

    if (idleClip) {
      this.actions.idle = this.mixer.clipAction(idleClip);
      this.actions.idle.play();
      this.current = this.actions.idle;
      this.currentState = 'idle';
    }
    if (moveClip) this.actions.move = this.mixer.clipAction(moveClip);
    if (atkClip) {
      this.actions.attack = this.mixer.clipAction(atkClip);
      this.actions.attack.setLoop(THREE.LoopOnce, 1);
      this.actions.attack.clampWhenFinished = true;
    }
    if (hitClip) {
      this.actions.hit = this.mixer.clipAction(hitClip);
      this.actions.hit.setLoop(THREE.LoopOnce, 1);
      this.actions.hit.clampWhenFinished = true;
    }
  }

  public setState(state: AnimState): void {
    const next = this.actions[state] ?? this.actions.idle;
    if (!next) return;
    if (state === this.currentState && next === this.current) {
      if ((state === 'attack' || state === 'hit') && !next.isRunning()) {
        next.reset().play();
      }
      return;
    }
    if (this.current) {
      next.reset();
      next.enabled = true;
      next.setEffectiveTimeScale(1);
      next.setEffectiveWeight(1);
      this.current.crossFadeTo(next, 0.16, true);
      next.play();
    } else {
      next.reset().play();
    }
    this.current = next;
    this.currentState = state;
  }

  public update(dt: number): void {
    this.mixer.update(Math.min(0.05, dt));
  }
}

/** Scales and centers any model uniformly so feet rest flush on Y = 0. */
export function normalizeModel(root: THREE.Object3D, targetHeight: number): THREE.Group {
  const pivot = new THREE.Group();
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = targetHeight / Math.max(0.01, size.y);
  root.scale.multiplyScalar(scale);
  root.position.set(
    root.position.x - center.x * scale,
    root.position.y - box.min.y * scale,
    root.position.z - center.z * scale,
  );
  pivot.add(root);
  return pivot;
}

/** Safely clones MeshStandardMaterial instances before tinting so cached GLBs stay clean. */
export function tintModel(root: THREE.Object3D, colorHex: string | number, strength = 0.45): void {
  const tint = new THREE.Color(colorHex);
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const apply = (mat: THREE.Material): THREE.Material => {
      const m = mat.clone();
      if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
        m.color.lerp(tint, strength);
      }
      return m;
    };
    obj.material = Array.isArray(obj.material) ? obj.material.map(apply) : apply(obj.material);
  });
}

export class AssetLoader {
  private loader = new GLTFLoader();
  private cache = new Map<string, LoadedGLB>();
  private checked = new Set<string>();
  private loadedKeys = new Set<string>();
  private failedKeys = new Set<string>();
  private pending = new Map<string, Promise<LoadedGLB | null>>();

  /** Returns loaded, failed, and pending GLB asset keys for QA/playtesting. */
  public getStats(): { loaded: string[]; failed: string[]; pending: number } {
    return {
      loaded: Array.from(this.loadedKeys).sort(),
      failed: Array.from(this.failedKeys).sort(),
      pending: this.pending.size,
    };
  }

  /** Resolves once all in-flight GLB requests settle or timeoutMs elapses. */
  public async waitForIdle(timeoutMs = 15000): Promise<void> {
    const deadline = performance.now() + timeoutMs;
    while (this.pending.size > 0 && performance.now() < deadline) {
      await Promise.race([
        Promise.allSettled(Array.from(this.pending.values())),
        new Promise<void>((r) => setTimeout(r, Math.max(50, Math.min(500, deadline - performance.now())))),
      ]);
      // Yield one macrotask so follow-up chained loads can register
      await new Promise<void>((r) => setTimeout(r, 20));
    }
  }

  /** Loads `/models/<key>.glb` once, returning a SkeletonUtils-safe clone + clips. */
  public loadGLB(key: string): Promise<LoadedGLB | null> {
    const hit = this.cache.get(key);
    if (hit) {
      return Promise.resolve({
        scene: SkeletonUtils.clone(hit.scene) as THREE.Group,
        animations: hit.animations,
      });
    }
    if (this.checked.has(key)) {
      return Promise.resolve(null);
    }
    const existing = this.pending.get(key);
    if (existing) {
      return existing.then((res) =>
        res ? { scene: SkeletonUtils.clone(res.scene) as THREE.Group, animations: res.animations } : null,
      );
    }

    const url = `/models/${key}.glb`;
    const p = new Promise<LoadedGLB | null>((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          gltf.scene.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          const entry: LoadedGLB = { scene: gltf.scene, animations: gltf.animations ?? [] };
          this.cache.set(key, entry);
          this.loadedKeys.add(key);
          this.checked.add(key);
          resolve({
            scene: SkeletonUtils.clone(entry.scene) as THREE.Group,
            animations: entry.animations,
          });
        },
        undefined,
        () => {
          this.failedKeys.add(key);
          this.checked.add(key);
          resolve(null);
        },
      );
    }).finally(() => {
      this.pending.delete(key);
    });

    this.pending.set(key, p);
    return p;
  }

  /** Backward-compatible convenience wrapper returning only the cloned Group. */
  public loadOptionalGLB(key: string): Promise<THREE.Group | null> {
    return this.loadGLB(key).then((res) => (res ? res.scene : null));
  }
}

export const sharedAssetLoader = new AssetLoader();
