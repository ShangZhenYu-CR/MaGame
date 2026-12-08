import { readLife } from './sim/life';
import { benchmarkMode,setupShipBenchmark } from './ui/ship-benchmark';
import { perfDraw,perfStep,resetPerf } from './render/performance';
import { achievementsUi } from './ui/achievements-ui';
import { journalUi } from './ui/journal-ui';
import { configureVoyage,daySpeed,difficultyIds,difficultyNames,difficultyOf,type DaySpeed,type Difficulty } from './sim/challenge';
import { whaleBattleActive } from './sim/finale';
import { careForLatte,latteBoon,latteNear,latteProfile,outfitLatte,outfits,outfitsAt } from './sim/latte-growth';
import { nearBondBeast,petBond } from './sim/beast-bond';
import { castBeastSkill,companionSkillStatus } from './sim/beast-skills';
import { voyageBiome } from './sim/expansion';
import { couldMoorTrader } from './sim/sky-events';
import { skyEventsUi } from './ui/sky-events-ui';
import { activeCave,caveMelee } from './sim/cave';
import { cancelFishing,FISH_CHEST,fishingAction,fishingPanel,nearFishing,openFishChest,stepFishing } from './sim/forage';
import './ui/ark.css';
import './ui/finale.css';
import { finaleUi } from './ui/finale-ui';
import { ArkView, type Ghost } from './render/ark-view';
import { build, buildCosts, buildDefinitions, buildingAt, buildIssue, countItem, craftTorch, itemNames, type BuildKind } from './sim/ark';
import { aim, cancelCharge, fire, grappleRange, startCharge } from './sim/cloud';
import { craftGrapple, equippedGrapple, FROST_GRAPPLE, grappleRecipes, isGrappleItem } from './sim/grapple-tools';
import { deserializeWorld, serializeWorld } from './sim/save';
import { nearestStorage, quickStackStorage, sortInventory, storageContents, STORAGE_SLOTS, transferStorage } from './sim/storage-box';
import { addFuel, FUEL_MAX, HEARTH_NAMES, HEARTH_UPGRADE, PRESSURE_HEARTH_UPGRADE, heatAt, partOfDay, primaryHearth, upgradeHearth } from './sim/heatField';
import { dropSupply, isDeckDrop, manuallyRecover } from './sim/latte';
import { TICK_RATE, type WorldState } from './sim/types';
import { incapacitated, RESCUE_TICKS, rescueShield } from './sim/rescue';
import { eatMeal, isMeal, mealRemaining, quickMeal, type MealId } from './sim/food';
import { createInitialWorld, stepWorld } from './sim/world';
import { openArchive, previousSlot, rememberSlot, readSlot, decodeSlot, slotOverview, slots, storeWorld, SaveConflict, UnreadableSave,type Slot,type SlotInfo } from './ui/storage';
import { createIndustryUi, itemList } from './ui/industry';
import { dismantle, dismantleIssue, industryDistance, industryPanel, nearestIndustry } from './sim/industry';
import { audio } from './audio/synth';
import { navigationUi } from './ui/navigation';
import { expeditionUi } from './ui/expedition';
import { expeditionToolsUi } from './ui/expedition-tools';
import biomes from './data/biomes.json';
import { nearestBeastFacility } from './sim/beasts';
import { nearestIslandNode } from './sim/island';
import { beastUi } from './ui/beasts';
import { equipmentUi } from './ui/equipment';
import { weaponsUi } from './ui/weapons';
import { chooseWeapon, selectedWeapon, triggerWeapon, weaponHover, weaponById } from './sim/weapons';
import { setupHeatRadar } from './ui/heat-radar';
import { helmPoint } from './sim/sky-map';
import { roomComfort } from './sim/home';
import { utilityAt } from './sim/utilities';
import { logisticsStats } from './sim/logistics';
import { doorCenter,doorOpen,indoorsAt,nearestManualDoor,operateWindDoor } from './sim/rooms';
import { gearModifiers } from './sim/equipment';
import { heldTool,holdTool } from './sim/hotbar';
import { setupHotbar,type Command } from './ui/hotbar';
import { takeJuice } from './sim/juice';
import { rollGuard,rolling,startRoll } from './sim/roll';
import { combatM5Ui } from './ui/combat-m5';

function el<T extends HTMLElement = HTMLElement>(id: string): T { return document.getElementById(id)! as T; }
const canvas=el<HTMLCanvasElement>('game-canvas'), view=new ArkView(canvas);
const portrait=el<HTMLImageElement>('manan-portrait');
const portraits=[0,1,2,3].map(n=>`../assets/character/head-${n}.png`);
portrait.src=portraits[0];
const latteCare=el('latte-care');
const latteArt=import.meta.glob<string>('./assets/art/latte-*.{png,webp}',{eager:true,query:'?inline',import:'default'});
const latteNames={classic:'原装',scarf:'暖红围巾',goggles:'云海护目镜',cape:'太阳小披风'};
function showLatte(open:boolean){
 if(open){
  if(!latteNear(w)){tell('走到炉边再找拿铁。');return;}
  closeOtherPanels('latte');chart.hide(false);cancelCharge(w);keys.clear();
 }
 latteCare.hidden=!open;el('latte-status').setAttribute('aria-expanded',String(open));
 if(open)paintLatte();
}
const outfitButtons=outfits.map(style=>{
 const b=document.createElement('button');b.type='button';b.dataset.latteOutfit=style;
 b.onclick=()=>{finishAction(outfitLatte(w,style),'拿铁换上了'+latteNames[style]+'。','place');paintLatte();};
 el('latte-outfits').append(b);return b;
});
el('latte-status').onclick=()=>showLatte(latteCare.hidden);
el('latte-close').onclick=()=>showLatte(false);
el('latte-pet').onclick=()=>{finishAction(careForLatte(w,'pet'),'拿铁蹭了蹭你的手。','place');paintLatte();};
el('latte-feed').onclick=()=>{finishAction(careForLatte(w,'feed'),'拿铁吃了一份云鳞鱼。','craft');paintLatte();};
function paintLatte(){
 if(latteCare.hidden)return;
 if(!latteNear(w)){showLatte(false);return;}
 const p=latteProfile(w);
 const put=(id:string,t:string)=>{const n=el(id);if(n.textContent!==t)n.textContent=t;};
 put('latte-level',p.level===4?'Lv.4 · 成长已满':`Lv.${p.level} · ${p.xp}/${p.next}`);
 put('latte-skill',p.level>=4?'已习得 寻宝直觉、暖心喵鸣':p.level>=3?'寻宝直觉：金光标出远处稀有货箱与遗迹。':'抚摸、喂鱼、拾荒会增加成长。');
 const prog=el<HTMLProgressElement>('latte-exp');prog.max=p.next;prog.value=p.xp;
 const preview=el<HTMLImageElement>('latte-dress-preview'),name=p.outfit==='classic'?'latte-alert':`latte-${p.outfit}-alert`;
 if(preview.dataset.art!==name){preview.src=latteArt[`./assets/art/${name}.webp`]??latteArt[`./assets/art/${name}.png`];preview.dataset.art=name;}
 el<HTMLButtonElement>('latte-pet').disabled=p.petWait>0;
 el<HTMLButtonElement>('latte-feed').disabled=p.feedWait>0;
 for(const [i,style] of outfits.entries()){
  const b=outfitButtons[i];b.disabled=outfitsAt[style]>p.level;
  const text=latteNames[style]+(b.disabled?' Lv.'+outfitsAt[style]:'');
  if(b.textContent!==text)b.textContent=text;
  if(b.getAttribute('aria-pressed')!==String(p.outfit===style))b.setAttribute('aria-pressed',String(p.outfit===style));
 }
}
const mixPanel=el('audio-mix');
const volMusic=el<HTMLInputElement>('music-volume'),volFx=el<HTMLInputElement>('effects-volume');
const muteMusic=el<HTMLInputElement>('music-mute'),muteFx=el<HTMLInputElement>('effects-mute');
function paintMix(){
 const mix=audio.mix();
 volMusic.value=String(Math.round(mix.music*100));volFx.value=String(Math.round(mix.effects*100));
 muteMusic.checked=mix.muteMusic;muteFx.checked=mix.muteEffects;
 optionsShake.checked=shakeOption.checked;pace.value=String(daySpeed(w));
 el('music-volume-value').textContent=volMusic.value+'%';
 el('effects-volume-value').textContent=volFx.value+'%';
}
function showAudio(open:boolean){
 if(open){closeTitle();closeOtherPanels('audio');chart.hide(false);keys.clear();cancelCharge(w);audio.unlock();paintMix();}
 mixPanel.hidden=!open;el('audio-mix-toggle').setAttribute('aria-expanded',String(open));
}
el('audio-mix-toggle').onclick=()=>showAudio(mixPanel.hidden);
el('audio-mix-close').onclick=()=>showAudio(false);
volMusic.oninput=()=>{audio.configure({music:+volMusic.value/100});paintMix();};
volFx.oninput=()=>{audio.configure({effects:+volFx.value/100});paintMix();};
muteMusic.onchange=()=>audio.configure({muteMusic:muteMusic.checked});
muteFx.onchange=()=>audio.configure({muteEffects:muteFx.checked});
let weatherAudio='';
const airlockAudio=new WeakMap<WorldState,Map<string,boolean>>();
const sectorPanel=document.querySelector<HTMLElement>('.sector')!,wildPanel=el('wild-encounter');
const panelEdges=new ResizeObserver(entries=>{
 for(const {target} of entries){
  if((target as HTMLElement).hidden)continue;
  const name=target===sectorPanel?'--sector-bottom':'--wild-bottom';
  document.body.style.setProperty(name,`${Math.ceil(target.getBoundingClientRect().bottom)}px`);
 }
});
panelEdges.observe(sectorPanel);panelEdges.observe(wildPanel);
const hudCard=el('hud-card'),toolRail=document.querySelector<HTMLElement>('.m2-tools')!,leftActions=el('left-hud-actions');
const journalRail=()=>{
  if(innerWidth<1100)return;
  const railTop=Math.floor(toolRail.getBoundingClientRect().top),actionsBottom=railTop-8;
  const actionsHeight=leftActions.getBoundingClientRect().height;
  const occupiedTop=actionsHeight>0?actionsBottom-Math.ceil(actionsHeight):railTop;
  const safeEnd=Math.min(innerHeight-153,occupiedTop-10);
  const safeStart=Math.ceil(hudCard.getBoundingClientRect().bottom)+10;
  const apply=(name:string,value:string)=>{
    if(document.body.style.getPropertyValue(name)!==value)document.body.style.setProperty(name,value);
  };
  apply('--left-actions-bottom',`${innerHeight-actionsBottom}px`);
  apply('--journal-bottom',`${innerHeight-safeEnd}px`);
  apply('--journal-room',`${Math.max(62,safeEnd-safeStart)}px`);
};
const journalEdges=new ResizeObserver(journalRail);
journalEdges.observe(hudCard);journalEdges.observe(toolRail);journalEdges.observe(leftActions);
addEventListener('resize',journalRail);

