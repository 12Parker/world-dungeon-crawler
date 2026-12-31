import { useEffect, useRef, useState } from 'react';
import { sendNpcChat, type DialogueTurnHistoryItem } from '../ai/DialogueClient';
import type { UIStateSnapshot } from '../engine/GameSimulation';
import {
  getBarNpcsForFloor,
  getNpcGreetingWithFlags,
  type BarNpcClueDef,
  type BarNpcDef,
} from '../story/BarNpcData';
import { buildBarNpcCheck, type SkillCheckRequest } from '../systems/SkillCheckSystem';
import type { CampaignClue } from '../types/story';

interface BarSeatHotspotsProps {
  snap: UIStateSnapshot;
  selectedNpcId: string | null;
  onSelectNpc: (npcId: string) => void;
}

export function BarSeatHotspots({ snap, selectedNpcId, onSelectNpc }: BarSeatHotspotsProps) {
  const npcs = getBarNpcsForFloor(snap.floor);
  const unlockedIds = new Set(snap.campaign.clues.map((c) => c.id));

  return (
    <div className="bar-hotspot-layer" aria-label="Bar NPC seats">
      {npcs.map((npc) => {
        const locked = Boolean(npc.requiresRescued && !snap.rescuedSurvivors.includes(npc.requiresRescued));
        const hasNewClue = !locked && npc.clues.some((c) => !unlockedIds.has(c.id));
        const active = selectedNpcId === npc.id;
        return (
          <button
            key={npc.id}
            type="button"
            data-bar-npc={npc.id}
            className={`bar-hotspot-btn ${active ? 'active' : ''} ${locked ? 'locked' : ''}`}
            style={{ left: `${npc.xPct}%`, top: `${npc.yPct}%` }}
            disabled={locked}
            title={locked ? `Rescue required to meet ${npc.name}` : `Talk to ${npc.name} (${npc.seatLabel})`}
            onClick={() => onSelectNpc(npc.id)}
          >
            <span className="bar-hotspot-dot">{locked ? '🔒' : hasNewClue ? '!' : '💬'}</span>
            <span className="bar-hotspot-label">{locked ? `${npc.seatLabel} (Empty)` : npc.name}</span>
          </button>
        );
      })}
    </div>
  );
}

interface BarChatMsg {
  id: string;
  role: 'user' | 'npc';
  text: string;
  mood?: string;
}

interface DungeonBarDrawerProps {
  snap: UIStateSnapshot;
  selectedNpcId: string | null;
  onSelectNpc: (npcId: string) => void;
  onUnlockClue: (clue: CampaignClue) => { added: boolean; msg: string };
  onRapportChange: (npcId: string, delta: number) => void;
  onTriggerSkillCheck?: (req: SkillCheckRequest) => void;
}

