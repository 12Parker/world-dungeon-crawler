/**
 * CameraDirector — BG3-inspired dynamic camera controller supporting:
 * 1. `overhead`: free-orbit elevated isometric follow around Carl (middle/right drag, Q/Z/bracket keys, scroll zoom)
 * 2. `dialogue`: cinematic over-the-shoulder close-up facing the active NPC with narrow filmic FOV
 * 3. `turntable`: studio-lit framing for equipment inspection
 */
import * as THREE from 'three';

export type CameraMode = 'overhead' | 'dialogue' | 'turntable';

export class CameraDirector {
  public mode: CameraMode = 'overhead';

  // Free-orbit state (user-requested BG3 style!)
  public yaw = 0; // radians around Y axis
  public pitch = 0.86; // ~49° elevated isometric pitch
  public distance = 17.5;

  private targetYaw = 0;
  private targetPitch = 0.86;
  private targetDistance = 17.5;

  private currentPos = new THREE.Vector3(0, 12, 12);
  private currentLook = new THREE.Vector3(0, 0.8, 0);
  private desiredPos = new THREE.Vector3();
  private desiredLook = new THREE.Vector3();

  private dialogueAnchor = new THREE.Vector3();
  private dialogueSpeaker = new THREE.Vector3();
  private pendingSnap = false;

  public orbitBy(deltaYaw: number, deltaPitch = 0): void {
    this.targetYaw += deltaYaw;
    this.targetPitch = Math.max(0.32, Math.min(1.24, this.targetPitch + deltaPitch));
  }

  public zoomBy(delta: number): void {
    this.targetDistance = Math.max(4.5, Math.min(34, this.targetDistance + delta));
  }

  public setOrbit(yaw?: number, pitch?: number, distance?: number, snap = false): void {
    if (yaw !== undefined) this.targetYaw = yaw;
    if (pitch !== undefined) this.targetPitch = Math.max(0.28, Math.min(1.28, pitch));
    if (distance !== undefined) this.targetDistance = Math.max(4.5, Math.min(34, distance));
    if (snap) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
      this.distance = this.targetDistance;
      this.pendingSnap = true;
    }
  }

  public resetOrbit(): void {
    this.targetYaw = 0;
    this.targetPitch = 0.86;
    this.targetDistance = 17.5;
  }

  public setDialogueFocus(playerPos: THREE.Vector3, speakerPos: THREE.Vector3): void {
    this.mode = 'dialogue';
    this.dialogueAnchor.copy(playerPos);
    this.dialogueSpeaker.copy(speakerPos);
  }

  public setOverheadMode(): void {
    this.mode = 'overhead';
  }

  /** Transform screen-space WASD input into camera-relative world XZ movement vector. */
  public getYaw(): number {
    return this.yaw;
  }

  public update(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    cursorWorld: THREE.Vector3,
    shake: number,
    dt: number,
  ): void {
    const safeDt = Math.max(0, Math.min(0.05, dt));
    const smooth = 1 - Math.exp(-8 * safeDt);
    const camSmooth = 1 - Math.exp(-6.5 * safeDt);

    this.yaw += (this.targetYaw - this.yaw) * smooth;
    this.pitch += (this.targetPitch - this.pitch) * smooth;
    this.distance += (this.targetDistance - this.distance) * smooth;

    let targetFov = 46;

    if (this.mode === 'dialogue') {
      targetFov = 32;
      const toSpeaker = new THREE.Vector3().subVectors(this.dialogueSpeaker, this.dialogueAnchor);
      if (toSpeaker.lengthSq() < 0.01) toSpeaker.set(0, 0, -1);
      toSpeaker.normalize();
      const right = new THREE.Vector3(-toSpeaker.z, 0, toSpeaker.x);

      // Over Carl's right shoulder looking cleanly at the speaker's face
      this.desiredPos
        .copy(this.dialogueAnchor)
        .addScaledVector(toSpeaker, -2.5)
        .addScaledVector(right, 1.45)
        .add(new THREE.Vector3(0, 1.85, 0));

      this.desiredLook
        .copy(this.dialogueSpeaker)
        .add(new THREE.Vector3(0, 1.25, 0));
    } else {
      // Subtle cursor lead in overhead mode for tactical awareness
      const leadX = Math.max(-2.2, Math.min(2.2, (cursorWorld.x - playerPos.x) * 0.16));
      const leadZ = Math.max(-1.6, Math.min(1.6, (cursorWorld.z - playerPos.z) * 0.16));

      this.desiredLook.set(playerPos.x + leadX, 0.7, playerPos.z + leadZ);
      const horiz = Math.cos(this.pitch) * this.distance;
      const vert = Math.sin(this.pitch) * this.distance;
      this.desiredPos.set(
        this.desiredLook.x + Math.sin(this.yaw) * horiz,
        this.desiredLook.y + vert,
        this.desiredLook.z + Math.cos(this.yaw) * horiz,
      );
    }

    if (
      this.pendingSnap ||
      !Number.isFinite(this.currentPos.x) ||
      !Number.isFinite(this.currentPos.y) ||
      !Number.isFinite(this.currentPos.z) ||
      !Number.isFinite(this.currentLook.x) ||
      !Number.isFinite(this.currentLook.y) ||
      !Number.isFinite(this.currentLook.z)
    ) {
      this.currentPos.copy(this.desiredPos);
      this.currentLook.copy(this.desiredLook);
      this.pendingSnap = false;
    } else {
      this.currentPos.lerp(this.desiredPos, camSmooth);
      this.currentLook.lerp(this.desiredLook, camSmooth);
    }

    let sx = 0;
    let sy = 0;
    if (shake > 0.2) {
      sx = (Math.random() - 0.5) * shake * 0.035;
      sy = (Math.random() - 0.5) * shake * 0.035;
    }

    camera.position.set(this.currentPos.x + sx, this.currentPos.y + sy, this.currentPos.z);
    camera.lookAt(this.currentLook);

    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * camSmooth;
      camera.updateProjectionMatrix();
    }
  }
}
