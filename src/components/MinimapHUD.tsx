import type { RoomNodeSummary } from '../types/game';

interface Props {
  rooms: RoomNodeSummary[];
  currentRoomTitle: string;
  compact?: boolean;
}

export function MinimapHUD({ rooms, currentRoomTitle, compact = false }: Props) {
  const visibleRooms = rooms.filter((r) => r.visited || r.scouted);

  const badgeFor = (r: RoomNodeSummary) => {
    if (!r.visited) return '?';
    if (r.kind === 'safe_hub') return 'S';
    if (r.kind === 'miniboss') return '!';
    if (r.kind === 'portal') return 'P';
    if (r.kind === 'boss_stairs') return '★';
    if (r.kind === 'rescue') return 'R';
    if (r.kind === 'guild') return 'G';
    if (r.kind === 'generator') return '⚡';
    if (r.kind === 'circus') return 'C';
    return r.cleared ? '✓' : '•';
  };

  const posFor = (r: RoomNodeSummary) => ({
    cx: 38 + r.gx * 54,
    cy: 64 + (r.gy - 1) * 44,
  });

  if (compact) {
    // BG3-style Circular Compass Minimap overlay (top-right corner!)
    return (
      <div className="bg3-compass-map" title={currentRoomTitle}>
        <svg viewBox="0 0 240 240" style={{ width: '100%', height: '100%', display: 'block' }}>
          <defs>
            <clipPath id="bg3-map-clip">
              <circle cx="120" cy="120" r="106" />
            </clipPath>
          </defs>
          <circle cx="120" cy="120" r="114" fill="rgba(9, 13, 22, 0.88)" stroke="rgba(217, 164, 65, 0.85)" strokeWidth="3" />
          <circle cx="120" cy="120" r="106" fill="rgba(13, 18, 28, 0.95)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <g clipPath="url(#bg3-map-clip)" transform="translate(0, 56)">
            {visibleRooms.map((r) => {
              const { cx, cy } = posFor(r);
              return Object.values(r.doors).map((targetId) => {
                const target = visibleRooms.find((x) => x.id === targetId);
                if (!target) return null;
                const { cx: tx, cy: ty } = posFor(target);
                return (
                  <line key={`${r.id}-${target.id}`} x1={cx} y1={cy} x2={tx} y2={ty} stroke="rgba(148,163,184,0.38)" strokeWidth={3} />
                );
              });
            })}
            {visibleRooms.map((r) => {
              const { cx, cy } = posFor(r);
              const fill = r.isCurrent
                ? '#f59e0b'
                : !r.visited
                ? '#111827'
                : r.kind === 'safe_hub'
                ? '#10b981'
                : r.kind === 'boss_stairs'
                ? '#dc2626'
                : r.kind === 'rescue'
                ? '#0ea5e9'
                : r.kind === 'generator'
                ? '#16a34a'
                : r.kind === 'circus'
                ? '#a855f7'
                : r.kind === 'guild'
                ? '#eab308'
                : '#334155';
              return (
                <g key={r.id}>
                  <title>{r.pinnedClue ? `${r.title} — Clue: ${r.pinnedClue}` : r.title}</title>
                  <rect
                    x={cx - 14}
                    y={cy - 12}
                    width={28}
                    height={24}
                    rx={5}
                    fill={fill}
                    stroke={r.isCurrent ? '#ffffff' : r.pinnedClue ? '#fbbf24' : '#64748b'}
                    strokeWidth={r.isCurrent || r.pinnedClue ? 2.2 : 1}
                    strokeDasharray={r.visited || r.pinnedClue ? undefined : '3 2'}
                  />
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fill={r.isCurrent ? '#090d14' : r.pinnedClue && !r.visited ? '#fbbf24' : '#f8fafc'}
                    fontSize="11"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    {badgeFor(r)}
                  </text>
                  {r.pinnedClue && r.visited && (
                    <g>
                      <circle cx={cx + 12} cy={cy - 10} r={5.5} fill="#fbbf24" stroke="#090d14" strokeWidth={1} />
                      <text x={cx + 12} y={cy - 7} textAnchor="middle" fill="#090d14" fontSize="8" fontFamily="monospace" fontWeight="bold">
                        ?
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
          <text x="120" y="19" textAnchor="middle" fill="#fbbf24" fontSize="12" fontFamily="monospace" fontWeight="bold">
            N
          </text>
          <text x="120" y="216" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">
            {rooms.filter((r) => r.visited).length}/{rooms.length} SECTORS
          </text>
        </svg>
        <div className="bg3-compass-label">{currentRoomTitle}</div>
      </div>
    );
  }

  return (
    <div className="panel-box">
      <div className="panel-header">
        <span className="panel-title">Borough Fog-of-War Map</span>
        <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
          {rooms.filter((r) => r.visited).length}/{rooms.length} SECTORS
        </span>
      </div>
      <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {currentRoomTitle}
      </div>
      <svg viewBox="0 0 264 138" style={{ width: '100%', height: 'auto', background: 'var(--bg-inset)', borderRadius: 8 }}>
        {visibleRooms.map((r) => {
          const cx = 34 + r.gx * 64;
          const cy = 24 + r.gy * 44;
          return Object.values(r.doors).map((targetId) => {
            const target = visibleRooms.find((x) => x.id === targetId);
            if (!target) return null;
            return (
              <line key={`${r.id}-${target.id}`} x1={cx} y1={cy} x2={34 + target.gx * 64} y2={24 + target.gy * 44} stroke="hsl(215, 16%, 30%)" strokeWidth={3} />
            );
          });
        })}
        {visibleRooms.map((r) => {
          const cx = 34 + r.gx * 64;
          const cy = 24 + r.gy * 44;
          const fill = r.isCurrent ? 'hsl(38, 94%, 56%)' : !r.visited ? 'hsl(216, 20%, 14%)' : r.kind === 'safe_hub' ? 'hsl(154, 70%, 35%)' : r.kind === 'boss_stairs' ? 'hsl(4, 80%, 48%)' : 'hsl(215, 18%, 24%)';
          return (
            <g key={r.id}>
              <title>{r.pinnedClue ? `${r.title} — Clue: ${r.pinnedClue}` : r.title}</title>
              <rect
                x={cx - 18}
                y={cy - 14}
                width={36}
                height={28}
                rx={6}
                fill={fill}
                stroke={r.isCurrent ? '#fff' : r.pinnedClue ? '#fbbf24' : 'hsl(215, 16%, 36%)'}
                strokeWidth={r.isCurrent || r.pinnedClue ? 2.2 : 1.2}
                strokeDasharray={r.visited || r.pinnedClue ? undefined : '3 2'}
              />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fill={r.isCurrent ? '#090d14' : r.pinnedClue && !r.visited ? '#fbbf24' : '#f8fafc'}
                fontSize="12"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {badgeFor(r)}
              </text>
              {r.pinnedClue && r.visited && (
                <g>
                  <circle cx={cx + 15} cy={cy - 11} r={6} fill="#fbbf24" stroke="#090d14" strokeWidth={1} />
                  <text x={cx + 15} y={cy - 7.5} textAnchor="middle" fill="#090d14" fontSize="8.5" fontFamily="monospace" fontWeight="bold">
                    ?
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