const controlLegend=el('control-legend'),quickDock=document.querySelector<HTMLElement>('.quickdock')!;
const fitLegend=()=>{
  if(innerWidth<1100)return;
  const available=quickDock.getBoundingClientRect().left-controlLegend.getBoundingClientRect().left-8;
  const width=`${Math.max(0,Math.floor(available))}px`;
  if(controlLegend.style.getPropertyValue('--legend-width')!==width)controlLegend.style.setProperty('--legend-width',width);
};
new ResizeObserver(fitLegend).observe(quickDock);
addEventListener('resize',fitLegend);

let mood=0;
const thermal=el('thermal-stats'), briefing=el('weather-status'), catStatus=el('latte-status');
const stats=el('hud-stats'), hint=el('hint'), action=el('action'), save=el('save-label'), note=el('build-note');
const meter=el('meter'), bar=el('charge-bar'), panel=el('inventory'), input=el<HTMLInputElement>('save-file');
const keys=new Set<string>();
const locker=el('storage-panel');
const shakeOption=el<HTMLInputElement>('critical-shake');
const shakePref='frost-ark-critical-shake';
shakeOption.checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
try{const stored=localStorage.getItem(shakePref);if(stored!==null)shakeOption.checked=stored==='1';}catch{}
shakeOption.onchange=()=>{
  if(!shakeOption.checked)view.juice.stopShake();
  try{localStorage.setItem(shakePref,shakeOption.checked?'1':'0');}catch{}
};
function collectJuice(now:number):void{
  const events=takeJuice(w);
  if(!events.length)return;
  view.juice.push(events,now,shakeOption.checked);
  const sound=events.find(e=>e.type==='wood'||e.type==='ore'||e.type==='hit'||e.type==='hurt');
  if(sound)audio.play(sound.type==='wood'||sound.type==='ore'?sound.type:'impact');
}
let lockerSignature='';
type Mode = 'hook' | 'weapon' | 'tool' | 'dismantle' | BuildKind;
const controls: Partial<Record<Mode,HTMLElement>>={ hook:el('hook'),wood_deck:el('build-deck'),torch_post:el('build-torch'),wind_wall:el('build-wall'),dismantle:el('dismantle-mode') };
let mode: Mode='hook', w: WorldState=createInitialWorld(), pointer:{x:number;y:number}|null=null;
let db: IDBDatabase|null=null, active=false, switching=false, provisional=false, saveQueue=Promise.resolve();
let currentSlot=previousSlot(),selectedSlot=currentSlot,slotsInfo:(SlotInfo|null)[]=[null,null,null],confirmSlot:Slot|null=null;
const titlePanel=el('voyage-title'),optionsShake=el<HTMLInputElement>('settings-shake'),pace=el<HTMLSelectElement>('day-pace');
const titleDifficulty=el<HTMLSelectElement>('voyage-difficulty'),titleSeed=el<HTMLInputElement>('voyage-seed');
let titleReturn=false,titleEpoch=0,saveRevision=0,recovering=false;
const unreadableSlots=new Set<Slot>();
let saveVersion:string|null=null,confirmVersion:string|null=null,saveConflict=false;
const conflictLabel='另一页面已更新此槽 · 本页请先导出 JSON';
function showSaveError(error:unknown):void{
 saveConflict=error instanceof SaveConflict;
 save.textContent=saveConflict?conflictLabel:'存档写入失败 · 可导出 JSON';
 save.dataset.error='true';delete save.dataset.saved;
 if(saveConflict)tell('另一页面已更新此存档。本页停止自动覆盖，刷新或切换前请先从背包导出 JSON。');
}
function showSaved():void{
 delete save.dataset.error;
 save.textContent='槽 '+currentSlot+' · 本地自动存档 · 已保存';
 save.dataset.saved='true';save.dataset.slot=String(currentSlot);
}
const regionNames:Record<string,string>={cloud_shallows:'碎云浅海',frostpine_isles:'霜松群岛',sulfur_rift:'硫磺裂谷',aurora_zenith:'极光天穹'};
function redrawSlots(){
 const menu=el('voyage-slots');menu.replaceChildren(...slots.map(id=>{
   const item=slotsInfo[id-1],b=document.createElement('button'),name=document.createElement('strong'),sub=document.createElement('small');
   const damaged=unreadableSlots.has(id);
   b.type='button';b.disabled=switching;b.dataset.saveSlot=String(id);b.dataset.filled=String(damaged||!!item&&!item.provisional);
   b.setAttribute('aria-pressed',String(selectedSlot===id));name.textContent='存档 '+id;
   sub.textContent=damaged?'存档无法读取':item&&!item.provisional?`Day ${item.day} · ${regionNames[item.region]??item.region} · 火种 ${item.cores}/4 · ${difficultyNames[item.difficulty]}`:'空槽';
   if(!damaged&&item&&!item.provisional&&item.modified>0)sub.append(document.createElement('br'),new Date(item.modified).toLocaleString());
   b.append(name,sub);b.onclick=()=>{selectedSlot=id;confirmSlot=null;redrawSlots();};return b;
 }));
 const occupied=slotsInfo[selectedSlot-1],damaged=unreadableSlots.has(selectedSlot);
 el<HTMLButtonElement>('voyage-close').disabled=recovering;
 el<HTMLButtonElement>('voyage-resume').disabled=damaged||!occupied||!!occupied.provisional||switching;
 el<HTMLButtonElement>('voyage-start').disabled=switching;
 el('voyage-start').textContent=confirmSlot===selectedSlot?'确认覆盖槽 '+selectedSlot:'开始新航程';
 el('voyage-prompt').textContent=confirmSlot===selectedSlot?'这个槽已有存档。再按一次才覆盖，选择别槽可取消。':
  damaged?'这个存档无法读取，原数据已保留。可载入其他存档，或选择一个槽开始新航程。':
  saveConflict?'另一页面已更新存档。如要保留本页进度，请先关闭此菜单，在背包中导出 JSON。':
  '未填种子时随机生成。点选存档槽不会切换航程，请先载入或开始新航程。背包的 JSON 导入只替换当前航程。';
}
async function openTitle(returnToSettings=false){
 const request=++titleEpoch;
 let listed=slotsInfo;
 if(db){
  await saveQueue;
  try{listed=await slotOverview(db);}catch{listed=[null,null,null];}
 }
 if(request!==titleEpoch)return;
 slotsInfo=listed;titleReturn=returnToSettings;selectedSlot=currentSlot;confirmSlot=null;
 titleSeed.value='';titleDifficulty.value=difficultyOf(w);
 showAudio(false);keys.clear();cancelCharge(w);
 redrawSlots();
 titlePanel.hidden=false;
}
function closeTitle(returnToSettings=false){
 titleEpoch++;titlePanel.hidden=true;confirmSlot=null;
 if(returnToSettings&&titleReturn)showAudio(true);
 titleReturn=false;
}
function defaultVoyage(){
 if(titlePanel.hidden||!provisional||switching||recovering)return;
 provisional=false;closeTitle();void saveNow();
}
async function selectVoyage(create:boolean){
 if(switching||!active)return;
 if(!db){el('voyage-prompt').textContent='本地存档不可用。可回到游戏并从背包导出 JSON。';return;}
 const slot=selectedSlot;
 const source=titleSeed.value.trim(),seed=source?Number(source):crypto.getRandomValues(new Uint32Array(1))[0]>>>1;
 if(create&&(!Number.isInteger(seed)||seed<-2147483648||seed>2147483647)){
  el('voyage-prompt').textContent='请填 32 位整数世界种子，或留空。';return;
 }
 const detail=titleDifficulty.value as Difficulty;
 if(create&&!difficultyIds.includes(detail))return;
 switching=true;redrawSlots();keys.clear();
 let issue='';
 try{
  await saveQueue;
  // Flush the outgoing slot through the same freshness check as autosave.
  if(!recovering&&!provisional&&slot!==currentSlot&&!saveConflict)await saveNow(true);
  const record=await readSlot(db,slot);
  const replacing=create&&confirmSlot===slot;
  if(create&&!replacing&&record.raw!==undefined&&(!record.info?.provisional||unreadableSlots.has(slot))){
   confirmSlot=slot;confirmVersion=record.version;return;
  }
  // Validate provisional and metadata-less records rather than mixing data and metadata.
  const stored=!create||!replacing?decodeSlot(record.raw):null;
  const next=create?createInitialWorld(seed):stored;
  if(!next){issue='这个槽还没有航程。';return;}
  let nextVersion=record.version;
  if(create){
   configureVoyage(next,detail);
   nextVersion=await storeWorld(db,next,slot,false,replacing?confirmVersion:record.version);
  }
  currentSlot=slot;rememberSlot(slot);provisional=false;recovering=false;unreadableSlots.delete(slot);
  saveVersion=nextVersion;saveConflict=false;
  safeWorld(next);closeTitle();showSaved();
  tell(create?'已开新航程：'+difficultyNames[detail]+'。':'已载入存档 '+slot+'。');
 }catch(e){
  if(e instanceof UnreadableSave)unreadableSlots.add(slot);
  else if(e instanceof SaveConflict){
   if(slot===currentSlot)showSaveError(e);
   confirmSlot=null;
   try{slotsInfo=await slotOverview(db);}catch{}
   issue='另一页面刚更新了这个槽，未覆盖。请检查最新存档后重新选择。';
  }else issue='本地存档操作失败，未替换正在玩的航程。';
 }finally{
  switching=false;
  if(!titlePanel.hidden){redrawSlots();if(issue)el('voyage-prompt').textContent=issue;}
 }
}
el('voyage-slot-toggle').onclick=()=>{void openTitle(true);};
el('voyage-close').onclick=()=>{if(recovering)return;if(provisional)defaultVoyage();else closeTitle(true);};
el('voyage-start').onclick=()=>{void selectVoyage(true);};
el('voyage-resume').onclick=()=>{void selectVoyage(false);};
optionsShake.onchange=()=>{shakeOption.checked=optionsShake.checked;shakeOption.dispatchEvent(new Event('change'));};
pace.onchange=()=>{
 configureVoyage(w,difficultyOf(w),Number(pace.value) as DaySpeed);void saveNow();
};

