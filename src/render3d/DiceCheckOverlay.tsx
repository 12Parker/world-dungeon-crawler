/**
 * DiceCheckOverlay — dramatic BG3-style 3D tumbling metallic Syndicate d20 overlay.
 *
 * Every one of the 20 equilateral faces receives its own crisp obsidian-and-gold engraved
 * CanvasTexture numeral (1–20, opposing faces sum to 21, underlines on 6 & 9, crown accent on 20).
 * Rolling performs a fast tumble then smoothly slerps to the exact quaternion that places the
 * rolled face upright straight toward the camera — zero floating overlay numerals.
 */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import type { SkillCheckRequest, SkillCheckResult } from '../systems/SkillCheckSystem';

interface Props {
  request: SkillCheckRequest;
  onClose: () => void;
}

const UV_APEX_V = 0.922; // exact equilateral triangle height for base 0.06..0.94 (0.88 * sqrt(3)/2 + 0.16)
const UV_BASE_V = 0.16;
const UV_LEFT_U = 0.06;
const UV_RIGHT_U = 0.94;

/** Paint a single brushed-obsidian triangle face with engraved metallic gold numeral. */
function makeFaceTexture(num: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;

  // Exact canvas pixel corners corresponding to the triangle UVs (flip Y for Canvas 2D)
  const apexX = size * 0.5;
  const apexY = size * (1 - UV_APEX_V);
  const leftX = size * UV_LEFT_U;
  const leftY = size * (1 - UV_BASE_V);
  const rightX = size * UV_RIGHT_U;
  const rightY = size * (1 - UV_BASE_V);
  const centroidX = (apexX + leftX + rightX) / 3;
  const centroidY = (apexY + leftY + rightY) / 3;

  // Brushed obsidian background with subtle metallic sheen
  const bg = g.createRadialGradient(centroidX, centroidY - 12, 8, centroidX, centroidY, 130);
  bg.addColorStop(0, '#283142');
  bg.addColorStop(0.58, '#171e2a');
  bg.addColorStop(1, '#0d121a');
  g.fillStyle = bg;
  g.fillRect(0, 0, size, size);

  // Subtle brushed metal micro-lines
  g.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  g.lineWidth = 1;
  for (let y = 0; y < size; y += 3) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(size, y);
    g.stroke();
  }

  // Helper to inset triangle vertices toward centroid for beveled gold border
  const insetTri = (factor: number) => [
    [apexX + (centroidX - apexX) * factor, apexY + (centroidY - apexY) * factor],
    [leftX + (centroidX - leftX) * factor, leftY + (centroidY - leftY) * factor],
    [rightX + (centroidX - rightX) * factor, rightY + (centroidY - rightY) * factor],
  ] as const;

  // Outer beveled gold rim
  const outer = insetTri(0.0);
  g.beginPath();
  g.moveTo(outer[0][0], outer[0][1]);
  g.lineTo(outer[1][0], outer[1][1]);
  g.lineTo(outer[2][0], outer[2][1]);
  g.closePath();
  g.strokeStyle = '#b4832c';
  g.lineWidth = 6;
  g.stroke();

  // Inner filigree border
  const inner = insetTri(0.09);
  g.beginPath();
  g.moveTo(inner[0][0], inner[0][1]);
  g.lineTo(inner[1][0], inner[1][1]);
  g.lineTo(inner[2][0], inner[2][1]);
  g.closePath();
  g.strokeStyle = num === 20 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(217, 164, 65, 0.55)';
  g.lineWidth = 2.2;
  g.stroke();

  // Tiny corner rivets
  g.fillStyle = '#fde68a';
  for (const [cx, cy] of inner) {
    g.beginPath();
    g.arc(cx, cy, 2.8, 0, Math.PI * 2);
    g.fill();
  }

  // Crown/star ornament on natural 20!
  if (num === 20) {
    g.fillStyle = 'rgba(253, 224, 71, 0.9)';
    g.beginPath();
    g.moveTo(centroidX, apexY + 34);
    g.lineTo(centroidX + 6, apexY + 46);
    g.lineTo(centroidX + 18, apexY + 46);
    g.lineTo(centroidX + 8, apexY + 53);
    g.lineTo(centroidX + 11, apexY + 64);
    g.lineTo(centroidX, apexY + 57);
    g.lineTo(centroidX - 11, apexY + 64);
    g.lineTo(centroidX - 8, apexY + 53);
    g.lineTo(centroidX - 18, apexY + 46);
    g.lineTo(centroidX - 6, apexY + 46);
    g.closePath();
    g.fill();
  }

  // Engraved metallic gold numeral centered squarely on the face centroid
  const label = String(num);
  const fontSize = label.length === 1 ? 82 : 68;
  g.font = `700 ${fontSize}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const textY = centroidY + (num === 20 ? 12 : 4);

  // Dark recessed cavity shadow
  g.fillStyle = 'rgba(0, 0, 0, 0.85)';
  g.fillText(label, centroidX + 2.5, textY + 3.5);

  // Gold metallic gradient fill
  const fg = g.createLinearGradient(centroidX, textY - fontSize * 0.5, centroidX, textY + fontSize * 0.5);
  if (num === 20) {
    fg.addColorStop(0, '#fef9c3');
    fg.addColorStop(0.5, '#facc15');
    fg.addColorStop(1, '#b45309');
  } else if (num === 1) {
    fg.addColorStop(0, '#fca5a5');
    fg.addColorStop(0.5, '#ef4444');
    fg.addColorStop(1, '#7f1d1d');
  } else {
    fg.addColorStop(0, '#fef3c7');
    fg.addColorStop(0.45, '#eab308');
    fg.addColorStop(1, '#92400e');
  }
  g.fillStyle = fg;
  g.fillText(label, centroidX, textY);

  // Crisp bright bevel edge
  g.strokeStyle = 'rgba(255, 250, 220, 0.35)';
  g.lineWidth = 1.2;
  g.strokeText(label, centroidX, textY);

  // Classic orientation bar under 6 and 9
  if (num === 6 || num === 9) {
    g.fillStyle = '#fde68a';
    g.fillRect(centroidX - 18, textY + 36, 36, 5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

interface RollAnimState {
  phase: 'ready' | 'rolling' | 'done';
  startTime: number;
  startQuat: THREE.Quaternion;
  tumbleAxis: THREE.Vector3;
  targetNum: number;
  success: boolean;
  criticalSuccess: boolean;
  criticalFail: boolean;
}

export function DiceCheckOverlay({ request, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'rolling' | 'done'>('ready');
  const [result, setResult] = useState<SkillCheckResult | null>(null);

  const animRef = useRef<RollAnimState>({
    phase: 'ready',
    startTime: 0,
    startQuat: new THREE.Quaternion(),
    tumbleAxis: new THREE.Vector3(1, 0.7, 0.3).normalize(),
    targetNum: 20,
    success: false,
    criticalSuccess: false,
    criticalFail: false,
  });

  const dieRef = useRef<THREE.Mesh | null>(null);
  const targetQuatsRef = useRef<Record<number, THREE.Quaternion>>({});
  const faceMatsRef = useRef<Record<number, THREE.MeshStandardMaterial>>({});
  const totalBonus = request.modifiers.reduce((s, m) => s + m.value, 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(250, 250, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 25);
    cam.position.set(0, 0, 4.7);

    // Balanced studio lighting so every bevel and gold engraving glints clearly
    scene.add(new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(2.5, 3.8, 5.5);
    scene.add(key);
    const warmRim = new THREE.DirectionalLight(0xfbbf24, 1.4);
    warmRim.position.set(4, -2, 2);
    scene.add(warmRim);
    const coolRim = new THREE.DirectionalLight(0x22d3ee, 1.6);
    coolRim.position.set(-4, 2, 2);
    scene.add(coolRim);

    // Non-indexed icosahedron: 20 independent equilateral triangles (60 vertices)
    const rawGeo = new THREE.IcosahedronGeometry(1.28, 0);
    const geo = rawGeo.toNonIndexed();
    rawGeo.dispose();

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const normals: THREE.Vector3[] = [];
    const faceCount = pos.count / 3;

    // Collect outward normals for antipodal face pairing (opposing faces sum to 21)
    const v0 = new THREE.Vector3();
    const v1 = new THREE.Vector3();
    const v2 = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const center = new THREE.Vector3();

    for (let f = 0; f < faceCount; f++) {
      v0.fromBufferAttribute(pos, f * 3);
      v1.fromBufferAttribute(pos, f * 3 + 1);
      v2.fromBufferAttribute(pos, f * 3 + 2);
      e1.subVectors(v1, v0);
      e2.subVectors(v2, v0);
      const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
      center.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);
      if (n.dot(center) < 0) {
        // Flip winding if ever inward
        pos.setXYZ(f * 3 + 1, v2.x, v2.y, v2.z);
        pos.setXYZ(f * 3 + 2, v1.x, v1.y, v1.z);
        n.negate();
      }
      normals.push(n);
    }

    // Assign standard d20 opposite-face pairs (1↔20, 2↔19, ..., 10↔11)
    const faceNumbers = new Array<number>(faceCount).fill(0);
    let nextLow = 1;
    for (let i = 0; i < faceCount; i++) {
      if (faceNumbers[i] !== 0) continue;
      let oppIdx = -1;
      let minDot = 1;
      for (let j = i + 1; j < faceCount; j++) {
        if (faceNumbers[j] !== 0) continue;
        const d = normals[i].dot(normals[j]);
        if (d < minDot) {
          minDot = d;
          oppIdx = j;
        }
      }
      faceNumbers[i] = nextLow;
      if (oppIdx >= 0) faceNumbers[oppIdx] = 21 - nextLow;
      nextLow++;
    }

    // Assign exact upright equilateral UVs, per-face materials, and landing quaternions
    const uvs = new Float32Array(pos.count * 2);
    const textures: THREE.CanvasTexture[] = [];
    const materials: THREE.MeshStandardMaterial[] = [];
    const targetQuats: Record<number, THREE.Quaternion> = {};
    const faceMats: Record<number, THREE.MeshStandardMaterial> = {};

    const mid = new THREE.Vector3();
    const up = new THREE.Vector3();
    const right = new THREE.Vector3();
    const basis = new THREE.Matrix4();

    geo.clearGroups();
    for (let f = 0; f < faceCount; f++) {
      const num = faceNumbers[f];
      v0.fromBufferAttribute(pos, f * 3);
      v1.fromBufferAttribute(pos, f * 3 + 1);
      v2.fromBufferAttribute(pos, f * 3 + 2);
      const n = normals[f];

      mid.addVectors(v1, v2).multiplyScalar(0.5);
      up.subVectors(v0, mid).normalize();
      right.crossVectors(up, n).normalize();
      // Re-orthogonalize up cleanly against right & n
      up.crossVectors(n, right).normalize();

      // Basis matrix maps local (X=right, Y=up, Z=normal). Inverting aligns face upright toward camera (+Z).
      basis.makeBasis(right, up, n);
      targetQuats[num] = new THREE.Quaternion().setFromRotationMatrix(basis).invert();

      // Vertex UVs: v0 = top apex, v1 = bottom-left, v2 = bottom-right (matches CanvasTexture corners)
      uvs[(f * 3) * 2] = 0.5;
      uvs[(f * 3) * 2 + 1] = UV_APEX_V;
      uvs[(f * 3 + 1) * 2] = UV_LEFT_U;
      uvs[(f * 3 + 1) * 2 + 1] = UV_BASE_V;
      uvs[(f * 3 + 2) * 2] = UV_RIGHT_U;
      uvs[(f * 3 + 2) * 2 + 1] = UV_BASE_V;

      const tex = makeFaceTexture(num);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        metalness: 0.52,
        roughness: 0.28,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });
      textures.push(tex);
      materials.push(mat);
      faceMats[num] = mat;
      geo.addGroup(f * 3, 3, f);
    }

    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.computeVertexNormals();

    const die = new THREE.Mesh(geo, materials);
    const edgeGeo = new THREE.EdgesGeometry(geo, 12);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xe6b85c });
    die.add(new THREE.LineSegments(edgeGeo, edgeMat));

    // Start gently showcasing face 20 tilted slightly so adjacent faces are visible too
    die.quaternion.copy(targetQuats[20]);
    scene.add(die);

    dieRef.current = die;
    targetQuatsRef.current = targetQuats;
    faceMatsRef.current = faceMats;

    const tmpQuat = new THREE.Quaternion();
    const hoverQuat = new THREE.Quaternion();
    const hoverEuler = new THREE.Euler();
    const tumbleQuat = new THREE.Quaternion();

    let raf = 0;
    const tick = (nowMs: number) => {
      raf = requestAnimationFrame(tick);
      const st = animRef.current;

      if (st.phase === 'ready') {
        const t = nowMs * 0.001;
        die.rotation.y = t * 0.55;
        die.rotation.x = Math.sin(t * 0.45) * 0.42;
      } else if (st.phase === 'rolling') {
        const elapsed = (nowMs - st.startTime) / 1000;
        const target = targetQuats[st.targetNum];
        if (elapsed < 0.62) {
          // Fast dynamic 3D tumble
          const spin = elapsed * 13.5;
          tumbleQuat.setFromAxisAngle(st.tumbleAxis, spin);
          die.quaternion.multiplyQuaternions(tumbleQuat, st.startQuat);
        } else {
          // Smooth cubic-eased slerp locking the rolled number face upright to camera
          const u = Math.min(1, (elapsed - 0.62) / 0.48);
          const eased = 1 - Math.pow(1 - u, 3);
          tumbleQuat.setFromAxisAngle(st.tumbleAxis, 0.62 * 13.5);
          tmpQuat.multiplyQuaternions(tumbleQuat, st.startQuat);
          die.quaternion.slerpQuaternions(tmpQuat, target, eased);
        }
      } else if (st.phase === 'done') {
        const t = nowMs * 0.001;
        hoverEuler.set(Math.sin(t * 1.6) * 0.045, Math.cos(t * 1.3) * 0.055, 0);
        hoverQuat.setFromEuler(hoverEuler);
        die.quaternion.multiplyQuaternions(hoverQuat, targetQuats[st.targetNum]);
      }

      renderer.render(scene, cam);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      edgeGeo.dispose();
      edgeMat.dispose();
      geo.dispose();
      materials.forEach((m) => m.dispose());
      textures.forEach((tx) => tx.dispose());
      renderer.dispose();
    };
  }, []);

  const handleRoll = () => {
    if (phase !== 'ready') return;
    const naturalRoll = Math.floor(Math.random() * 20) + 1;
    const total = naturalRoll + totalBonus;
    const criticalSuccess = naturalRoll === 20;
    const criticalFail = naturalRoll === 1;
    const success = criticalSuccess || (!criticalFail && total >= request.dc);

    setPhase('rolling');
    animRef.current = {
      phase: 'rolling',
      startTime: performance.now(),
      startQuat: dieRef.current ? dieRef.current.quaternion.clone() : new THREE.Quaternion(),
      tumbleAxis: new THREE.Vector3(Math.random() - 0.5, 0.8 + Math.random() * 0.4, Math.random() - 0.5).normalize(),
      targetNum: naturalRoll,
      success,
      criticalSuccess,
      criticalFail,
    };
    soundEngine.playStasisSnap();

    setTimeout(() => {
      animRef.current.phase = 'done';
      // Gently illuminate the landed face (emerald/gold on pass, crimson on fail)
      const mat = faceMatsRef.current[naturalRoll];
      if (mat) {
        mat.emissive.setHex(criticalSuccess ? 0xfacc15 : success ? 0x10b981 : 0xef4444);
        mat.emissiveIntensity = criticalSuccess ? 0.35 : 0.22;
      }
      const res: SkillCheckResult = { naturalRoll, total, dc: request.dc, success, criticalSuccess, criticalFail };
      setResult(res);
      setPhase('done');
      if (success) soundEngine.playAchievement();
      else soundEngine.playAlarm();
      request.onResolve(res);
    }, 1120);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" style={{ zIndex: 60 }}>
      <div
        className="modal-window"
        style={{
          maxWidth: 420,
          textAlign: 'center',
          background: 'radial-gradient(circle at top, rgba(30,41,59,0.96), rgba(9,13,22,0.98))',
          border: '1px solid rgba(245, 158, 11, 0.55)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.72)',
        }}
      >
        <div className="eyebrow-mono" style={{ color: 'var(--accent-cyan)' }}>{request.abilityLabel}</div>
        <h3 style={{ margin: '4px 0 8px', fontSize: '1.08rem' }}>{request.title}</h3>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--accent-amber)', marginBottom: 4 }}>
          DIFFICULTY CLASS: <strong style={{ fontSize: '1.25rem' }}>DC {request.dc}</strong>
        </div>

        <div style={{ width: 250, height: 250, margin: '0 auto' }}>
          <canvas
            ref={canvasRef}
            width={250}
            height={250}
            style={{ width: 250, height: 250, cursor: phase === 'ready' ? 'pointer' : 'default' }}
            onClick={handleRoll}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', margin: '6px 0 12px' }}>
          {request.modifiers.map((m) => (
            <span
              key={m.label}
              style={{
                padding: '3px 8px',
                borderRadius: 999,
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                background: 'rgba(15,23,42,0.85)',
                border: `1px solid ${m.color}`,
                color: m.color,
              }}
            >
              {m.label} {m.value >= 0 ? `+${m.value}` : m.value}
            </span>
          ))}
        </div>

        {phase === 'ready' && (
          <button id="btn-roll-d20" className="btn-primary" style={{ width: '100%' }} onClick={handleRoll}>
            Roll Syndicate d20
          </button>
        )}
        {phase === 'rolling' && (
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: 'var(--accent-cyan)' }}>
            Rolling... Galactic cameras zoomed in!
          </div>
        )}
        {phase === 'done' && result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', color: '#e2e8f0' }}>
              Rolled <strong>{result.naturalRoll}</strong> {totalBonus >= 0 ? `+ ${totalBonus}` : `- ${Math.abs(totalBonus)}`} ={' '}
              <strong style={{ color: result.success ? '#fde047' : '#f87171', fontSize: '1.05rem' }}>{result.total}</strong> vs DC {result.dc}
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.92rem',
                fontWeight: 700,
                color: result.success ? 'var(--accent-emerald)' : 'var(--accent-crimson)',
              }}
            >
              {result.criticalSuccess
                ? '★ NATURAL 20 — CRITICAL SUCCESS!'
                : result.criticalFail
                ? '✖ NATURAL 1 — CRITICAL FAILURE!'
                : result.success
                ? 'CHECK PASSED ✓'
                : 'CHECK FAILED'}
            </div>
            <button id="btn-close-d20" className="btn-primary" style={{ width: '100%' }} onClick={onClose}>
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
