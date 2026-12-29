import type { RoomNodeSummary } from '../types/game';

interface Props {
  rooms: RoomNodeSummary[];
  currentRoomTitle: string;
}

export function MinimapHUD({ rooms, currentRoomTitle }: Props) {
  const visibleRooms = rooms.filter((r) => r.visited || r.scouted);

  const badgeFor = (r: RoomNodeSummary) => {
    if (!r.visited) return '?';
    if (r.kind === 'safe_hub') return 'S';
    if (r.kind === 'miniboss') return '!';
    if (r.kind === 'portal') return 'P';
    if (r.kind === 'boss_stairs') return '★';
    return r.cleared ? '✓' : '•';
  };

  return (
    <div className="panel-box">
      <div className="panel-header">
        <span className="panel-title">Borough Fog-of-War Map</span>
        <span style={{ fontSize: '0.68rem', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
          {rooms.filter((r) => r.visited).length}/{rooms.length} SECTORS
        </span>
      </div>

      <div
        style={{
          fontSize: '0.74rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          marginBottom: 8,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {currentRoomTitle}
      </div>

      <svg viewBox="0 0 260 135" style={{ width: '100%', height: 'auto', background: 'var(--bg-inset)', borderRadius: 8 }}>
        {/* Connectors */}
        {visibleRooms.map((r) => {
          const cx = 36 + r.gx * 62;
          const cy = 24 + r.gy * 44;
          return Object.values(r.doors).map((targetId) => {
            const target = visibleRooms.find((x) => x.id === targetId);
            if (!target) return null;
            const tx = 36 + target.gx * 62;
            const ty = 24 + target.gy * 44;
            return (
              <line
                key={`${r.id}-${target.id}`}
                x1={cx}
                y1={cy}
                x2={tx}
                y2={ty}
                stroke="hsl(215, 16%, 30%)"
                strokeWidth={3}
              />
            );
          });
        })}

        {/* Room Nodes */}
        {visibleRooms.map((r) => {
          const cx = 36 + r.gx * 62;
          const cy = 24 + r.gy * 44;
          const fill = r.isCurrent
            ? 'hsl(38, 94%, 56%)'
            : !r.visited
            ? 'hsl(216, 20%, 14%)'
            : r.kind === 'safe_hub'
            ? 'hsl(154, 70%, 35%)'
            : r.kind === 'boss_stairs'
            ? 'hsl(4, 80%, 48%)'
            : 'hsl(215, 18%, 24%)';
          const textCol = r.isCurrent ? '#090d14' : '#f8fafc';

          return (
            <g key={r.id}>
              <rect
                x={cx - 18}
                y={cy - 14}
                width={36}
                height={28}
                rx={6}
                fill={fill}
                stroke={r.isCurrent ? '#fff' : 'hsl(215, 16%, 36%)'}
                strokeWidth={r.isCurrent ? 2 : 1.2}
                strokeDasharray={r.visited ? undefined : '3 2'}
              />
              <text
                x={cx}
                y={cy + 4}
                textAnchor="middle"
                fill={textCol}
                fontSize="12"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {badgeFor(r)}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 6,
          fontSize: '0.67rem',
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-muted)',
        }}
      >
        <span>S: Safe Room</span>
        <span>!: Mini-Boss</span>
        <span>★: Boss/Stairs</span>
        <span>?: Fog</span>
      </div>
    </div>
  );
}