let messageUntil=0, caught:string|null=null, catchName='', countAtCatch=0, catchLootId='';
let stackSignature='', toolbarSignature='', message='', lastAmbient=0;
const icons=import.meta.glob<string>('./assets/art/icon-*.{png,webp}',{eager:true,query:'?inline',import:'default'});
const iconPath=(id:string):string|undefined=>icons['./assets/art/icon-'+id+'.webp']??icons['./assets/art/icon-'+id+'.png'];
const itemIcons:Record<string,string>={grapple_hook:'hook',driftwood:'driftwood',frost_iron_scrap:'iron',rope:'rope',torch_item:'torch'};
const toolbar=([
  ['hook','hook'],['build-deck','deck'],['build-torch','torch'],['build-wall','wall'],['bag','bag'],
] as const).map(([id,icon])=>{
  const button=el(id), portrait=button.querySelector('img')!;
  const path=iconPath(icon);
  if(path)portrait.src=path;
  return button.querySelector('output')!;
});
const vitals=([
  ['warmth','warmth-value'],['life','life-value'],['fuel','fuel-value'],['hunger','hunger-value'],['stamina','stamina-value'],
] as const).map(([id,value])=>[el<HTMLMeterElement>(id+'-meter'),el(value)] as const);
const localTemperature=el('local-temp');
const industry=createIndustryUi({
  state:()=>w, select:kind=>{industry.showCatalog(false);choose(kind);},
  message:finishAction,icon:iconPath,research:()=>{toggleCatalog(true);el('build-tech-title').scrollIntoView({block:'nearest'});},
});
const chart=navigationUi({state:()=>w,icon:iconPath,close:()=>toggleChart(false),onCommand:finishAction});
const expedition=expeditionUi({state:()=>w,message:finishAction});
const toolUi=expeditionToolsUi({state:()=>w,icon:iconPath,message:finishAction});
const finale=finaleUi({state:()=>w,say:finishAction,sound:x=>audio.play(x),icon:iconPath,
  prepare:()=>{keys.clear();cancelCharge(w);expedition.cancel();chart.hide();closeOtherPanels('catalog');industry.showCatalog(false);}});
const beastSprites=import.meta.glob<string>('./assets/art/beast-*.{png,webp}',{eager:true,query:'?inline',import:'default'});
const beastArt=(id:string)=>beastSprites['./assets/art/beast-'+id.replaceAll('_','-')+'.webp']??beastSprites['./assets/art/beast-'+id.replaceAll('_','-')+'.png'];
const medals=achievementsUi({state:()=>w,prepare:()=>{closeOtherPanels('medals');chart.hide(false);finale.showCodex(false);keys.clear();cancelCharge(w);}});
const journal=journalUi({state:()=>w,say:finishAction});
const beasts=beastUi({state:()=>w,msg:finishAction,icon:iconPath,art:beastArt});
const weaponUi=weaponsUi({state:()=>w,icon:iconPath,activate:activateWeapon,lower:lowerWeapon,toggle:toggleWeapon,changed:()=>fillBag(),say:finishAction});
const gearUi=equipmentUi({state:()=>w,art:iconPath,message:finishAction,change:()=>fillBag()});
const m5Ui=combatM5Ui({state:()=>w,msg:finishAction});
const skyToggle=el('sky-map-toggle');
const helmIcon=iconPath('helm');
if(helmIcon){const img=document.createElement('img');img.alt='';img.src=helmIcon;skyToggle.prepend(img);}
const radar=setupHeatRadar();
const quickbar=setupHotbar({state:()=>w,mode:()=>mode,icon:iconPath,action:runShortcut,changed:()=>{void saveNow();}});
const skyEvents=skyEventsUi({state:()=>w,icon:iconPath,save:()=>{void saveNow();},toast:tell});
const regions=new Map(biomes.map(b=>[b.id,b.name]));

function toggleChart(show=!chart.open()):void{
  if(!show){chart.hide();industry.closeTip();return;}
  if(skyEvents.open())skyEvents.close();
  if(activeCave(w)){tell('先回到地表再打开航图。');return;}
  keys.clear();cancelFishing(w);cancelCharge(w);expedition.cancel();industry.closeTip();chart.show();
}
skyToggle.onclick=()=>toggleChart();
function toggleBeastRoster(show=!beasts.open()):void{
  if(show){closeOtherPanels('beasts');cancelCharge(w);expedition.cancel();keys.clear();}
  beasts.show(show);
}
el('beast-roster-toggle').onclick=()=>toggleBeastRoster();

function triggerFishing():void{
  const result=fishingAction(w);finishAction(result.issue,result.message,result.caught?'hit':'place');
  cancelCharge(w);
}
const fishHud=el('fishing-hud'),fishTrack=el('fishing-track');
const fishUse=el<HTMLButtonElement>('fishing-use'),fishLabel=fishUse.querySelector('span')!;
const bobber=iconPath('fishing-bobber');
if(bobber)el<HTMLImageElement>('fishing-cursor').src=bobber;
const fishHook=iconPath('fishing-hook');
if(fishHook){const img=document.createElement('img');img.alt='';img.src=fishHook;fishUse.prepend(img);}
fishUse.onclick=triggerFishing;
function paintFishing(hide:boolean,selected:boolean):void{
  const event=stepFishing(w);if(event&&!incapacitated(w))tell(event);
  const cast=fishingPanel(w);fishHud.hidden=hide||!(selected||cast);
  fishTrack.hidden=!cast;fishHud.dataset.phase=cast?'cast':'idle';
  const label=cast?'收线':'抛线',detail=cast?'游标进入亮区时按 E 或空格 · Esc 收竿':'停船后抛线，抓准咬钩时机。';
  if(fishLabel.textContent!==label)fishLabel.textContent=label;
  if(el('fishing-detail').textContent!==detail)el('fishing-detail').textContent=detail;
  if(!cast)return;
  fishTrack.style.setProperty('--bite-left',cast.left*100+'%');
  fishTrack.style.setProperty('--bite-width',(cast.right-cast.left)*100+'%');
  fishTrack.style.setProperty('--cast-progress',cast.peek*100+'%');
  fishTrack.dataset.ready=String(cast.peek>=cast.left&&cast.peek<=cast.right);
}

function triggerCompanionSkill():void{
 const outcome=castBeastSkill(w,pointer?view.world(pointer.x,pointer.y):undefined);
 finishAction(outcome.issue,outcome.label+(outcome.hit?' · 命中 '+outcome.hit+' 个目标':'')+(outcome.leveled?' · 伙伴升级！':''),'hit');
}
const companionButton=el<HTMLButtonElement>('companion-skill');
const companionImage=companionButton.querySelector('img')!,companionLabel=companionButton.querySelector('span')!,companionTimer=companionButton.querySelector('output')!;
companionButton.onclick=()=>{if(!chart.open()&&panel.hidden&&locker.hidden&&!beasts.open()&&!industry.stationOpen()&&!industry.catalogOpen()&&!skyEvents.open())triggerCompanionSkill();};
function paintCompanionAbility(hide:boolean):void{
 const s=companionSkillStatus(w);companionButton.hidden=hide||!s;
 if(!s)return;
 const icon=iconPath(s.wait?'skill-cooldown':'skill-'+s.companion.defId.replaceAll('_','-'));
 if(icon&&companionImage.getAttribute('src')!==icon)companionImage.src=icon;
 if(companionLabel.textContent!==s.skill.name)companionLabel.textContent=s.skill.name;
 const timer=s.wait?Math.ceil(s.wait/TICK_RATE)+'s':s.near?'就绪':'未就位';
 if(companionTimer.textContent!==timer)companionTimer.textContent=timer;
 companionButton.disabled=!!s.wait||!s.near;
 companionButton.dataset.ready=String(!s.wait&&s.near);
}
function finishAction(issue:string|null,success:string,event?:'craft'|'undo'|'dismantle'|'place'|'hit'|'door'):void{
  tell(issue??success);
  if(issue)return;
  if(event)audio.play(event);
  void saveNow();
}
type PrimaryInteraction={kind:'expedition'|'trader'|'fishing'|'feed'|'storage'|'beasts'|'close-storage'|'close-station'|'close-beasts'|'none'}|
  {kind:'station';id:string;label:string}|{kind:'door';id:string;open:boolean}|{kind:'pet';id:string};
function primaryInteraction():PrimaryInteraction{
  if(medals.open()||!latteCare.hidden)return {kind:'none'};
  if(beasts.open())return {kind:'close-beasts'};
  if(industry.stationOpen())return {kind:'close-station'};
  if(!locker.hidden)return {kind:'close-storage'};
  if(chart.open()||finale.arena()||skyEvents.open())return {kind:'none'};
  const here=expedition.area(),travel=expedition.keyAction();
  if(here==='island'){
    const wild=beasts.nearby();
    if(travel!=='cave-enter'&&travel!=='guardian-loot'&&wild&&(wild.stunnedTicks>0||wild.hp<=wild.maxHp*.35||(travel!=='landmark'&&travel!=='forage'&&travel!=='quarry'&&!nearestIslandNode(w,1.8))))return {kind:'feed'};
  }
  if(fishingPanel(w))return {kind:'fishing'};
  if(panel.hidden&&!industry.catalogOpen()&&couldMoorTrader(w))return {kind:'trader'};
  if(travel&&travel!=='helm')return {kind:'expedition'};
  if(here!=='ark')return {kind:'none'};
  const door=nearestManualDoor(w),box=nearestStorage(w),station=nearestIndustry(w),animal=nearestBeastFacility(w);
  if(door){
    const {x,y}=doorCenter(door),dist=Math.hypot(x-w.player.x,y-w.player.y);
    const others=[box,station,animal].filter(b=>b!==undefined);
    if(others.every(b=>dist<=Math.hypot(b.gx+.5-w.player.x,b.gy+.5-w.player.y)+.24))
      return {kind:'door',id:door.id,open:doorOpen(door)};
  }
  const fish=panel.hidden&&!industry.catalogOpen()?nearFishing(w):undefined;
  if(fish){
    const distance=Math.hypot(fish.gx+.50-w.player.x,fish.gy+.72-w.player.y);
    if([box,station,animal].filter(v=>v!==undefined).every(v=>distance<=industryDistance(w,v)+.16)&&
      (travel!=='helm'||distance+.12<Math.hypot(helmPoint(w).x-w.player.x,helmPoint(w).y-w.player.y)))return {kind:'fishing'};
  }
  // A relocated helm can share an enclosed room with furniture. Preserve E
  // at the helm itself, but let nearer machinery take priority when the
  // player is standing at its interaction boundary rather than at the wheel.
  if(travel==='helm'){
    const helm=helmPoint(w),dist=Math.hypot(w.player.x-helm.x,w.player.y-helm.y);
    if(!station||dist<=Math.max(.55,industryDistance(w,station)+.28))return {kind:'expedition'};
  }
  const friend=panel.hidden&&!industry.catalogOpen()?nearBondBeast(w):undefined;
  if(friend){
    const dist=Math.hypot(friend.x-w.player.x,friend.y-w.player.y);
    if([box,station,animal].filter(v=>v!==undefined).every(v=>industryDistance(w,v)>dist+.35))
      return {kind:'pet',id:friend.id};
  }
  if(animal&&(!box||industryDistance(w,animal)<industryDistance(w,box))&&
    (!station||industryDistance(w,animal)<industryDistance(w,station)))return {kind:'beasts'};
  if(station&&(!box||industryDistance(w,station)<industryDistance(w,box)))
    return {kind:'station',id:station.id,label:buildDefinitions[station.defId as BuildKind]?.name??'加工站'};
  return {kind:box?'storage':'none'};
}
function useNearby():void{
  const action=primaryInteraction();
  switch(action.kind){
    case 'close-beasts':toggleBeastRoster(false);break;
    case 'close-station':industry.showStation(null);break;
    case 'close-storage':toggleStorage(false);break;
    case 'feed':beasts.tame();break;
    case 'expedition':expedition.use();break;
    case 'fishing':triggerFishing();break;
    case 'trader':skyEvents.show();break;
    case 'pet':{
      const friend=w.beasts.find(b=>b.id===action.id);
      finishAction(petBond(w,action.id),'抚摸了'+(friend?.name??'云兽')+'，羁绊提升。','place');break;
    }
    case 'beasts':toggleBeastRoster(true);break;
    case 'door':finishAction(operateWindDoor(w,action.id),action.open?'防风门已关上。':'防风门已打开。','door');break;
    case 'station':openIndustry(action.id);break;
    case 'storage':toggleStorage(true);break;
  }
}
function openIndustry(id:string):void{
  closeOtherPanels('industry');cancelCharge(w);keys.clear();industry.showStation(id);
}
function closeOtherPanels(except:'bag'|'locker'|'catalog'|'industry'|'beasts'|'latte'|'audio'|'medals'):void{
  cancelFishing(w);skyEvents.close();
  if(except!=='latte')showLatte(false);
  if(except!=='medals')medals.show(false);
  if(except!=='audio')showAudio(false);
  if(except!=='bag')toggleBag(false);
  if(except!=='locker')locker.hidden=true;
  if(except!=='catalog')industry.showCatalog(false);
  if(except!=='industry')industry.showStation(null);
  if(except!=='beasts')beasts.show(false);
}
function toggleCatalog(show=!industry.catalogOpen()):void{
  if(show){closeOtherPanels('catalog');cancelCharge(w);keys.clear();}
  industry.showCatalog(show);
}
function updateMute():void{
  const button=el('audio-toggle'),muted=audio.isMuted();
  button.setAttribute('aria-pressed',String(muted));
  button.lastChild!.textContent=muted?' 音效关':' 音效开';
}
function toggleMute():void{audio.setMuted(!audio.isMuted());updateMute();}
updateMute();
el('audio-toggle').onclick=toggleMute;
el('build-catalog-toggle').onclick=()=>toggleCatalog();

