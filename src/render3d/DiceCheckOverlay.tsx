/**
 * DiceCheckOverlay — dramatic BG3-style 3D tumbling metallic Syndicate d20 overlay.
 * Renders a real Three.js icosahedron die with studio rim lighting, modifier chip tally,
 * and Critical Success (NAT 20) / Critical Fail (NAT 1) flair.
 */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/SoundEngine';
import type { SkillCheckRequest, SkillCheckResult } from '../systems/SkillCheckSystem';

interface Props {
  request: SkillCheckRequest;
  onClose: () => void;
}

export function DiceCheckOverlay({ request, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'rolling' | 'done'>('ready');
  const [result, setResult] = useState<SkillCheckResult | null>(null);
  const spinRef = useRef({ vx: 0.4, vy: 0.6 });

  const totalBonus = request.modifiers.reduce((s, m) => s + m.value, 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(220, 220, false);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 20);
    cam.position.set(0, 0, 4.2);

    scene.add(new THREE.HemisphereLight(0xfef3c7, 0x0f172a, 1.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 4, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x22d3ee, 1.6);
    rim.position.set(-4, -2, 2);
    scene.add(rim);

    const dieMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.85,
      roughness: 0.22,
      flatShading: true,
    });
    const die = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 0), dieMat);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(die.geometry),
      new THREE.LineBasicMaterial({ color: 0xf59e0b }),
    );
    die.add(edges);
    scene.add(die);

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      die.rotation.x += spinRef.current.vx * 0.04;
      die.rotation.y += spinRef.current.vy * 0.04;
      spinRef.current.vx *= 0.985;
      spinRef.current.vy *= 0.985;
      if (Math.abs(spinRef.current.vx) < 0.15) spinRef.current.vx = 0.15;
      if (Math.abs(spinRef.current.vy) < 0.22) spinRef.current.vy = 0.22;
      renderer.render(scene, cam);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      renderer.dispose();
    };
  }, []);

  const handleRoll = () => {
    if (phase !== 'ready') return;
    setPhase('rolling');
    spinRef.current = { vx: 11.5, vy: 14.0 };
    soundEngine.playStasisSnap();

    setTimeout(() => {
      const naturalRoll = Math.floor(Math.random() * 20) + 1;
      const total = naturalRoll + totalBonus;
      const criticalSuccess = naturalRoll === 20;
      const criticalFail = naturalRoll === 1;
      const success = criticalSuccess || (!criticalFail && total >= request.dc);
      const res: SkillCheckResult = { naturalRoll, total, dc: request.dc, success, criticalSuccess, criticalFail };
      setResult(res);
      setPhase('done');
      if (success) soundEngine.playAchievement();
      else soundEngine.playAlarm();
      request.onResolve(res);
    }, 950);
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

        <div style={{ position: 'relative', width: 220, height: 220, margin: '0 auto' }}>
          <canvas ref={canvasRef} width={220} height={220} style={{ width: 220, height: 220, cursor: phase === 'ready' ? 'pointer' : 'default' }} onClick={handleRoll} />
          {result && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column',
                pointerEvents: 'none',
                textShadow: '0 2px 12px rgba(0,0,0,0.95)',
              }}
            >
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '2.6rem', fontWeight: 800, color: result.success ? '#fde047' : '#f87171' }}>
                {result.naturalRoll}
              </span>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: '#f8fafc' }}>
                {result.naturalRoll} + ({totalBonus}) = <strong>{result.total}</strong>
              </span>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', margin: '8px 0 14px' }}>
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
