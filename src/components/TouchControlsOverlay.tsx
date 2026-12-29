import type { GameSimulation } from '../engine/GameSimulation';

interface Props {
  sim: GameSimulation;
  reflexActive: boolean;
}

export function TouchControlsOverlay({ sim, reflexActive }: Props) {
  const holdKey = (code: string, down: boolean) => {
    sim.setKey(code, down);
  };

  return (
    <div
      className="touch-controls-bar"
      aria-label="Touch Controls"
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        padding: '8px 10px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--line-subtle)',
        borderRadius: 10,
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      {/* D-Pad */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 42px)', gridTemplateRows: 'repeat(2, 38px)', gap: 4 }}>
        <div />
        <button
          className="btn-ghost"
          onPointerDown={() => holdKey('KeyW', true)}
          onPointerUp={() => holdKey('KeyW', false)}
          onPointerLeave={() => holdKey('KeyW', false)}
        >
          ▲
        </button>
        <div />
        <button
          className="btn-ghost"
          onPointerDown={() => holdKey('KeyA', true)}
          onPointerUp={() => holdKey('KeyA', false)}
          onPointerLeave={() => holdKey('KeyA', false)}
        >
          ◀
        </button>
        <button
          className="btn-ghost"
          onPointerDown={() => holdKey('KeyS', true)}
          onPointerUp={() => holdKey('KeyS', false)}
          onPointerLeave={() => holdKey('KeyS', false)}
        >
          ▼
        </button>
        <button
          className="btn-ghost"
          onPointerDown={() => holdKey('KeyD', true)}
          onPointerUp={() => holdKey('KeyD', false)}
          onPointerLeave={() => holdKey('KeyD', false)}
        >
          ▶
        </button>
      </div>

      {/* Action Cluster */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>
        <button className="btn-primary" style={{ padding: '8px 12px', fontSize: '0.74rem' }} onClick={() => sim.triggerGauntletAttack()}>
          Jab
        </button>
        <button className="btn-primary" style={{ padding: '8px 12px', fontSize: '0.74rem' }} onClick={() => sim.triggerBarefootStomp()}>
          Stomp
        </button>
        <button className="btn-ghost" style={{ padding: '8px 10px', fontSize: '0.74rem' }} onClick={() => sim.triggerDonutMissiles()}>
          Missiles
        </button>
        <button
          className="btn-ghost"
          style={{
            padding: '8px 10px',
            fontSize: '0.74rem',
            borderColor: reflexActive ? 'var(--accent-cyan)' : undefined,
            color: reflexActive ? 'var(--accent-cyan)' : undefined,
          }}
          onPointerDown={() => sim.toggleReflex(true)}
          onPointerUp={() => sim.toggleReflex(false)}
          onPointerLeave={() => sim.toggleReflex(false)}
        >
          Reflex
        </button>
        <button className="btn-ghost" style={{ padding: '8px 10px', fontSize: '0.74rem' }} onClick={() => sim.lightDynamite()}>
          Bomb
        </button>
        <button className="btn-ghost" style={{ padding: '8px 10px', fontSize: '0.74rem' }} onClick={() => sim.captureNearestBombToStasis()}>
          Snap [F]
        </button>
        <button className="btn-ghost" style={{ padding: '8px 10px', fontSize: '0.74rem' }} onClick={() => sim.throwStasisBomb()}>
          Throw [T]
        </button>
      </div>
    </div>
  );
}