function itemLabel(label:HTMLElement,itemId:string):void {
  const path=toolUi.iconFor(itemId)??iconPath(itemId.replaceAll('_','-'))??iconPath(itemIcons[itemId]??'');
  if(!path)return;
  const icon=document.createElement('img');icon.alt='';icon.src=path;
  label.classList.add('item-name');label.prepend(icon);
}
function setVital(i:number,n:number,max:number):void {
  const [meter,output]=vitals[i];const display=String(Math.ceil(n));
  if(meter.max!==max)meter.max=max;
  if(meter.value!==n)meter.value=n;
  if(output.textContent!==display)output.textContent=display;
}
function updateToolbar():void {
  const signature=JSON.stringify(w.player.inventory);
  if(signature===toolbarSignature)return;
  toolbarSignature=signature;
  const wood=countItem(w,'driftwood');
  const hook=equippedGrapple(w), reinforced=hook===FROST_GRAPPLE;
  const hookButton=el('hook');
  hookButton.querySelector('img')!.src=iconPath(reinforced?'frost-grapple-hook':'hook')!;
  hookButton.querySelector('span')!.textContent=reinforced?'强化抓钩':'抓钩';
  hookButton.setAttribute('aria-label',reinforced?'霜铁强化抓钩':'抓钩');
  hookButton.title=reinforced?'霜铁强化抓钩 · 最远 '+grappleRange(1,true).toFixed(2)+' 格，能抓重型货箱':'云海抓钩 · 最远 '+grappleRange(1)+' 格';
  const count=[hook?1:0,Math.floor(wood/2),countItem(w,'torch_item'),Math.floor(wood/3),w.player.inventory.filter(Boolean).length+'/18'];
  count.forEach((n,i)=>toolbar[i].textContent=String(n));
}

function runShortcut(a:Command,source:'key'|'click'):void{
  if(incapacitated(w)||rolling(w)||chart.open()||finale.blocking()||finale.open()||fishingPanel(w))return;
  // Keep the original click-to-build workflow usable while crafting in
  // the visible bag. Numeric shortcuts remain inactive in all panels.
  if(!panel.hidden&&!(source==='click'&&(a.kind==='building'||a.kind==='hook')))return;
  if(!locker.hidden||industry.stationOpen()||industry.catalogOpen()||beasts.open())return;
  switch(a.kind){
    case 'building':choose(a.id as BuildKind);break;
    case 'hook':choose('hook');break;
    case 'weapon':if(a.ready)activateWeapon(a.id);else tell('背包里没有可用的'+a.name+'。');break;
    case 'meal':if(isMeal(a.id))consumeMeal(a.id);break;
    case 'tool':
      if(holdTool(w,a.id)){choose('tool');tell('手持：'+a.name);void saveNow();}
      else tell('背包里没有可用的'+a.name+'。');
      break;
  }
}
function activateWeapon(id:string):void{
  const issue=chooseWeapon(w,id);
  if(issue){tell(issue);return;}
  toggleBag(false);choose('weapon');tell('已握持：'+itemNames.get(id));void saveNow();
}
function lowerWeapon():void{
  const issue=chooseWeapon(w,null);
  if(issue){tell(issue);return;}
  choose('hook');tell('武器已卸下，可存入储物箱。');fillBag();void saveNow();
}
function toggleWeapon():void{
  if(mode==='weapon'){choose('hook');return;}
  const id=w.player.weapon??w.player.inventory.find(v=>v&&weaponById.has(v.itemId))?.itemId;
  if(id)activateWeapon(id);else tell('先在背包制作武器。');
}

function toast(text:string):void {
  if(text&&action.textContent!==text)action.textContent=text;
  const shown=String(Boolean(text));
  if(action.dataset.shown!==shown)action.dataset.shown=shown;
}
function tell(text:string):void { message=text;messageUntil=performance.now()+2520;toast(text); }
function choose(next:Mode):void {
  cancelCharge(w);
  mode=next;
  for(const [k,b] of Object.entries(controls)) b?.setAttribute('aria-pressed',String(k===mode));
  canvas.dataset.mode=mode;industry.closeTip();
}
function toggleBag(show=panel.hidden):void {
  if(show)closeOtherPanels('bag');
  panel.hidden=!show;el('bag').setAttribute('aria-expanded',String(show));
  if(show){ cancelCharge(w); fillBag(); }else quickbar.closeEditor();
}
function toggleStorage(show=locker.hidden):void {
  if(show&&!nearbyStorage()){tell('走到甲板上的储物箱旁，再按 E。');return;}
  if(show){closeOtherPanels('locker');cancelCharge(w);keys.clear();fillLocker();}
  locker.hidden=!show;
}
function nearbyStorage():boolean { return !!nearestStorage(w); }
function fillLocker():void {
  const stash=storageContents(w);
  const signature=JSON.stringify([stash,w.player.inventory]);
  if(signature===lockerSignature)return;
  lockerSignature=signature;
  el('storage-count').textContent=stash.length+'/'+STORAGE_SLOTS;
  const drawList=(target:string, entries:Iterable<[string,number]>, direction:'deposit'|'withdraw')=>{
    const nodes=Array.from(entries,([itemId,count])=>{
      const li=document.createElement('li'),label=document.createElement('span'),button=document.createElement('button');
      const name=itemNames.get(itemId)??itemId;
      label.textContent=name+' ×'+count;label.className='numbers';itemLabel(label,itemId);
      button.type='button';button.textContent=direction==='deposit'?'存入 1':'取出 1';
      button.setAttribute('aria-label',(direction==='deposit'?'存入 ':'取出 ')+name);
      button.onclick=()=>{
        const issue=transferStorage(w,itemId,direction);
        tell(issue??(direction==='deposit'?'已存入：':'已取回：')+name+' ×1');
        if(!issue){fillLocker();void saveNow();}
      };
      li.append(label,button);
      return li;
    });
    if(nodes.length===0){
      const empty=document.createElement('li');empty.textContent=direction==='withdraw'?'箱内空着':'没有可存物品';nodes.push(empty);
    }
    el(target).replaceChildren(...nodes);
  };
  const carried=new Map<string,number>();
  for(const s of w.player.inventory)if(s&&!isGrappleItem(s.itemId))carried.set(s.itemId,(carried.get(s.itemId)??0)+s.count);
  drawList('storage-stacks',stash.map(s=>[s.itemId,s.count]),'withdraw');
  drawList('storage-deposit',carried,'deposit');
}
function fillBag():void {
  const signature=JSON.stringify([w.player.inventory,w.player.diet.quick,w.player.gear,w.player.weapon]);
  if(signature===stackSignature)return;
  stackSignature=signature;
  const entries=w.player.inventory.filter(s=>s!==null).map(s=>{
    const li=document.createElement('li'), name=document.createElement('span'), count=document.createElement('strong');
    quickbar.drag(li,s.itemId);
    name.textContent=itemNames.get(s.itemId) ?? s.itemId;count.textContent='×'+s.count;count.className='numbers';itemLabel(name,s.itemId);
    li.append(name,count);
    if(isMeal(s.itemId)){
      const id=s.itemId,actions=document.createElement('div'),eat=document.createElement('button'),pin=document.createElement('button');
      actions.className='meal-actions';eat.type=pin.type='button';
      eat.textContent='食用';eat.dataset.eatMeal=id;eat.setAttribute('aria-label','食用'+itemNames.get(id));
      eat.onclick=()=>consumeMeal(id);
      pin.textContent=w.player.diet.quick===id?'H 已设':'设为 H';
      pin.setAttribute('aria-pressed',String(w.player.diet.quick===id));
      pin.setAttribute('aria-label','设为快捷食物：'+itemNames.get(id));
      pin.onclick=()=>{w.player.diet.quick=id;fillBag();void saveNow();};
      actions.append(eat,pin);li.append(actions);
    }else if(s.itemId===FISH_CHEST){
      const open=document.createElement('button');open.type='button';open.textContent='开宝匣';
      open.dataset.fishTreasure='true';open.setAttribute('aria-label','打开稀有漂流宝匣');
      open.onclick=()=>{finishAction(openFishChest(w),'打开宝匣，获得冻铁、缆绳与冰晶。','craft');fillBag();};li.append(open);
    }
    return li;
  });
  el('stacks').replaceChildren(...entries);
  const hook=equippedGrapple(w);
  el<HTMLButtonElement>('craft-grapple').disabled=!!hook;
  el<HTMLButtonElement>('craft-frost-grapple').disabled=hook!== 'grapple_hook';
  gearUi.update();weaponUi.update();
}
const foodShortcut=el<HTMLButtonElement>('quick-meal'),buff=el('meal-buff');
const buffBar=el('status-buffs');
const buffs=[...buffBar.querySelectorAll<HTMLElement>('[data-buff]')];
['warm-wind-coat','solar-ark','pocket-hand-warmer'].forEach((id,i)=>buffs[i].querySelector('img')!.src=iconPath(id)!);
buffs[0].title='防寒装备减缓失温';
buffs[1].title='救援苏醒后的短暂免伤';
buffs[2].title='暖区内能快速回温';
function paintBuffHud(local:number,shield:number):void{
  const comfort=roomComfort(w);
  const active=[gearModifiers(w).cold>0,shield>0,(comfort>0||local>=15)&&!incapacitated(w)];
  const label=buffs[2].querySelector('span')!,tag=comfort?'舒适 Lv.'+comfort:'舒适';
  if(label.textContent!==tag)label.textContent=tag;
  buffs.forEach((b,i)=>{if(b.hidden===active[i])b.hidden=!active[i];});
  const hide=active.every(s=>!s);if(buffBar.hidden!==hide)buffBar.hidden=hide;
  if(shield){
    const t=Math.ceil(shield/TICK_RATE)+'s',node=buffs[1].querySelector('output')!;
    if(node.textContent!==t)node.textContent=t;
  }
}
let shownMeal:MealId|null=null, shownMealCount=-1, shownBuff:MealId|null=null;
function consumeMeal(id=quickMeal(w)):void{
  if(!id){tell('背包里没有可食用的熟食。');return;}
  const issue=eatMeal(w,id);
  finishAction(issue,'吃下了'+itemNames.get(id)+'，回饱、回温、回血。','craft');
  if(!panel.hidden)fillBag();
}
foodShortcut.onclick=()=>consumeMeal();
function updateFoodHud():void{
  const id=quickMeal(w),amount=id?countItem(w,id):0;
  if(id!==shownMeal||amount!==shownMealCount){
    shownMeal=id;shownMealCount=amount;foodShortcut.hidden=!id;
    if(id){
      foodShortcut.querySelector('img')!.src=iconPath(id.replaceAll('_','-'))!;
      foodShortcut.querySelector('span')!.textContent=itemNames.get(id)!;
      foodShortcut.querySelector('output')!.textContent='×'+amount;
      foodShortcut.setAttribute('aria-label','快捷食用'+itemNames.get(id));
    }
  }
  const seconds=Math.ceil(mealRemaining(w)/TICK_RATE),last=w.player.diet.last;
  buff.hidden=!seconds;
  if(seconds&&last){
    if(last!==shownBuff){shownBuff=last;buff.querySelector('img')!.src=iconPath(last.replaceAll('_','-'))!;}
    const output=buff.querySelector('output')!,value=seconds+' 秒';
    if(output.textContent!==value)output.textContent=value;
  }
}
function saveNow(duringSwitch=false):Promise<void> {
  if(benchmarkMode||!db||!active||recovering||saveConflict||switching&&!duringSwitch||unreadableSlots.has(currentSlot))return Promise.resolve();
  const archive=db,snapshot=structuredClone(w),slot=currentSlot,untouched=provisional,revision=++saveRevision;
  if(save.dataset.saved==='true')save.dataset.saved='false';
  saveQueue=saveQueue.then(async()=>{
   if(saveConflict)return;
   try{
    const before=saveVersion;
    saveVersion=await storeWorld(archive,snapshot,slot,untouched,before);
    if(confirmSlot===slot&&confirmVersion===before)confirmVersion=saveVersion;
    if(revision===saveRevision)showSaved();
   }catch(error){
    if(error instanceof SaveConflict||revision===saveRevision)showSaveError(error);
   }
  });
  return saveQueue;
}
function safeWorld(next:WorldState):void {
  closeTitle();resetPerf();medals.show(false);journal.reset();finale.reset();view.juice.reset();cancelFishing(w);skyEvents.close();
  expedition.cancel();chart.hide(false);beasts.show(false);beasts.resetTarget();showLatte(false);showAudio(false);w=next;toggleStorage(false);industry.showStation(null);industry.showCatalog(false);lockerSignature='';cancelCharge(w);
  caught=null;keys.clear();messageUntil=0;message='';stackSignature='';
  if(mode==='weapon'&&!w.player.weapon||mode==='tool'&&!heldTool(w))choose('hook');
  view.position(w);fillBag();
}
function ghostAt(): Ghost|null {
  if(mode==='hook'||mode==='weapon'||mode==='tool'||!pointer||expedition.area()!=='ark')return null;
  const at=view.world(pointer.x,pointer.y), x=Math.floor(at.x), y=Math.floor(at.y);
  const targeted=mode==='dismantle'?(utilityAt(w,x,y,'wall_lamp')??buildingAt(w,x,y)??utilityAt(w,x,y)):null;
  const issue=mode==='dismantle'?dismantleIssue(w,x,y):buildIssue(w,mode,x,y);
  const defId=mode==='dismantle'?(targeted?.defId??'wood_deck'):mode;
  const label=issue??(mode==='wood_deck'?'吸附就绪 · 浮木板 ×2':mode==='torch_post'?'放置就绪 · 防风火把 ×1':
    mode==='wind_wall'?'挡风墙 · 浮木板 ×3':mode==='dismantle'?'点击拆除 · 4 秒内可撤销':
    `${buildDefinitions[mode].name} · ${itemList(buildCosts[mode])}`);
  note.hidden=false;if(note.textContent!==label)note.textContent=label;
  const valid=String(!issue);if(note.dataset.valid!==valid)note.dataset.valid=valid;
  return {x:targeted?.gx??x,y:targeted?.gy??y,ok:!issue&&mode!=='dismantle',defId};
}
for(const [k,b] of Object.entries(controls))b?.addEventListener('click',()=>{
  if(b.hasAttribute('data-quick-slot'))return;
  if(industry.catalogOpen())toggleCatalog(false);
  choose(k===mode&&k==='dismantle'?'hook':k as Mode);
});

