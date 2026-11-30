import type { WorldState } from '../sim/types';
import { deserializeWorld, serializeWorld } from '../sim/save';
import { difficultyOf,type Difficulty } from '../sim/challenge';
import { voyageBiome } from '../sim/expansion';

export const slots=[1,2,3] as const;
export type Slot=typeof slots[number];
const key=(slot:Slot)=>slot===1?'world-M0':'world-P2-S'+slot;
export type SlotInfo={slot:Slot;day:number;region:string;cores:number;seed:number;difficulty:Difficulty;modified:number;provisional?:boolean;writeToken?:string};
const selectedKey='frost-ark-active-save-slot';
export function previousSlot():Slot{
 try{const s=Number(localStorage.getItem(selectedKey)) as Slot;return slots.includes(s)?s:1;}catch{return 1;}
}
export function rememberSlot(slot:Slot):void{
 try{localStorage.setItem(selectedKey,String(slot));}catch{}
}
export async function openArchive():Promise<IDBDatabase>{
 return new Promise((yes,no)=>{
  const r=indexedDB.open('manan-frost-ark',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('saves');
  r.onsuccess=()=>yes(r.result);
  r.onerror=()=>no(r.error);
  r.onblocked=()=>no(new Error('存档正在被其他页面占用'));
 });
}
function read(db:IDBDatabase,id:string):Promise<unknown>{
 return new Promise((yes,no)=>{
  const r=db.transaction('saves').objectStore('saves').get(id);
  r.onerror=()=>no(r.error);r.onsuccess=()=>yes(r.result);
 });
}
export class UnreadableSave extends Error {}
export type SlotRecord={raw:unknown;info:SlotInfo|undefined;version:string|null};
function version(info:SlotInfo|undefined):string|null{
 return info?.writeToken??(Number.isFinite(info?.modified)?'legacy:'+info!.modified:null);
}
export function readSlot(db:IDBDatabase,slot:Slot):Promise<SlotRecord>{
 return new Promise((yes,no)=>{
  const t=db.transaction('saves'),store=t.objectStore('saves');
  const raw=store.get(key(slot)),meta=store.get(key(slot)+':info');
  t.onabort=()=>no(t.error);
  t.oncomplete=()=>yes({raw:raw.result,info:meta.result,version:version(meta.result)});
 });
}
export function decodeSlot(raw:unknown):WorldState|null{
 if(raw===undefined)return null;
 if(typeof raw!=='string')throw new UnreadableSave('存档内容格式不正确');
 try{return deserializeWorld(raw);}
 catch(cause){throw new UnreadableSave('存档无法读取',{cause});}
}
function stamp(w:WorldState,slot:Slot,modified:number):SlotInfo{
 return {slot,day:w.day,region:voyageBiome(w),cores:w.skyheartCores,seed:w.seed,difficulty:difficultyOf(w),modified};
}
export async function slotOverview(db:IDBDatabase):Promise<(SlotInfo|null)[]>{
 return Promise.all(slots.map(async slot=>{
  const meta=await read(db,key(slot)+':info') as SlotInfo|undefined;
  if(meta&&Number.isFinite(meta.modified)&&meta.slot===slot)return meta;
  try{const initial=decodeSlot(await read(db,key(slot)));return initial?stamp(initial,slot,0):null;}
  catch{return null;}
 }));
}
export class SaveConflict extends Error {}
export function storeWorld(db:IDBDatabase,w:WorldState,slot:Slot,provisional:boolean,expected:string|null):Promise<string>{
 const raw=serializeWorld(w),id=key(slot),infoId=id+':info';
 const token=Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(16).padStart(8,'0')).join('');
 return new Promise((yes,no)=>{
  const t=db.transaction('saves','readwrite');
  let conflict=false;
  t.oncomplete=()=>yes(token);
  t.onabort=()=>no(conflict?new SaveConflict():t.error??new Error('存档事务已取消'));
  const store=t.objectStore('saves'),current=store.get(infoId);
  current.onsuccess=()=>{
   // Check and write in one read-write transaction across browser connections.
   if(version(current.result)!==expected){conflict=true;t.abort();return;}
   store.put(raw,id);store.put({...stamp(w,slot,Date.now()),provisional,writeToken:token},infoId);
  };
 });
}
