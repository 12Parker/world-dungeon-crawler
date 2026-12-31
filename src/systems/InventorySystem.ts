/**
 * InventorySystem — spatial infinite inventory supporting hoarded junk, crafting reagents,
 * empty flasks (enforced by Borant Patch v4.12 on Floor 3+), and hotkey potions.
 */
import type { InventoryCategory, InventoryEntry, PotionEffect } from '../types/game';

export const EMPTY_FLASK_ID = 'empty_flask';
export const GOBLIN_POWDER_ID = 'goblin_powder';
export const PHASE_STEP_ID = 'potion_phase_step';
export const TROLL_BLOOD_ID = 'potion_troll_blood';
export const MANA_SURGE_ID = 'potion_mana_surge';

function slugifyJunk(name: string): string {
  return `junk_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
}

export class InventorySystem {
  private items = new Map<string, InventoryEntry>();

  constructor() {
    this.reset();
  }

  public reset(): void {
    this.items.clear();
    this.addItem({
      id: EMPTY_FLASK_ID,
      name: 'Empty Glass Flask',
      category: 'flask',
      count: 2,
      description: 'Required to bottle volatile liquids after Borant Patch v4.12 (Floor 3+).',
    });
    this.addItem({
      id: GOBLIN_POWDER_ID,
      name: 'Goblin Blast Powder',
      category: 'reagent',
      count: 2,
      description: 'Coarse unstable propellant used at Carl’s Sapper Table.',
    });
    this.addItem({
      id: PHASE_STEP_ID,
      name: 'Emergency Phase-Step Potion',
      category: 'potion',
      count: 1,
      description: '2.2s brief invulnerability & +38% sprint speed. Hotkey [1].',
      potionEffect: 'phase_step',
    });
    this.addJunkPickup('Salvaged Copper Wire');
    this.addJunkPickup('Torn Cloth Rag');
    this.addJunkPickup('Cracked Cinderblock Chunk');
  }

  public addItem(entry: InventoryEntry): void {
    const existing = this.items.get(entry.id);
    if (existing) {
      existing.count += entry.count;
    } else {
      this.items.set(entry.id, { ...entry });
    }
  }

  public addJunkPickup(name: string): void {
    this.addItem({
      id: slugifyJunk(name),
      name,
      category: 'junk',
      count: 1,
      description: 'Hoarded dungeon debris. Converts to shrapnel & crafting parts.',
    });
  }

  public addPotion(effect: PotionEffect, count = 1): void {
    if (effect === 'phase_step') {
      this.addItem({
        id: PHASE_STEP_ID,
        name: 'Emergency Phase-Step Potion',
        category: 'potion',
        count,
        description: '2.2s brief invulnerability & +38% sprint speed. Hotkey [1].',
        potionEffect: 'phase_step',
      });
    } else if (effect === 'troll_blood') {
      this.addItem({
        id: TROLL_BLOOD_ID,
        name: 'Troll-Blood Regen Vial',
        category: 'potion',
        count,
        description: '+18 HP/sec regeneration for 8 seconds. Hotkey [2].',
        potionEffect: 'troll_blood',
      });
    } else {
      this.addItem({
        id: MANA_SURGE_ID,
        name: "Donut's Arcane Cream Elixir",
        category: 'potion',
        count,
        description: 'Restores +65 Mana immediately & clears chill. Hotkey [3].',
        potionEffect: 'mana_surge',
      });
    }
  }

  public getPotionCount(effect: PotionEffect): number {
    if (effect === 'phase_step') return this.getCount(PHASE_STEP_ID);
    if (effect === 'troll_blood') return this.getCount(TROLL_BLOOD_ID);
    return this.getCount(MANA_SURGE_ID);
  }

  public consumePotion(effect: PotionEffect): boolean {
    if (effect === 'phase_step') return this.consumeItem(PHASE_STEP_ID, 1);
    if (effect === 'troll_blood') return this.consumeItem(TROLL_BLOOD_ID, 1);
    return this.consumeItem(MANA_SURGE_ID, 1);
  }

  public consumeItem(id: string, amount = 1): boolean {
    const existing = this.items.get(id);
    if (!existing || existing.count < amount) return false;
    existing.count -= amount;
    if (existing.count <= 0) this.items.delete(id);
    return true;
  }

  public getCount(id: string): number {
    return this.items.get(id)?.count ?? 0;
  }

  public getTotalJunkCount(): number {
    let total = 0;
    for (const item of this.items.values()) {
      if (item.category === 'junk') total += item.count;
    }
    return total;
  }

  public consumeAnyJunk(amount: number): boolean {
    if (this.getTotalJunkCount() < amount) return false;
    let remaining = amount;
    for (const [id, item] of [...this.items.entries()]) {
      if (item.category !== 'junk' || remaining <= 0) continue;
      const take = Math.min(remaining, item.count);
      item.count -= take;
      remaining -= take;
      if (item.count <= 0) this.items.delete(id);
    }
    return true;
  }

  public canStoreLiquidHazard(liquidPatchApplied: boolean): { allowed: boolean; usedFlask: boolean } {
    if (!liquidPatchApplied) return { allowed: true, usedFlask: false };
    if (this.getCount(EMPTY_FLASK_ID) > 0) {
      this.consumeItem(EMPTY_FLASK_ID, 1);
      return { allowed: true, usedFlask: true };
    }
    return { allowed: false, usedFlask: false };
  }

  public getEntries(category?: InventoryCategory): InventoryEntry[] {
    const list = Array.from(this.items.values())
      .filter((e) => !category || e.category === category)
      .map((e) => ({ ...e }));
    const order: Record<InventoryCategory, number> = { potion: 0, flask: 1, reagent: 2, junk: 3 };
    return list.sort((a, b) => order[a.category] - order[b.category] || a.name.localeCompare(b.name));
  }
}