function warmthAction(kind:'fuel'|'upgrade'|'drop'|'pickup'):void {
  const reason=kind==='fuel'?addFuel(w):kind==='upgrade'?upgradeHearth(w):
    kind==='drop'?(dropSupply(w)?null:'背包里没有浮木板。'):(manuallyRecover(w)?null:'附近没有可捡的掉落物。');
  const result={fuel:'已给余烬主炉添柴。',upgrade:primaryHearth(w)?.level===3?'硫磺高压炉升阶完成：暖圈扩大，浮力 +24。':'主炉升至 Lv.2，拿铁会捡拾暖区的掉落物。',drop:'放下了浮木板 ×1，可按 F 拾回。',pickup:'已捡回地上的物品。'};
  tell(reason??result[kind]);if(!reason){if(kind==='fuel')audio.play('fuel');void saveNow();}
}
el('fuel-hearth').onclick=()=>warmthAction('fuel');
el('bag-sort').onclick=()=>{const changed=sortInventory(w);fillBag();if(changed){tell('背包已按分类整理完毕。');void saveNow();}else tell('背包已经很整齐了。');};
el('storage-quick-stack').onclick=()=>{const r=quickStackStorage(w);if(r.error)tell(r.error);else{fillLocker();fillBag();tell(`已一键存入同类物品 ×${r.moved}。`);audio.play('place');void saveNow();}};
for(const tab of document.querySelectorAll<HTMLButtonElement>('#bag-tabs [data-bag-tab]')){
  tab.onclick=()=>{
    const v=tab.dataset.bagTab??'all';
    panel.dataset.bagTab=v;
    for(const other of document.querySelectorAll<HTMLButtonElement>('#bag-tabs [data-bag-tab]'))
      other.setAttribute('aria-pressed',String(other===tab));
  };
}
el('upgrade-hearth').onclick=()=>warmthAction('upgrade');
el('bag').onclick=()=>toggleBag();
el('close').onclick=()=>toggleBag(false);
el('storage-close').onclick=()=>toggleStorage(false);
el('craft-torch').onclick=()=>{
  if(craftTorch(w))finishAction(null,'手制完成：防风火把 ×2','craft');
  else tell('材料不足，或背包没有空位。');
  fillBag();
};
el('grapple-basic-cost').textContent=itemList(grappleRecipes[0].inputs);
el('grapple-frost-cost').textContent=itemList(grappleRecipes[1].inputs);
for(const [id,tier] of [['craft-grapple',1],['craft-frost-grapple',2]] as const){
  el(id).onclick=()=>{
    finishAction(craftGrapple(w,tier),tier===1?'手制完成：云海抓钩。':'抓钩已强化：更远、更快，可抓重型货箱。','craft');
    fillBag();
  };
}
el('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([serializeWorld(w)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='frost-ark-save.json';a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1500);
};
let importRequest=0;
let pickerTarget:{slot:Slot;world:WorldState}|null=null;
el('import').onclick=()=>{
  if(!active||recovering||switching)return;
  if(saveConflict){tell('此槽已被另一页面更新，请先导出本页进度或切换存档。');return;}
  const slot=currentSlot,world=w;
  const target=db?'当前存档槽 '+slot:'当前航程（本地存档不可用）';
  if(!window.confirm('导入 JSON 将替换'+target+'的进度。\n\n如果要保留当前进度，请取消并先导出 JSON，或开启另一个存档槽。\n\n继续选择文件？'))return;
  pickerTarget={slot,world};
  ++importRequest;
  input.click();
};
input.oncancel=()=>{pickerTarget=null;};
input.onchange=async()=>{
  const file=input.files?.[0];
  const target=pickerTarget;pickerTarget=null;
  input.value='';
  if(!file||!active)return;
  if(recovering||switching||target&&(target.slot!==currentSlot||target.world!==w)){
    tell('航程已切换，导入已取消，未覆盖存档。');return;
  }
  const request=++importRequest,sourceSlot=currentSlot,sourceWorld=w;
  // A new selection must replace the previous import result before its async read/write.
  tell('正在导入 JSON 存档…');
  const canceled=()=>{
    if(request!==importRequest)return true;
    if(switching||recovering||currentSlot!==sourceSlot||w!==sourceWorld){
      tell('航程已切换，导入已取消，未覆盖存档。');
      return true;
    }
    return false;
  };
  let next:WorldState;
  try{
    if(file.size>2_000_000)throw new Error('文件大于 2 MB');
    const raw=await file.text();
    if(canceled())return;
    next=deserializeWorld(raw);
  }catch(e){
    if(!canceled())tell('导入失败：'+(e instanceof Error?e.message:'文件无法读取'));
    return;
  }
  if(!db){provisional=false;safeWorld(next);tell('已载入 JSON 存档，但本地存档不可用。');return;}
  if(saveConflict){tell('此槽已被另一页面更新，请先导出本页进度或切换存档。');return;}
  switching=true;keys.clear();
  try{
   await saveQueue;
   if(saveConflict)return;
   saveVersion=await storeWorld(db,next,sourceSlot,false,saveVersion);
   provisional=false;safeWorld(next);showSaved();tell('已载入 JSON 存档。');
  }catch(error){showSaveError(error);}
  finally{switching=false;}
};
addEventListener('resize',()=>view.resize(w));
addEventListener('blur',()=>{keys.clear();cancelFishing(w);cancelCharge(w);expedition.cancel();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){ keys.clear();cancelCharge(w);if(!provisional)void saveNow(); }
});
addEventListener('pointerdown',e=>{audio.unlock();if(!(e.target instanceof Node)||!titlePanel.contains(e.target))defaultVoyage();});
addEventListener('wheel',e=>{
 if(!provisional||titlePanel.hidden||e.ctrlKey||e.metaKey)return;
 const target=e.target;
 if(target instanceof HTMLElement&&target.closest('input,select'))return;
 defaultVoyage();
 // The title is not a scroll view. A first zoom aimed over its static
 // background enters the default voyage and retains that same zoom input.
 if(target!==canvas){e.preventDefault();view.zoom(e.deltaY);}
},{capture:true,passive:false});
document.addEventListener('click',e=>{
  if(incapacitated(w)||recovering&&(!(e.target instanceof Node)||!titlePanel.contains(e.target))){
    e.preventDefault();e.stopImmediatePropagation();
  }
},true);
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(switching)return;
  if(!titlePanel.hidden){
    if(e.key==='Escape'){e.preventDefault();if(recovering)return;if(provisional)defaultVoyage();else closeTitle(true);return;}
    if(e.target instanceof Node&&titlePanel.contains(e.target))return;
    if(provisional)defaultVoyage();else return;
  }
  if(e.ctrlKey||e.metaKey||e.altKey||e.target===input)return;
  // Settings controls keep their native keys; gameplay shortcuts stay behind the panel.
  if(!mixPanel.hidden){
    if(!e.repeat&&(k==='escape'||k==='k')){
      e.preventDefault();expedition.cancel();industry.closeTip();showAudio(false);
    }else if(!e.repeat&&k==='m')toggleMute();
    else if((e.code==='Space'||k==='enter')&&e.target!==el('audio-mix-toggle')&&
      !(e.target instanceof Node&&mixPanel.contains(e.target)))e.preventDefault();
    return;
  }
  if((e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement&&e.target.type==='text')&&k!=='escape')return;
  if(paused){if(!e.repeat&&(k==='escape'||k==='p')){e.preventDefault();setPaused(false);}return;}
  if(finale.blocking()||incapacitated(w))return;
  if(skyEvents.open()){
    if(!e.repeat&&k==='escape'){e.preventDefault();skyEvents.close();}
    else if(!e.repeat&&k==='m')toggleMute();
    return;
  }
  if(finale.open()){
    if(!e.repeat&&(k==='j'||k==='escape')){e.preventDefault();finale.showCodex(false);}
    if(!e.repeat&&k==='m')toggleMute();
    return;
  }
  if(!chart.open()&&k==='j'&&!e.repeat){e.preventDefault();finale.toggle();return;}
  if(!rolling(w)&&!chart.open()&&k==='f'&&!e.repeat&&finale.strikeWhale()){e.preventDefault();return;}
  audio.unlock();
  if(chart.open()){
    if(!e.repeat&&(k==='escape'||k==='n')){e.preventDefault();toggleChart(false);}
    else if(!e.repeat&&k==='m')toggleMute();
    return;
  }
  if(fishingPanel(w)&&!e.repeat&&(k==='e'||k==='escape'||e.code==='Space')){
    e.preventDefault();
    if(k==='escape'){cancelFishing(w);tell('鱼线已收回。');}
    else triggerFishing();
    return;
  }
  if(e.code==='Space'&&panel.hidden&&locker.hidden&&!industry.catalogOpen()&&!industry.stationOpen()&&!beasts.open()){
    e.preventDefault();
    if(e.repeat)return;
    const issue=startRoll(w,{x:Number(keys.has('d'))-Number(keys.has('a')),y:Number(keys.has('s'))-Number(keys.has('w'))});
    if(issue)tell(issue);else {expedition.cancel();void saveNow();}
    return;
  }
  if(k==='shift'){keys.add(k);return;}
  if('wasd'.split('').includes(k)){keys.add(k);e.preventDefault();return;}
  if(e.repeat)return;
  if(k==='escape'){
    expedition.cancel();industry.closeTip();
    if(paused){setPaused(false);return;}
    if(medals.open())medals.show(false);
    else if(!latteCare.hidden)showLatte(false);
    else if(beasts.open()){if(!beasts.closeRename())toggleBeastRoster(false);}
    else if(industry.stationOpen())industry.showStation(null);
    else if(industry.catalogOpen())toggleCatalog(false);
    else if(!locker.hidden)toggleStorage(false);
    else if(!panel.hidden){if(!quickbar.closeEditor())toggleBag(false);}
    // Foreground panels become visible before the next HUD paint covers the journal.
    else if(journal.open())journal.close();
    else if(mode!=='hook')choose('hook');
    else if(!beasts.clearTarget())cancelCharge(w);
  } else if(k==='e')useNearby();
  else if((k==='c'||k==='p')&&latteCare.hidden&&panel.hidden&&locker.hidden&&!industry.stationOpen()&&!industry.catalogOpen()&&!beasts.open()){
    if(finale.seaAction(k==='c'?'volley':'repair'))e.preventDefault();
    else if(k==='p'){e.preventDefault();setPaused(!paused);}
  }
  else if(k==='n'){e.preventDefault();toggleChart();}
  else if(k==='b')toggleCatalog();
  else if(k==='v')toggleBeastRoster();
  else if(k==='y')radar.toggle();
  else if(k==='x'){toggleCatalog(false);choose(mode==='dismantle'?'hook':'dismantle');}
  else if(k==='z')industry.undoAction();
  else if(k==='m')toggleMute();
  else if(k==='o'){e.preventDefault();medals.toggle();}
  else if(k==='l'){e.preventDefault();journal.toggle();}
  else if(k==='k'){e.preventDefault();showAudio(mixPanel.hidden);}
  else if(k==='q')choose('hook');
  else if(k==='t')toggleWeapon();
  else if(/^[1-9]$/.test(k)){e.preventDefault();quickbar.run(Number(k)-1);}
  else if(k==='r')warmthAction('fuel');
  else if(k==='u')warmthAction('upgrade');
  else if(k==='g'){
    if(e.shiftKey||!companionSkillStatus(w))warmthAction('drop');
    else if(panel.hidden&&locker.hidden&&!beasts.open()&&!industry.stationOpen()&&!industry.catalogOpen())triggerCompanionSkill();
  }
  else if(k==='h'){e.preventDefault();consumeMeal();}
  else if(k==='f'&&!rolling(w)){
    if(activeCave(w)){
      if(panel.hidden&&locker.hidden&&!industry.stationOpen()&&!industry.catalogOpen()&&!beasts.open())
        finishAction(caveMelee(w),'击中冰窟守卫。','hit');
    }else if(!m5Ui.strike())warmthAction('pickup');
  }
  else if(k==='i'){ e.preventDefault();toggleBag(); }
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
const dragBuildable=new Set(['wood_deck','iron_deck','wind_wall','warm_wall','heat_pipe','insulated_floor','ice_barricade','steam_chute','torch_post']);
let dragOp:{mode:string;last:string}|null=null;
const stopDrag=()=>{dragOp=null;};
canvas.addEventListener('pointermove',e=>{
  pointer={x:e.clientX,y:e.clientY};
  const at=view.world(e.clientX,e.clientY-(e.pointerType==='touch'&&mode==='hook'?42:0));
  aim(w,at);
  if(!dragOp||!(e.buttons&1)||dragOp.mode!==mode||incapacitated(w)||rolling(w)){dragOp=null;return;}
  const tx=Math.floor(at.x),ty=Math.floor(at.y),key=tx+':'+ty;
  if(key===dragOp.last)return;
  dragOp.last=key;
  if(mode==='dismantle'){
    const issue=dismantle(w,tx,ty);
    if(!issue){audio.play('dismantle');void saveNow();}
  } else if(dragBuildable.has(mode)){
    const kind=mode as BuildKind;
    if(!buildIssue(w,kind,tx,ty)&&build(w,kind,tx,ty)){audio.play('place');void saveNow();}
  }
});
canvas.addEventListener('pointerleave',()=>{pointer=null;stopDrag();});
addEventListener('blur',stopDrag);
canvas.addEventListener('pointerdown',e=>{
  if(!active||switching||paused||medals.open()||!titlePanel.hidden&&!provisional||!mixPanel.hidden||!latteCare.hidden||incapacitated(w)||rolling(w)||skyEvents.open()||fishingPanel(w)||chart.open()||finale.open()||finale.blocking())return;
  if(e.button===2){
    if(w.player.grapple.charging)cancelCharge(w);
    else if(mode!=='hook')choose('hook');
    return;
  }
  if(e.button!==0)return;
  pointer={x:e.clientX,y:e.clientY};
  const at=view.world(e.clientX,e.clientY);
  const x=Math.floor(at.x),y=Math.floor(at.y);
  if(mode==='weapon'){
    if(finale.strikeWhale())return;
    const issue=triggerWeapon(w,at);
    if(issue)tell(issue);else{audio.play('hit');void saveNow();}
    return;
  }
  if((mode==='hook'||mode==='tool')&&expedition.area()==='island'&&panel.hidden&&!beasts.open()&&beasts.lockAt(at))return;
  if((mode==='hook'||mode==='tool'||expedition.area()!=='ark')&&expedition.pointer(at))return;
  if(mode==='tool')return;
  if(mode==='hook'){
    const hit=buildingAt(w,x,y);
    if(hit&&hit.id===nearestStorage(w)?.id){toggleStorage();return;}
    if(hit&&industryPanel(w,hit.id)){openIndustry(hit.id);return;}
    if(hit&&['beast_den','feed_trough','incubator'].includes(hit.defId)&&industryDistance(w,hit)<=1.4){toggleBeastRoster(true);return;}
    if(startCharge(w,at))canvas.setPointerCapture(e.pointerId);
  } else if(mode==='dismantle'){
    dragOp={mode,last:x+':'+y};
    finishAction(dismantle(w,x,y),'已拆除。按住拖动可连续拆除（4 秒内可撤销）。','dismantle');
  } else {
    const kind=mode, issue=buildIssue(w,kind,x,y);
    if(dragBuildable.has(kind))dragOp={mode:kind,last:x+':'+y};
    if(!issue&&build(w,kind,x,y)){
      const text=kind==='wood_deck'?'甲板已拼接，可以走上去。':kind==='torch_post'?'防风火把已点亮。':
        kind==='wind_wall'?'挡风墙已放好，附近热量散得更慢。':`${buildDefinitions[kind].name}已放好。`;
      finishAction(null,text,'place');
    } else tell(issue??'这里不能施工。');
  }
});
canvas.addEventListener('pointerup',e=>{
  stopDrag();
  if(e.button!==0)return;
  const charged=w.player.grapple.charging;aim(w,view.world(e.clientX,e.clientY-(e.pointerType==='touch'&&mode==='hook'?42:0)));fire(w);if(charged)audio.play('hook');
});
canvas.addEventListener('pointercancel',()=>{stopDrag();cancelCharge(w);});
canvas.addEventListener('contextmenu',e=>e.preventDefault());


