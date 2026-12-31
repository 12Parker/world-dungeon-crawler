import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { FloorNumber, GearItem, SurvivorId } from '../types/game';
import type { CampaignStateSnapshot } from '../types/story';

export interface CloudSavePayload {
  floor: FloorNumber;
  gold: number;
  level: number;
  unspentPoints: number;
  str: number;
  dex: number;
  con: number;
  int: number;
  cha: number;
  selectedRace: string | null;
  selectedClass: string | null;
  clubTattoo: 'none' | 'desperado' | 'vanquisher' | 'goblin';
  cookbookUnlocked: boolean;
  bootsEquipped: boolean;
  conductorHatEquipped: boolean;
  rescuedSurvivors: SurvivorId[];
  equippedGear: GearItem[];
  heirloomUnlocked: boolean;
  campaignState?: CampaignStateSnapshot;
}

const HEIRLOOM_STORAGE_KEY = 'wd_earth_heirloom_v1';

export interface HeirloomState {
  cookbookInherited: boolean;
  memorialBoxReady: boolean;
  legacyCount: number;
}

export function loadHeirloomLocal(): HeirloomState {
  try {
    const raw = localStorage.getItem(HEIRLOOM_STORAGE_KEY);
    if (!raw) return { cookbookInherited: false, memorialBoxReady: false, legacyCount: 0 };
    const parsed = JSON.parse(raw) as Partial<HeirloomState>;
    return {
      cookbookInherited: Boolean(parsed.cookbookInherited),
      memorialBoxReady: Boolean(parsed.memorialBoxReady),
      legacyCount: Number(parsed.legacyCount ?? 0),
    };
  } catch {
    return { cookbookInherited: false, memorialBoxReady: false, legacyCount: 0 };
  }
}

export function recordHeirloomOnRunEnd(cookbookUnlocked: boolean): HeirloomState {
  const prev = loadHeirloomLocal();
  const next: HeirloomState = {
    cookbookInherited: prev.cookbookInherited || cookbookUnlocked,
    memorialBoxReady: true,
    legacyCount: prev.legacyCount + 1,
  };
  try {
    localStorage.setItem(HEIRLOOM_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore storage quota errors */
  }
  return next;
}

export function consumeMemorialBoxLocal(): void {
  const prev = loadHeirloomLocal();
  try {
    localStorage.setItem(HEIRLOOM_STORAGE_KEY, JSON.stringify({ ...prev, memorialBoxReady: false }));
  } catch {
    /* ignore */
  }
}

export async function saveCampaignToCloud(uid: string, payload: CloudSavePayload): Promise<void> {
  const ref = doc(db, 'crawler_saves', uid);
  try {
    const existing = await getDoc(ref);
    const label = `Floor ${payload.floor} • Lvl ${payload.level} • ${payload.gold}g`.slice(0, 100);
    const serialized = JSON.stringify(payload).slice(0, 64900);
    if (existing.exists()) {
      const prevCreated = existing.data().createdAt ?? serverTimestamp();
      await setDoc(ref, {
        ownerId: uid,
        floor: payload.floor,
        label,
        payloadJson: serialized,
        heirloomUnlocked: payload.heirloomUnlocked,
        createdAt: prevCreated,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        floor: payload.floor,
        label,
        payloadJson: serialized,
        heirloomUnlocked: payload.heirloomUnlocked,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `crawler_saves/${uid}`);
  }
}

export async function loadCampaignFromCloud(uid: string): Promise<{ label: string; payload: CloudSavePayload } | null> {
  const ref = doc(db, 'crawler_saves', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    const payload = JSON.parse(String(data.payloadJson ?? '{}')) as CloudSavePayload;
    return {
      label: String(data.label ?? `Floor ${payload.floor ?? 1}`),
      payload,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `crawler_saves/${uid}`);
    return null;
  }
}