export function DungeonBarDrawer({
  snap,
  selectedNpcId,
  onSelectNpc,
  onUnlockClue,
  onRapportChange,
  onTriggerSkillCheck,
}: DungeonBarDrawerProps) {
  const npcs = getBarNpcsForFloor(snap.floor);
  const npc: BarNpcDef | undefined = npcs.find((n) => n.id === selectedNpcId) ?? npcs.find((n) => !n.requiresRescued || snap.rescuedSurvivors.includes(n.requiresRescued));

  const [logs, setLogs] = useState<Record<string, BarChatMsg[]>>({});
  const [topicsMap, setTopicsMap] = useState<Record<string, string[]>>({});
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const seqRef = useRef(0);
  const logRef = useRef<HTMLDivElement | null>(null);

  const activeId = npc?.id ?? '';
  const unlockedIds = new Set(snap.campaign.clues.map((c) => c.id));
  const floorClues = snap.campaign.clues.filter((c) => c.floor === snap.floor);
  const activeMsgs: BarChatMsg[] = npc
    ? logs[npc.id] ?? [{ id: `${npc.id}-greet`, role: 'npc', text: getNpcGreetingWithFlags(npc, snap.campaign.flags), mood: 'friendly' }]
    : [];
  const activeTopics = npc ? topicsMap[npc.id] ?? npc.suggestedTopics : [];

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [activeId, activeMsgs.length]);

  if (!npc) return null;

  const rapport = snap.campaign.npcRapport[npc.id] ?? 0;
  const lockedCheckClue: BarNpcClueDef | undefined = npc.clues.find(
    (c) => c.checkAbility && !unlockedIds.has(c.id),
  );

  const awardClue = (clue: BarNpcClueDef) => {
    const res = onUnlockClue({
      id: clue.id,
      floor: clue.floor,
      sourceNpc: npc.name,
      title: clue.title,
      summary: clue.summary,
      pinRoomId: clue.pinRoomId,
      transitClue: clue.transitClue,
    });
    if (res.added) setNotice(res.msg);
  };

  const handleSend = async (textOverride?: string) => {
    const raw = (textOverride ?? draft).trim().slice(0, 280);
    if (!raw || sending) return;
    setDraft('');
    setSending(true);
    setNotice(null);

    const userMsg: BarChatMsg = { id: `bu-${++seqRef.current}`, role: 'user', text: raw };
    const nextBase = [...activeMsgs, userMsg];
    setLogs((prev) => ({ ...prev, [npc.id]: nextBase }));

    const history: DialogueTurnHistoryItem[] = activeMsgs.slice(-6).map((m) => ({
      role: m.role === 'user' ? 'user' : 'npc',
      text: m.text,
    }));

    const res = await sendNpcChat({
      floor: snap.floor,
      npcId: npc.id,
      npcName: npc.name,
      npcRole: npc.role,
      playerMessage: raw,
      rapport,
      campaignFlags: snap.campaign.flags,
      unlockedClueIds: Array.from(unlockedIds),
      availableClues: npc.clues.map((c) => ({
        id: c.id,
        title: c.title,
        summary: c.summary,
        requiresRapport: c.requiresRapport,
        requiresCheck: Boolean(c.checkAbility),
      })),
      history,
    });

    if (res.rapportDelta !== 0) {
      onRapportChange(npc.id, res.rapportDelta);
    }

    const npcMsg: BarChatMsg = {
      id: `bn-${++seqRef.current}`,
      role: 'npc',
      text: res.reply,
      mood: res.mood,
    };
    setLogs((prev) => ({ ...prev, [npc.id]: [...nextBase, npcMsg] }));
    setTopicsMap((prev) => ({ ...prev, [npc.id]: res.suggestedTopics }));

    if (res.revealClueId) {
      const clue = npc.clues.find((c) => c.id === res.revealClueId && !c.checkAbility);
      if (clue) awardClue(clue);
    }
    setSending(false);
  };

  const handlePressForIntel = () => {
    if (!lockedCheckClue || !lockedCheckClue.checkAbility || !lockedCheckClue.checkDc) return;
    if (!onTriggerSkillCheck) {
      awardClue(lockedCheckClue);
      return;
    }
    onTriggerSkillCheck(
      buildBarNpcCheck(
        snap,
        npc.id,
        npc.name,
        lockedCheckClue.checkAbility,
        lockedCheckClue.checkDc,
        lockedCheckClue.checkPrompt ?? `Press ${npc.name} for floor intel`,
        (result) => {
          if (result.success) {
            awardClue(lockedCheckClue);
            onRapportChange(npc.id, 1);
            setLogs((prev) => ({
              ...prev,
              [npc.id]: [
                ...(prev[npc.id] ?? activeMsgs),
                {
                  id: `chk-ok-${Date.now()}`,
                  role: 'npc',
                  text: `“Alright, alright, you’ve got sharp instincts. ${lockedCheckClue.summary}”`,
                  mood: 'impressed',
                },
              ],
            }));
          } else {
            setNotice(`Check failed (${result.total} vs DC ${result.dc}). Order a Bopca Diner meal to raise rapport (+1) and try again!`);
            setLogs((prev) => ({
              ...prev,
              [npc.id]: [
                ...(prev[npc.id] ?? activeMsgs),
                {
                  id: `chk-fail-${Date.now()}`,
                  role: 'npc',
                  text: '“Nice try, crawler—I’m not giving up the good intel on an empty tab.”',
                  mood: 'wary',
                },
              ],
            }));
          }
        },
      ),
    );
  };

  return (
    <div className="panel-box" style={{ background: 'var(--bg-inset)', borderColor: 'rgba(34, 211, 238, 0.35)', display: 'flex', flexDirection: 'column', gap: 9 }}>
      <div className="panel-header" style={{ marginBottom: 0, flexWrap: 'wrap', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="panel-title" style={{ color: 'var(--accent-cyan)' }}>
            {npc.name} — {npc.role}
          </span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: rapport > 0 ? 'var(--accent-emerald)' : 'var(--text-muted)' }}>
            Rapport {rapport >= 0 ? `+${rapport}` : rapport} / +3
          </span>
        </div>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {npcs.map((n) => {
            const locked = Boolean(n.requiresRescued && !snap.rescuedSurvivors.includes(n.requiresRescued));
            return (
              <button
                key={n.id}
                type="button"
                className={n.id === npc.id ? 'btn-primary' : 'btn-ghost'}
                disabled={locked}
                style={{ padding: '2px 8px', fontSize: '0.66rem' }}
                onClick={() => onSelectNpc(n.id)}
              >
                {locked ? `${n.seatLabel}` : n.name.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </div>

      <div ref={logRef} className="chat-log" id="bar-chat-log" style={{ maxHeight: 150 }}>
        {activeMsgs.map((m) => (
          <div key={m.id} className={`chat-bubble ${m.role === 'user' ? 'user' : 'host'}`}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.64rem', fontWeight: 700, color: m.role === 'user' ? 'var(--accent-cyan)' : 'var(--accent-amber)', marginBottom: 2 }}>
              {m.role === 'user' ? 'CARL & DONUT' : npc.name.toUpperCase()}
              {m.mood && m.role === 'npc' ? ` • ${m.mood.toUpperCase()}` : ''}
            </div>
            <div>{m.text}</div>
          </div>
        ))}
        {sending && (
          <div className="chat-bubble host" style={{ opacity: 0.72, fontStyle: 'italic' }}>
            {npc.name} lowers their voice over the bar clatter...
          </div>
        )}
      </div>

      {notice && (
        <div
          id="bar-clue-notice"
          style={{
            padding: '6px 9px',
            borderRadius: 6,
            background: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid var(--accent-amber)',
            color: '#fde68a',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.71rem',
          }}
        >
          ★ {notice}
        </div>
      )}

      <div className="chip-row">
        {activeTopics.map((topic, idx) => (
          <button key={`${npc.id}-t-${idx}`} type="button" className="reply-chip" disabled={sending} onClick={() => handleSend(topic)}>
            {topic}
          </button>
        ))}
        {lockedCheckClue && lockedCheckClue.checkAbility && (
          <button
            id="btn-bar-skill-check"
            type="button"
            className="btn-ghost"
            style={{ borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)', fontSize: '0.7rem', padding: '4px 9px' }}
            onClick={handlePressForIntel}
          >
            🎲 Press for Intel [{lockedCheckClue.checkAbility} DC {lockedCheckClue.checkDc}]
          </button>
        )}
      </div>

      <form
        className="chat-compose-row"
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
      >
        <input
          id="input-bar-chat"
          className="chat-input"
          type="text"
          maxLength={280}
          value={draft}
          disabled={sending}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Ask ${npc.name} about Floor ${snap.floor} clues, bosses, or rumors...`}
        />
        <button id="btn-send-bar-chat" type="submit" className="btn-primary" disabled={sending || !draft.trim()}>
          Ask
        </button>
      </form>

      {floorClues.length > 0 && (
        <div style={{ borderTop: '1px solid var(--line-subtle)', paddingTop: 7 }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.67rem', color: 'var(--accent-amber)', marginBottom: 4 }}>
            FLOOR {snap.floor} CLUE JOURNAL ({floorClues.length} PINNED TO MINIMAP [?])
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {floorClues.map((c) => (
              <div key={c.id} style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                <strong style={{ color: 'var(--accent-emerald)' }}>[{c.pinRoomId ?? 'MAP'}] {c.title}:</strong> {c.summary}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