// OPT-09: Persistent UI scale preference (auto / 100%..160%)
(()=>{
  const KEY='frost-ark-ui-scale';
  const sel=document.getElementById('ui-scale') as HTMLSelectElement|null;
  const apply=(v:string)=>{
    if(v&&v!=='auto'&&Number.isFinite(Number(v)))document.documentElement.style.setProperty('--ui-scale',v);
    else document.documentElement.style.removeProperty('--ui-scale');
  };
  let saved='auto';
  try{saved=localStorage.getItem(KEY)??'auto';}catch{}
  apply(saved);
  if(sel){
    sel.value=saved;
    sel.addEventListener('change',()=>{
      apply(sel.value);
      try{localStorage.setItem(KEY,sel.value);}catch{}
    });
  }
})();

// OPT-08: Touch thumbstick & action bindings for mobile/tablet play
const touchMove={x:0,y:0};
(()=>{
  const stick=document.getElementById('touch-stick'),knob=document.getElementById('touch-knob');
  if(!stick||!knob)return;
  let activeId:number|null=null;
  const update=(cx:number,cy:number)=>{
    const r=stick.getBoundingClientRect(),ox=r.left+r.width/2,oy=r.top+r.height/2,maxR=r.width*.38;
    const dx=cx-ox,dy=cy-oy,dist=Math.hypot(dx,dy),clamped=Math.min(dist,maxR);
    const nx=dist>6?(dx/dist)*(clamped/maxR):0,ny=dist>6?(dy/dist)*(clamped/maxR):0;
    touchMove.x=nx;touchMove.y=ny;
    knob.style.transform=`translate(${nx*maxR}px,${ny*maxR}px)`;
  };
  const reset=()=>{activeId=null;touchMove.x=0;touchMove.y=0;knob.style.transform='';};
  stick.addEventListener('pointerdown',e=>{audio.unlock();activeId=e.pointerId;stick.setPointerCapture(e.pointerId);update(e.clientX,e.clientY);});
  stick.addEventListener('pointermove',e=>{if(e.pointerId===activeId)update(e.clientX,e.clientY);});
  stick.addEventListener('pointerup',e=>{if(e.pointerId===activeId)reset();});
  stick.addEventListener('pointercancel',e=>{if(e.pointerId===activeId)reset();});
  document.getElementById('touch-interact')?.addEventListener('click',()=>{audio.unlock();useNearby();});
  document.getElementById('touch-roll')?.addEventListener('click',()=>{
    audio.unlock();
    const issue=startRoll(w,{x:touchMove.x||w.player.facing.x,y:touchMove.y||w.player.facing.y});
    if(issue)tell(issue);else{expedition.cancel();void saveNow();}
  });
  document.getElementById('touch-fuel')?.addEventListener('click',()=>{audio.unlock();const err=addFuel(w);finishAction(err,'已给余烬主炉添柴。');if(!err)audio.play('fuel');});
  document.getElementById('touch-zoom-in')?.addEventListener('click',()=>{audio.unlock();view.zoom(-120);});
  document.getElementById('touch-zoom-out')?.addEventListener('click',()=>{audio.unlock();view.zoom(120);});
  document.getElementById('touch-strike')?.addEventListener('click',()=>{
    audio.unlock();
    if(finale.strikeWhale())return;
    const tx=w.player.x+w.player.facing.x*1.6,ty=w.player.y+w.player.facing.y*1.6;
    if(w.player.weapon){const issue=triggerWeapon(w,{x:tx,y:ty});if(issue)tell(issue);else{audio.play('hit');void saveNow();}}
    else useNearby();
  });
})();


