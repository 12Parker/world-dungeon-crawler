import type { PortraitId } from '../types/game';

export function PortraitAvatar({ id }: { id: PortraitId }) {
  const clsMap: Record<PortraitId, string> = {
    carl_donut: 'portrait-frame portrait-carl',
    mordecai: 'portrait-frame portrait-mordecai',
    zev: 'portrait-frame portrait-zev',
    gobdozer: 'portrait-frame portrait-gobdozer',
    rage_elemental: 'portrait-frame portrait-rage',
    system_ai: 'portrait-frame portrait-ai',
  };

  return (
    <div className={clsMap[id]} aria-label={id}>
      {id === 'system_ai' ? 'AI' : null}
    </div>
  );
}
