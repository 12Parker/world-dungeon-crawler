import type { FloorNumber } from '../types/game';

interface Props {
  onStartFloor: (floor: FloorNumber) => void;
}

export function TitlePrologue({ onStartFloor }: Props) {
  return (
    <main className="prologue-shell">
      <section className="prologue-hero">
        <img
          src="/assets/collapse_splash.jpg"
          alt="Seattle collapsing into the World Dungeon as barefoot Carl, Princess Donut, and baby Mongo prepare for Floor 1"
          className="prologue-art"
        />
        <div className="prologue-copy">
          <div>
            <span className="eyebrow-mono">BORANT CORPORATION // SEASON BROADCAST</span>
            <h1 className="prologue-title">World Dungeon: Earth (Floors 1–4)</h1>
            <p className="prologue-lead">
              2:19 AM, Seattle. You stepped outside in a leather jacket and heart-patterned boxer shorts to grab your
              ex-girlfriend’s prize Persian cat out of a tree. Ten seconds later, every building on Earth flattened into
              an 18-level televised death-game.
            </p>
            <p className="prologue-lead" style={{ marginTop: 10 }}>
              <strong>Adaptive System AI Active:</strong> A live behavioral observer tracks how you fight—barefoot
              stomps, sub-second temporal stasis bomb freezes, Donut &amp; Mongo combos, compulsive junk hoarding, or
              hallway sanitation violations—and mutates loot boxes, achievements, passive buffs, and Floor 3 classes
              around your habits.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              id="btn-enter-dungeon-f1"
              className="btn-primary"
              onClick={() => onStartFloor(1)}
            >
              Descend Stairwell — Start Campaign (Floor 1)
            </button>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                DEV / LEAD JUMP:
              </span>
              {([1, 2, 3, 4] as FloorNumber[]).map((f) => (
                <button
                  key={f}
                  id={`btn-jump-floor-${f}`}
                  className="btn-ghost"
                  onClick={() => onStartFloor(f)}
                >
                  Floor {f}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