let paused=false;
const pausePanel=el('pause-panel'), pauseToggle=el<HTMLButtonElement>('pause-toggle');
function setPaused(next:boolean):void{
  paused=next;
  pausePanel.hidden=!paused;
  pauseToggle.setAttribute('aria-pressed',String(paused));
  pauseToggle.innerHTML=paused?'<kbd>P</kbd> 继续':'<kbd>P</kbd> 暂停';
  if(paused){
    keys.clear();cancelCharge(w);stopDrag();
    el('pause-summary').textContent=`槽 ${currentSlot} · Day ${w.day} · 时间与燃料已冻结，可随时保存或读档。`;
  }
}
pauseToggle.onclick=()=>{audio.unlock();if(!titlePanel.hidden)return;setPaused(!paused);};
el('pause-resume').onclick=()=>setPaused(false);
el('pause-save').onclick=()=>{
  void saveNow(true).then(()=>{
    const stamp=new Date().toLocaleTimeString('zh-CN',{hour12:false});
    el('pause-summary').textContent=`已手动保存到槽 ${currentSlot}（${stamp}）。`;
    tell(`已手动保存到存档槽 ${currentSlot}。`);
  });
};
el('pause-slots').onclick=()=>{setPaused(false);void openTitle(false);};
el('pause-settings').onclick=()=>{setPaused(false);showAudio(true);};
el('save-load-toggle').onclick=()=>{audio.unlock();setPaused(false);void openTitle(false);};
el('save-label').onclick=()=>{audio.unlock();if(!titlePanel.hidden)return;setPaused(false);void openTitle(false);};
let observeBenchmarkTick:((world:WorldState)=>void)|undefined;
function simulation():void {
  const g=w.player.grapple;
  const pending=w.latte.autoLootUnlocked&&w.sky.debris.filter(isDeckDrop).length;
  const wasDown=incapacitated(w),beastCount=w.beasts.length;
  if(mode==='weapon'&&!w.player.weapon)choose('hook');
  const priorMedals=readLife(w)?.shown.length??0;
  perfStep(()=>stepWorld(w,1,{x:Math.max(-1,Math.min(1,Number(keys.has('d'))-Number(keys.has('a'))+touchMove.x)),y:Math.max(-1,Math.min(1,Number(keys.has('s'))-Number(keys.has('w'))+touchMove.y))},keys.has('shift')&&expedition.area()==='island'?.53:1));
  observeBenchmarkTick?.(w);
  // A newly earned badge is durable as soon as the UI announces it, not
  // at the next periodic autosave. This also covers awards earned under menus.
  if((readLife(w)?.shown.length??0)>priorMedals)void saveNow();
  if(w.tick%9===0&&!rolling(w)&&(w.player.vx||w.player.vy))audio.play(expedition.area()==='ark'||expedition.area()==='gangway'?'step-wood':'step-snow');
  if(w.tick%570===0&&w.beasts.some(b=>b.hp>0&&Math.hypot(b.x-w.player.x,b.y-w.player.y)<=3))audio.play('beast');
  if(w.tick%3===0){
    const old=airlockAudio.get(w)??new Map<string,boolean>();airlockAudio.set(w,old);
    for(const door of w.ark.buildings)if(door.defId==='frost_airlock'){
      const last=old.get(door.id),open=doorOpen(door);old.set(door.id,open);
      if(last!==undefined&&last!==open&&Math.hypot(w.player.x-door.gx-.5,w.player.y-door.gy-.5)<=3.1)audio.play('door');
    }
  }
  if(w.beasts.length>beastCount&&w.beasts.at(-1)?.id.startsWith('born_')){
    tell('孵化完成！'+w.beasts.at(-1)!.name+'加入方舟。');audio.play('craft');void saveNow();
  }
  if(!wasDown&&incapacitated(w)){
    keys.clear();expedition.cancel();chart.hide(false);beasts.show(false);skyEvents.close();
    toggleStorage(false);toggleBag(false);industry.showStation(null);industry.showCatalog(false);
    caught=null;messageUntil=0;void saveNow();
  }else if(wasDown&&!incapacitated(w)){
    keys.clear();tell('已在主炉边苏醒，获得 10 秒复苏护盾。');void saveNow();
  }
  if(caught!==g.caughtDebrisId){
    if(g.caughtDebrisId){
      audio.play('hit');
      const loot=w.sky.debris.find(d=>d.id===g.caughtDebrisId)?.loot[0];
      catchLootId=loot?.itemId??'';catchName=itemNames.get(catchLootId)??'残骸';
      countAtCatch=w.player.inventory.reduce((n,s)=>n+(s?.itemId===catchLootId?s.count:0),0);
    }else if(caught){
      const total=w.player.inventory.reduce((n,s)=>n+(s?.itemId===catchLootId?s.count:0),0);
      tell(total>countAtCatch?'已回收入包：'+catchName+' ×'+(total-countAtCatch):'背包没有空位，残骸已放在甲板上。');
      void saveNow();
    }
    caught=g.caughtDebrisId;
  }
  if(pending&&w.sky.debris.filter(isDeckDrop).length<pending){tell('拿铁捡回了暖区掉落物。');void saveNow();}
  if(!locker.hidden&&!nearbyStorage())toggleStorage(false);
  if(industry.stationOpen()){
    const selected=w.ark.buildings.find(b=>b.id===industry.stationId());
    if(!selected||industryDistance(w,selected)>1.35)industry.showStation(null);
  }
  if(w.tick%90===0)void saveNow();
}
let lastDrawWorld:WorldState|null=null,lastDrawTick=-1,lastPointerRef:{x:number;y:number}|null=null,lastDrawMode='',lastDrawZoom=0;
let lastHud=-1;
function frame(now:number):void {
  collectJuice(now);
  elapsed+=Math.min(100,Math.max(0,now-Math.max(last,view.juice.freezeUntil)));last=now;
  while(now>=view.juice.freezeUntil&&elapsed>=1000/TICK_RATE){
    if(active&&!switching&&!provisional&&!recovering&&!paused&&titlePanel.hidden)simulation();
    elapsed-=1000/TICK_RATE;
    collectJuice(now);
  }
  // A slow frame can skip the entire short pause between two HUD samples.
  const hitstop=String(now<view.juice.freezeUntil);
  if(canvas.dataset.hitstop!==hitstop)canvas.dataset.hitstop=hitstop;
  if(lastHud<0||now-lastHud>=28||w!==lastDrawWorld){
  lastHud=now;
  const down=incapacitated(w), shield=rescueShield(w), rescue=el('rescue-status');
  rescue.hidden=!down&&!shield;
  rescue.dataset.phase=down?'down':'shield';
  canvas.dataset.playerState=down?'down':shield?'shield':'awake';
  const rollPhase=rolling(w)?rollGuard(w)?'guard':'recover':'ready';
  if(canvas.dataset.roll!==rollPhase)canvas.dataset.roll=rollPhase;
  if(!rescue.hidden){
    const at=w.player.rescue.startedAt??w.tick;
    const title=down?'马楠失去意识':'复苏护盾';
    const detail=down?(expedition.area()==='ark'?'拿铁正在拖你回炉边':'主炉启动应急拖回')+
      ' · '+Math.max(1,Math.ceil((RESCUE_TICKS-w.tick+at)/TICK_RATE))+' 秒':
      Math.ceil(shield/TICK_RATE)+' 秒 · 暂时免受伤害';
    if(el('rescue-title').textContent!==title)el('rescue-title').textContent=title;
    if(el('rescue-description').textContent!==detail)el('rescue-description').textContent=detail;
  }
  const g=w.player.grapple;
  const nextStats=`DAY ${w.day}　${w.ambientTemp}°C　浮力 ${w.ark.buoyancyUsed}/${w.ark.buoyancyMax}`;
  if(stats.textContent!==nextStats)stats.textContent=nextStats;
  const h=primaryHearth(w), local=Math.round(heatAt(w,w.player.x,w.player.y));
  if(now-lastAmbient>=180){
    lastAmbient=now;
    const track=whaleBattleActive(w)||w.wildEntities.some(v=>v.hp>0&&(v.kind==='boss'||v.kind==='raider')&&Math.hypot(v.x-w.player.x,v.y-w.player.y)<8)?'battle':w.weather!=='clear'?'blizzard':'day';
    if(weatherAudio&&weatherAudio!==w.weather&&w.weather==='whiteout')audio.play('thunder');
    weatherAudio=w.weather;
    audio.update({wind:w.weather==='whiteout'?.96:w.weather==='snow'?.72:.19,
      fire:h&&h.fuel>0?Math.min(1,Math.max(0,(local+8)/44)):0,scene:track});
    const d=audio.diagnostics();
    canvas.dataset.audioRunning=String(d.running);canvas.dataset.audioTrack=d.scene;
    canvas.dataset.audioProof=JSON.stringify(d);
    if(!mixPanel.hidden)el('audio-mix-scene').textContent='正在播放 · '+({day:'云海拨弦',blizzard:'夜风与低弦',battle:'战斗鼓点'}[track]);
  }
  industry.update();chart.paint(false,now);
  const overlay=paused||down||medals.open()||!titlePanel.hidden||!mixPanel.hidden||!latteCare.hidden||skyEvents.open()||chart.open()||!panel.hidden||!locker.hidden||industry.stationOpen()||industry.catalogOpen()||beasts.open();
  radar.update(w,!overlay&&!w.activeIsland&&!finale.open()&&!finale.blocking());
  const context=primaryInteraction();
  const here=expedition.update(now,overlay||finale.arena()||context.kind==='fishing'||context.kind==='trader',context.kind==='expedition'||context.kind==='pet',
    context.kind==='pet'?w.beasts.find(b=>b.id===context.id)??null:null);
  const feedKey=el('wild-feed').querySelector('kbd')!;
  feedKey.hidden=context.kind!=='feed';
  beasts.update(now,overlay);m5Ui.update(now,overlay);
  canvas.dataset.primaryInteraction=context.kind;
  {
    const badge=document.getElementById('world-prompt');
    if(badge){
      let label='';
      let wx=w.player.x, wy=w.player.y-1.15;
      if(!overlay&&!finale.open()&&!finale.blocking()){
        if(context.kind==='storage'){const b=nearestStorage(w);if(b){wx=b.gx+.5;wy=b.gy-.35;}label='储物箱';}
        else if(context.kind==='station'){const b=w.ark.buildings.find(x=>x.id===context.id);if(b){wx=b.gx+.5;wy=b.gy-.35;}label=context.label;}
        else if(context.kind==='door'){const b=w.ark.buildings.find(x=>x.id===context.id);if(b){wx=b.gx+.5;wy=b.gy-.35;}label=context.open?'关门':'开门';}
        else if(context.kind==='pet'){const b=w.beasts.find(x=>x.id===context.id);if(b){wx=b.x;wy=b.y-.9;}label='抚摸';}
        else if(context.kind==='beasts'){label='云兽设施';}
        else if(context.kind==='fishing'){label='云海垂钓';}
        else if(context.kind==='trader'){label='游商交易';}
      }
      if(label){
        const pt=view.screen(wx,wy);
        badge.style.left=Math.round(pt.x)+'px';
        badge.style.top=Math.round(pt.y)+'px';
        const span=badge.querySelector('span');
        if(span&&span.textContent!==label)span.textContent=label;
        badge.hidden=false;
      } else badge.hidden=true;
    }
  }
  paintFishing(overlay||finale.arena(),context.kind==='fishing');
  paintCompanionAbility(overlay);
  skyEvents.frame(down||finale.arena(),context.kind==='trader');
  toolUi.update(here);
  journal.paint(overlay||finale.open()||finale.blocking());
  medals.frame(now,down||!titlePanel.hidden);
  finale.update(medals.open()||!mixPanel.hidden||chart.open()||!panel.hidden||!locker.hidden||industry.stationOpen()||industry.catalogOpen()||finale.open(),journal.open());
  const region=regions.get(voyageBiome(w))??'碎云浅海';
  if(el('sector-name').textContent!==region)el('sector-name').textContent=region;
  setVital(0,w.player.warmth,w.player.maxWarmth);
  setVital(1,w.player.hp,w.player.maxHp);
  setVital(2,h?.fuel??0,FUEL_MAX[Math.min(4,h?.level??0)]||120);
  setVital(3,w.player.hunger,w.player.maxHunger);setVital(4,w.player.roll.stamina,100);updateFoodHud();weaponUi.frame(mode==='weapon');
  const reading=`脚下 ${local}°C`;
  if(localTemperature.textContent!==reading)localTemperature.textContent=reading;
  const flow=logisticsStats(w);
  if(flow||canvas.dataset.logistics){
    const data=flow?JSON.stringify({tick:w.tick-w.tick%30,hearth:Math.round(h?.fuel??0),
      furnace:Math.round(w.ark.buildings.find(b=>b.defId==='furnace')?.fuel??0),...flow}):'';
    if(data!==canvas.dataset.logistics)canvas.dataset.logistics=data;
  }
  updateToolbar();quickbar.frame();paintBuffHud(local,shield);
  const tool=heldTool(w)??'';if(canvas.dataset.heldTool!==tool)canvas.dataset.heldTool=tool;
  thermal.dataset.cold=String(w.player.warmth<=25);
  const phase=w.weather==='whiteout'?'大寒潮':partOfDay(w.timeOfDay);
  const level=h?.level??0, upgrade=el<HTMLButtonElement>('upgrade-hearth');
  const upgradeTitle=level<2?itemList(HEARTH_UPGRADE):level===2?itemList(PRESSURE_HEARTH_UPGRADE):HEARTH_NAMES[level]??'';
  if(upgrade.title!==upgradeTitle)upgrade.title=upgradeTitle;
  el('fuel-hearth').dataset.low=String((h?.fuel??0)<22);
  const report=`${phase} · 主炉 Lv.${level}${level===3?' 硫磺高压炉':''}`;
  if(briefing.textContent!==report)briefing.textContent=report;
  const cat=w.latte.mood==='alert'?'拿铁 · 炸毛警戒':w.latte.mood==='hungry_hearth'?'拿铁 · 提醒添柴':'拿铁 · 炉边打呼';
  paintLatte();
  const catLine=cat+(latteBoon(w)?' · 暖心喵鸣':'')+(w.latte.autoLootUnlocked?' · 暖区拾取':'');
  if(catStatus.textContent!==catLine)catStatus.textContent=catLine;
  if(mood!==w.player.portraitMood){mood=w.player.portraitMood;portrait.src=portraits[mood]??portraits[0];}
  toast(caught?'正在拉回：'+catchName:g.charging?'抓钩蓄力 '+Math.round(g.charge*100)+'%':
    g.active?'抓钩已抛出…':now<messageUntil?message:'');
  const room=el('indoor-status'),sheltered=indoorsAt(w,w.player);if(room.hidden===sheltered)room.hidden=!sheltered;
  const contextHint=!overlay&&(context.kind==='door'?'按 E '+(context.open?'关上防风门':'打开防风门'):context.kind==='storage'?'按 E 或点击储物箱存取物品':
    context.kind==='station'?'按 E 操作'+context.label:context.kind==='beasts'?'按 E 打开伙伴管理':'');
  const interactionHint=contextHint||(here==='island'?(beasts.target()?'靠近虚弱云兽可投喂 · V 查看伙伴':'靠近资源采集 · I 制作和修理工具'):
    here==='gangway'?'沿跳板继续走 · 无需切换场景':whaleBattleActive(w)&&mode==='weapon'?'左键或 F 击打霜鲸弱点 · Space 翻滚':mode==='hook'?'按住左键蓄力，松开抛钩':mode==='weapon'?
    (selectedWeapon(w)?'朝目标点击左键出招 · Q 切回抓钩':'先在背包装备武器'):
    mode==='tool'?'走近浮岛资源按 E 采集 · Q 切回抓钩':mode==='wood_deck'?'移动鼠标贴合甲板直边，左键拼接':mode==='torch_post'?'先在背包手搓火把，再选空甲板放置':
    mode==='wind_wall'?'挡风墙放在空甲板，减缓周围热量散失':mode==='dismantle'?'点击选中拆除目标；可按 Z 撤销':
    `${buildDefinitions[mode].name} · 移到甲板预览后左键放置`);
  if(hint.textContent!==interactionHint)hint.textContent=interactionHint;
  meter.hidden=!g.charging;bar.style.width=(g.charge*100)+'%';
  note.hidden=mode==='hook'||mode==='weapon'||mode==='tool'||!pointer||here!=='ark';
  if(!panel.hidden)fillBag();
  if(!locker.hidden)fillLocker();
  }
  perfDraw(canvas,()=>{
    const valid=canvas.dataset.artReady==='true';
    const tuning=view.cameraVersion();
    if(valid&&lastDrawWorld===w&&lastDrawTick===w.tick&&lastPointerRef===pointer&&lastDrawMode===mode&&lastDrawZoom===tuning&&!view.juice.animating(now))return;
    lastDrawWorld=w;lastDrawTick=w.tick;lastPointerRef=pointer;lastDrawMode=mode;lastDrawZoom=tuning;
    const blocked=chart.open()||!panel.hidden||!locker.hidden||industry.catalogOpen()||finale.open()||finale.blocking();
    const aim=mode==='weapon'&&pointer&&!blocked?weaponHover(w,view.world(pointer.x,pointer.y)):null;
    view.draw(w,ghostAt(),now,aim);
  },()=>({tick:w.tick,wave:Number(el('raid-alert').dataset.wave),deck:w.ark.decks.filter(Boolean).length,
    buildings:w.ark.buildings.length,beasts:w.beasts.length,chunks:Number(canvas.dataset.deckChunks)}));
  requestAnimationFrame(frame);
}
let last=performance.now(),elapsed=0;
canvas.dataset.mode=mode;view.resize(w);requestAnimationFrame(frame);
async function restore():Promise<void> {
  if(benchmarkMode){
    provisional=false;
    save.textContent='压测沙盒 · 不写入正式存档';
    observeBenchmarkTick=setupShipBenchmark(canvas,{
      start(raw){
        const scenario=deserializeWorld(raw);
        safeWorld(scenario);view.frameBenchmark(w);audio.unlock();active=true;
        last=performance.now();elapsed=0;return w;
      },
      active(value){active=value;keys.clear();},
      wave:()=>Number(el('raid-alert').dataset.wave)||0,
    });
    return;
  }
  try {
    db=await openArchive();
    let previous:WorldState|null;
    const record=await readSlot(db,currentSlot);saveVersion=record.version;
    try{previous=decodeSlot(record.raw);}
    catch(e){
     if(!(e instanceof UnreadableSave))throw e;
     unreadableSlots.add(currentSlot);recovering=true;active=true;
     save.textContent='槽 '+currentSlot+' 无法读取 · 原数据保留';save.dataset.error='true';
     await openTitle();return;
    }
    slotsInfo=await slotOverview(db);
    if(previous)safeWorld(previous);
    provisional=!previous||record.info?.provisional===true;
    active=true;
    if(previous)showSaved();else await saveNow();
    if(provisional)await openTitle();
  } catch {
    db?.close();db=null;active=true;
    save.textContent='存档不可用 · 可导出 JSON';save.dataset.error='true';
  }
}
void restore();
