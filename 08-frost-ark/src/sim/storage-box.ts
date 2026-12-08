import { equippedItem } from './equipment';
import { isGrappleItem } from './grapple-tools';
import { countItem, inventoryChange } from './ark';
import items from '../data/items.json';
import type { BuildingInstance, ItemStack, WorldState } from './types';

// A backwards-compatible save extension for M0, not a change to the locked world contract.
export type StorageSave = WorldState & { storageM0?: ItemStack[] };
export const STORAGE_SLOTS=8;
const limits=new Map(items.map(i=>[i.id,i.stack]));

export function nearestStorage(w: WorldState): BuildingInstance | undefined {
  return w.ark.buildings.find(b=>b.id==='storage_main'&&b.defId==='storage_box'&&
    Math.hypot(w.player.x-b.gx-.5,w.player.y-b.gy-.5)<=1.7);
}

export function storageContents(w: WorldState): readonly ItemStack[] {
  return (w as StorageSave).storageM0 ?? [];
}

export function transferStorage(w: WorldState, itemId:string, direction:'deposit'|'withdraw'): string | null {
  if(!nearestStorage(w))return '走近储物箱后再操作。';
  if(direction==='deposit'&&(equippedItem(w,itemId)||w.player.weapon===itemId))return '请先卸下装备。';
  if(isGrappleItem(itemId))return '抓钩留在身上，用来回收残骸。';
  const current=storageContents(w);
  const idx=current.findIndex(s=>s.itemId===itemId);
  const stack=current[idx];
  const newStacks=current.map(s=>({...s}));
  if(direction==='deposit'){
    const carried=w.player.inventory.find(s=>s?.itemId===itemId);
    if(!carried||countItem(w,itemId)<1)return '背包里没有这件物品。';
    if((stack&&stack.count>=(limits.get(itemId)??0))||(!stack&&current.length>=STORAGE_SLOTS))return '储物箱放不下了。';
    if(!inventoryChange(w,[{itemId,count:1}],[]))return '无法存入。';
    if(stack)newStacks[idx].count++;
    else newStacks.push({...carried,count:1});
  } else {
    if(!stack)return '箱里没有这件物品。';
    if(!inventoryChange(w,[],[{...stack,count:1}]))return '背包没有空位。';
    if(!--newStacks[idx].count)newStacks.splice(idx,1);
  }
  (w as StorageSave).storageM0=newStacks;
  return null;
}

/** A machine may feed the existing locker without touching the player's bag. */
export function addNetworkStorage(w:WorldState,buildingId:string,packet:ItemStack):boolean{
  if(buildingId!=='storage_main'||isGrappleItem(packet.itemId))return false;
  const contents=storageContents(w).map(s=>({...s}));
  const current=contents.find(x=>x.itemId===packet.itemId),cap=limits.get(packet.itemId)??0;
  if((current?.count??0)+packet.count>cap||(!current&&contents.length>=STORAGE_SLOTS))return false;
  if(current)current.count+=packet.count;else contents.push({...packet});
  (w as StorageSave).storageM0=contents;return true;
}

/** Consume stocked repair materials transactionally; never pull from the player's bag. */
export function takeNetworkStorage(w:WorldState,buildingId:string,itemId:string,count:number):boolean{
 if(buildingId!=='storage_main'||!Number.isSafeInteger(count)||count<1)return false;
 const existing=storageContents(w),source=existing.find(s=>s.itemId===itemId);
 if(!source||source.count<count)return false;
 (w as StorageSave).storageM0=existing.map(s=>s===source?{...s,count:s.count-count}:s).filter(s=>s.count>0);
 return true;
}

const categoryOrder: Record<string, number> = {
  tool: 0, weapon: 1, equipment: 2, food: 3, fuel: 4, material: 5,
};
const itemMeta = new Map(items.map(i => [i.id, i]));

/** Merge identical stackable items (preserving tool durability) and sort by category. */
export function sortInventory(w: WorldState): boolean {
  const before = JSON.stringify(w.player.inventory);
  const merged: ItemStack[] = [];
  for (const slot of w.player.inventory) {
    if (!slot || slot.count <= 0) continue;
    const cap = limits.get(slot.itemId) ?? 99;
    if (slot.durability === undefined && cap > 1) {
      let left = slot.count;
      for (const m of merged) {
        if (m.itemId === slot.itemId && m.durability === undefined && m.count < cap) {
          const take = Math.min(cap - m.count, left);
          m.count += take;
          left -= take;
          if (!left) break;
        }
      }
      while (left > 0) {
        const take = Math.min(cap, left);
        merged.push({ itemId: slot.itemId, count: take });
        left -= take;
      }
    } else {
      merged.push({ ...slot });
    }
  }
  merged.sort((a, b) => {
    const ga = isGrappleItem(a.itemId) ? -1 : (categoryOrder[itemMeta.get(a.itemId)?.category ?? ''] ?? 9);
    const gb = isGrappleItem(b.itemId) ? -1 : (categoryOrder[itemMeta.get(b.itemId)?.category ?? ''] ?? 9);
    if (ga !== gb) return ga - gb;
    const na = itemMeta.get(a.itemId)?.name ?? a.itemId;
    const nb = itemMeta.get(b.itemId)?.name ?? b.itemId;
    return na.localeCompare(nb, 'zh-CN');
  });
  const total = w.player.inventory.length;
  for (let i = 0; i < total; i++) w.player.inventory[i] = merged[i] ?? null;
  return JSON.stringify(w.player.inventory) !== before;
}

/** Deposit all matching stackable items from player bag into nearby storage box. */
export function quickStackStorage(w: WorldState): { moved: number; error: string | null } {
  if (!nearestStorage(w)) return { moved: 0, error: '走近储物箱后再操作。' };
  const current = storageContents(w);
  if (!current.length) return { moved: 0, error: '储物箱为空，请先手动存入至少一件物品。' };
  const next = current.map(s => ({ ...s }));
  let moved = 0;
  for (const stack of next) {
    if (isGrappleItem(stack.itemId) || equippedItem(w, stack.itemId) || w.player.weapon === stack.itemId) continue;
    const cap = limits.get(stack.itemId) ?? 0;
    const room = cap - stack.count;
    if (room <= 0) continue;
    const have = countItem(w, stack.itemId);
    const take = Math.min(room, have);
    if (take > 0 && inventoryChange(w, [{ itemId: stack.itemId, count: take }], [])) {
      stack.count += take;
      moved += take;
    }
  }
  if (moved > 0) (w as StorageSave).storageM0 = next;
  return { moved, error: moved ? null : '没有可自动存入的同类物品。' };
}
