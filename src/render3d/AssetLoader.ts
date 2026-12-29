/**
 * AssetLoader — Option A lazy GLB loader with silent fallback caching.
 * Drop Draco/regular `.glb` files into `public/models/<name>.glb` (e.g. `carl.glb`, `donut.glb`,
 * `mordecai.glb`, `gobdozer_boss.glb`) and rigs upgrade automatically with zero code changes!
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class AssetLoader {
  private loader = new GLTFLoader();
  private cache = new Map<string, THREE.Group>();
  private checked = new Set<string>();
  private pending = new Map<string, Promise<THREE.Group | null>>();

  /**
   * Attempts to load `/models/<key>.glb` once. Returns null silently if no external
   * model file is present so procedural PBR rigs render cleanly with zero console spam.
   */
  public loadOptionalGLB(key: string): Promise<THREE.Group | null> {
    if (this.cache.has(key)) {
      return Promise.resolve(this.cache.get(key)!.clone(true));
    }
    if (this.checked.has(key)) {
      return Promise.resolve(null);
    }
    const existing = this.pending.get(key);
    if (existing) return existing;

    const url = `/models/${key}.glb`;
    const p = fetch(url, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html')) {
          this.checked.add(key);
          return null;
        }
        return new Promise<THREE.Group | null>((resolve) => {
          this.loader.load(
            url,
            (gltf) => {
              gltf.scene.traverse((obj) => {
                if (obj instanceof THREE.Mesh) {
                  obj.castShadow = true;
                  obj.receiveShadow = true;
                }
              });
              this.cache.set(key, gltf.scene);
              this.checked.add(key);
              resolve(gltf.scene.clone(true));
            },
            undefined,
            () => {
              this.checked.add(key);
              resolve(null);
            },
          );
        });
      })
      .catch(() => {
        this.checked.add(key);
        return null;
      })
      .finally(() => {
        this.pending.delete(key);
      });

    this.pending.set(key, p);
    return p;
  }
}

export const sharedAssetLoader = new AssetLoader();
