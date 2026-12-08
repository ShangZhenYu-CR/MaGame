import beasts from '../data/beasts.json';
import buildings from '../data/buildings.json';
import items from '../data/items.json';
import recipes from '../data/recipes.json';
import combat from '../data/combat_m5.json';
import { caveGuard } from './cave';
import { finaleStatus } from './finale';
import type { WorldState } from './types';

export const tabs=['beasts','buildings','gear','supplies','enemies'] as const;
export type CodexTab=(typeof tabs)[number];
type Entry={id:string;name:string;art:string;detail:string;note:string;tab:CodexTab};
type Archive=WorldState&{codexP2?:string[]};
const names=new Map(items.map(x=>[x.id,x.name]));
const key=(s:string)=>s.replaceAll('_','-');
const skills:Record<string,string>={
 mine_crush:'提高熔炼产量',auto_mine:'协助凿矿',stoke_hearth:'维持炉火',mobile_warmth:'移动暖圈',
 fetch_debris:'自动拾荒',scout_dive:'扩大侦察范围',produce_fur_repair:'产绒与修墙',pack_charge:'扩容与冲撞',
 boost_greenhouse:'加速温室',warm_heal_aura:'回温与疗愈',power_furnace_deice:'熔炉供能',flame_cone:'扇形火线',
 boost_buoyancy_speed:'提高浮力和航速',gale_blade:'释放疾风刃',
};
const regions=['','碎云浅海','霜松群岛','硫磺裂谷','极光天穹'];
const materials=(s:readonly {itemId:string;count:number}[])=>s.map(x=>(names.get(x.itemId)??x.itemId)+' ×'+x.count).join(' · ');
const bldArt:Record<string,string>={hearth_core:'hearth-1',wood_deck:'deck-1',wind_wall:'wall',warm_wall:'building-insulated-wall',
 torch_post:'icon-torch',furnace:'building-smelter',storage_box:'storage',catch_net:'building-net',sorter_arm:'building-sorter',
 frost_turret:'building-frost-arrow-turret',frost_airlock:'building-airlock',insulated_floor:'floor-insulated'};
const itemArt:Record<string,string>={frost_iron_scrap:'iron',grapple_hook:'hook',torch_item:'torch',wood_axe:'hand-axe',
 frost_axe:'hand-axe-upgraded',frost_pick:'mining-pick-upgraded'};

const beastNotes:Record<string,string>={
 burrowback:'脾气像石头一样硬，但一块热烤块茎就能让它乖乖帮忙敲矿。',
 emberfox:'尾巴比提灯还暖，暴雪夜走远路时最靠谱的随身火盆。',
 galehawk:'眼尖腿快，只要腌鱼管够，云海里漂过的废件它一件都不漏。',
 frostyak:'看着笨重，其实是船上最稳的活体仓库兼修墙师傅。',
 glacierstag:'有它在温室旁边溜达，霜松雪地里也能长出青绿嫩芽。',
 magmalisk:'自带硫磺灶心，趴在熔炉边连煤块都能省下一大筐。',
 tempest_wyvern:'收服它以后，方舟才算真正有了乘风破浪的翅膀。',
};

const buildingNotes:Record<string,string>={
 hearth_core:'船可以小，炉火不能灭——这是浮空云海的第一条规矩。',
 wood_deck:'每多接一块木板，脚下的退路就多一分踏实。',
 iron_deck:'冻铁包边虽重，但大寒潮砸下来时听着那声闷响很安心。',
 buoyancy_core:'浮石撑起的不只是船身，还有全船人的家当。',
 wind_wall:'挡住三成横风，主炉就能少烧半筐木头。',
 warm_wall:'夹了一层暖绒之后，屋里屋外才真正分出两个季节。',
 torch_post:'一根火把照不亮整片云海，但足够让你摸黑走回炉边。',
 heat_relay:'把主炉的余温接力传到船尾，远处干活也不再冻手。',
 workbench:'有了台虎钳和锯子，漂流废料才算真正变成装备。',
 furnace:'把发脆的冻铁烧透再锻，敲出来的才叫正经霜铁锭。',
 stove:'冷天里一口热汤下肚，比多穿一件夹克管用得多。',
 storage_box:'东西分门别类收进防潮箱，出远门时才不会翻得手忙脚乱。',
 catch_net:'挂在船舷就能替你拦住顺风漂来的木料和铁件，省心。',
 sorter_arm:'咔嗒咔嗒把捕网里的货自动送进箱子，看着就解压。',
 greenhouse:'暴雪天里唯一能看见绿叶的地方，记得别让它断暖。',
 beast_den:'给伙伴铺好暖窝，它们才肯在风雪夜里替你守船干活。',
 feed_trough:'槽里不断暖粮，兽群的干劲就不会掉链子。',
 frost_turret:'高处架起连弩，夜袭的霜影还没落地就得先挨两箭。',
 fire_oil_turret:'对付厚甲冰兽，没有什么是一道滚烫火油解决不了的。',
 ice_barricade:'摆在甲板外沿当缓冲带，能替后排炮台多争取几秒输出。',
 ward_searchlight:'光束扫过去，借风潜行的霜影猎手立刻无处遁形。',
 oil_mortar:'抛物线砸进怪堆里的那声闷雷，听着比主炉还提气。',
 auto_repairer:'寒潮打得再凶，只要箱里有料，它就能默默把缺口补上。',
 wind_door:'随手关门挡住斜雪，屋里的热气才不会白白溜走。',
 frost_airlock:'自己人靠近自动滑开，野怪扑上来只会被铁门拦个正着。',
 fuel_hopper:'往料斗里塞满浮煤，通宵跑远航也不用惦记炉子熄火。',
 steam_chute:'把各台机器串成一条暖汽流水线，巨舰自己就能运转起来。',
 wind_sail:'帆面吃满云海顺风时，整座方舟都在轻轻往前窜。',
 steam_thruster:'喷出白汽顶风硬冲，再大的逆风也拦不住航线。',
 wind_vane:'风向一变它先知道，省得在云雾里白绕弯路。',
 heat_pipe:'贴着甲板悄悄把暖气引到角落，还不占走路的地方。',
 insulated_floor:'脚底不再透寒以后，在船尾守夜都觉得轻快不少。',
 repair_station:'打完一场硬仗，回来一键把全船敲平整最省心。',
 warm_cot:'暴雪停了以后踏实睡一觉，比硬扛着熬夜强。',
 tea_table:'泡上一壶热茶歇口气，再冷的天也能过出点生活味。',
 latte_climber:'拿铁一爬上去就不肯下来，连看风雪的视野都高了一截。',
 water_purifier:'把冰晶化成清甜净水，泡茶熬汤全靠它兜底。',
 wall_lamp:'挂在墙上不占地，把室内暖屋照得像个正经家。',
 fishing_spot:'风平浪静时甩一杆云海鱼线，说不定还能钓上稀罕货。',
 incubator:'温度守在舒适区里，蛋壳里的新伙伴很快就会敲门。',
};

const itemNotes:Record<string,string>={
 driftwood:'云海里最常见的硬通货，铺甲板、烧炉子样样离不开。',
 frost_iron_scrap:'虽然锈着霜花，回炉一炼就是上好的霜铁料。',
 frost_iron_ingot:'敲起来清脆扎实，做武器和重建筑的底气都在这儿。',
 ice_shard:'别看它凉手，净水、做冰弩、跟游商换货都要用到。',
 rope:'缆绳永远嫌不够用，看见漂过来的旧绳卷顺手就钩回来。',
 coal_chunk:'比浮木耐烧得多，大寒潮前箱子里至少得囤上两叠。',
 warm_fur:'摸着厚实蓬松，缝防寒衣和保温墙都指望它。',
 sulfur_ore:'带着刺鼻热气，却是高压炉和火油武器最核心的引子。',
 sky_mithril:'高空极寒里才结出的轻金属，拿在手里几乎没分量。',
 skyheart_core:'握在掌心像托着一小团不会熄灭的太阳。',
 baked_root:'烤得外焦里糯，出门在外最省事的顶饿口粮。',
 warm_jerky:'越嚼越香还耐放，绒火狐闻见味儿就会凑过来。',
 cured_cloud_fish:'风爪鸥的心头好，自己应急啃两口也挺扛饿。',
 warm_hay_ball:'烘得暖烘烘的草团，霜角牦牛见了走不动道。',
 warm_berry_soup:'端起来先暖手，喝下去连指尖的寒气一起散掉。',
 magma_steak:'滋滋冒热气的硬菜，进硫磺裂谷前垫肚子最合适。',
 mithril_roast:'顶配远征大餐，风暴翼龙肯低头全靠这一口。',
 grapple_hook:'第一把吃饭的家伙，抛准了云海就是你的免费仓库。',
 frost_grapple_hook:'加长铁索配霜铁钩爪，连沉甸甸的重型货箱都能硬拽回来。',
 torch_item:'随手插在甲板暗角，既照路又能救急回点温。',
 wood_axe:'登岛砍霜松的起点，钝了记得早点修或者换霜铁的。',
 mining_pick:'敲矿脉的手感很实诚，听见清脆回响就知道出货了。',
 frost_axe:'挥起来更利落，砍倒整片霜松林省一半力气。',
 frost_pick:'硬矿脉在它面前跟碎冰一样，效率翻倍。',
 paralysis_net:'先压低云兽体力再罩网，比硬追省事太多。',
 beast_trap:'提前埋在云兽常走的雪径上，守株待兔很稳妥。',
 beast_feed:'营养配比刚好，往自动饲料槽里一倒就能管好几天。',
 warm_wind_coat:'缝上暖绒挡风之后，暴雪夜出门不再直打哆嗦。',
 frost_scale_armor:'既抗冻又能替你吃下不少野怪的爪击。',
 magma_insulated_coat:'进硫磺热浪和极寒夜都能稳住体温，远征主力外套。',
 aurora_mithril_cloak:'轻得像披了一层极光，终局硬仗里最可靠的护身衣。',
 pocket_hand_warmer:'揣在兜里随时烘手，去冰窟探索时幸福感直线上升。',
 magnetic_salvage_buckle:'走过残骸边不用弯腰，铁件自己就往兜里蹦。',
 frost_iron_spear:'长一寸强一寸，戳破重甲冰兽的防线非常顺手。',
 ember_hammer:'挥动略沉，但一锤砸下去破甲又带火星，痛快。',
 ice_repeater:'连射两箭就能把敌人冻成冰雕，风筝打法的核心。',
 fire_oil_flask:'往冻结目标身上砸一瓶，融化暴击的伤害数字很解气。',
 magma_sprayer:'近距离扇形火幕，清寒潮怪群时最爽的压制武器。',
 repair_hammer:'叮叮当当两下把受损护栏敲回去，船长必备工具。',
 fresh_water:'融冰滤出来的干净水，泡一壶热茶全靠它。',
 drift_treasure:'云海偶尔送来的盲盒，撬开前总让人有点小期待。',
 cloud_egg:'蛋壳摸着温温的，放进恒温孵化巢里说不定能孵出异色。',
 frostmane_amulet:'霜鬃领主留下的骨牙护符，戴上以后底气足了不少。',
 riftcarapace_guard:'裂谷炎甲兽的厚甲改成的护臂，既防撞又隔热。',
};

const enemy:Record<string,[art:string,weakness:string,note:string]>={
 froststalker:['enemy-frost-stalker','寒潮·借风潜形，暖灯显形后再集火。','别只盯见亮光的地方。'],
 icebreaker_beast:['enemy-ice-breaker','寒潮·重甲怕长矛、重锤或范围火油。','甲板在它脚下会响两遍。'],
 frostspike_bat:['enemy-frostspike-bat','寒潮后两波·远射距离长，绕开冰刺再还击。','别把第一道尖啸当成风声。'],
 heatwraith:['enemy-heatwraith','寒潮·靠近暖源就抽走热力，优先打它。','炉火还跟平时一样亮，不代表暖。'],
 mist_priest:['enemy-mist-priest','寒潮后段·等召唤预警时远射，阻止它叫来增援。','我宁愿面对风，不愿让它数到第二声。'],
 frostpack_wolf:['enemy-frost-wolf','冻林门·霜鬃领主号令时出现，群攻有利。','小的也别放过去。'],
 frostmane_lord:['boss-frost-mane','冻林门·从直线预警翻出，霜径会拖慢脚步。','地上那层薄霜比它的牙还凶。'],
 rift_carapace:['boss-rift-armor','硫磺裂谷·硬壳期间别浪费火油，等过热。','像炉子一样蓄热，也像炉子一样怕失控。'],
 cave_guardian:['cave-guardian','地下冰窟·别追进尖刺走廊，等攻击结束再还手。','回到石阶的路要记牢。'],
 frost_whale:['boss-frost-whale-3','极光天穹·每招之后甲裂，船炮、武器与伙伴一起发力。','先看云往哪儿让开，那就是鲸游过的地方。'],
};

function itemNote(i:typeof items[number],gear:boolean):string{
 if(itemNotes[i.id])return itemNotes[i.id];
 if(i.id.endsWith('_blueprint'))return `把「${i.name}」记进工作台，往后随时都能照着造。`;
 if(i.id.includes('salt'))return `一点「${i.name}」就能把腌鱼和烤肉的味道提起来，耐存也提鲜。`;
 if(i.category==='food')return `新鲜采回来的「${i.name}」，拿去灶台加工一下，暖胃又划算。`;
 if(gear)return `出门前检查好「${i.name}」，关键时刻比多跑两步管用。`;
 return `「${i.name}」先收进防潮箱备着，下一段风区迟早派上用场。`;
}

export const codexEntries:ReadonlyArray<Entry>=[
 ...beasts.map(b=>({id:'beast:'+b.id,name:b.name,art:'beast-'+key(b.id),tab:'beasts' as const,
  detail:`栖地：${regions[b.biomeTier]} · 诱饵：${names.get(b.preferredBait)} ×${b.tameFeedsRequired} · 打工：${skills[b.workSkill]} · 随行：${skills[b.companionSkill]}`,
  note:beastNotes[b.id]??(b.heatAuraRadius?'风雪里，它身边能多暖一点。':'第一次见面别急着跑，先记住它爱吃什么。')})),
 ...buildings.map(b=>({id:'building:'+b.id,name:b.name,art:bldArt[b.id]??'building-'+key(b.id),tab:'buildings' as const,
  detail:`${b.size.join('×')} 格 · ${b.buoyancyDelta>=0?'供给':'消耗'}浮力 ${Math.abs(b.buoyancyDelta)} · ${b.cost.length?materials(b.cost):'出航配备'}`,
  note:buildingNotes[b.id]??(b.category==='defense'?'先给防线留一格通路，寒潮时才能跑得开。':b.category==='industry'?'料路和脚下的暖区，比加机器更要紧。':'别只算材料，也要给回来的路留空间。')})),
 {id:'building:solar_ark',tab:'buildings',name:'太阳方舟',art:'solar-hearth',detail:'主炉 Lv.4 · 四枚天穹火种 · 解锁极光航线',note:'那束光终于能把云海照穿了。'},
 ...items.map(i=>{
   const recipe=recipes.find(r=>r.output.itemId===i.id);
   const gear=['equipment','weapon','tool'].includes(i.category);
   const source=recipe?materials(recipe.inputs):
     i.id.endsWith('_blueprint')?'探索遗迹、交易或击败守卫取得':i.gatherable?'可在浮岛或漂流残骸找到':
     i.category==='food'?'从垂钓、岛上采集或交易取得':'探索、拆解、加工或交易取得';
   return {id:'item:'+i.id,name:i.name,art:'icon-'+(itemArt[i.id]??key(i.id)),tab:gear?'gear' as const:'supplies' as const,
    detail:(recipe?'配方：':'来源：')+source+('hunger'in i&&i.hunger?` · 饱食 +${i.hunger}`:'')+('warmth'in i&&i.warmth?` · 体温 +${i.warmth}`:''),
    note:itemNote(i,gear)};
 }),
 ...Object.entries(enemy).map(([id,[art,detail,note]])=>({id:'enemy:'+id,tab:'enemies' as const,
  name:combat.hostiles[id as keyof typeof combat.hostiles]?.name??(id==='frost_whale'?'永冬霜鲸':'冰窟守卫'),art,detail,note})),
];
const valid=new Set(codexEntries.map(e=>e.id));
const discovered=new WeakMap<WorldState,Set<string>>();
function read(w:WorldState){
 let data=discovered.get(w);
 if(!data){data=new Set((w as Archive).codexP2);discovered.set(w,data);}
 return data;
}
export function observeCodex(w:WorldState){
 const data=read(w),size=data.size;
 const add=(id:string)=>{if(valid.has(id))data.add(id);};
 for(const cell of w.ark.buildings)add('building:'+cell.defId);
 if(w.ark.decks.some(x=>x===1))add('building:wood_deck');
 if(w.ark.decks.some(x=>x===2))add('building:iron_deck');
 for(const item of w.player.inventory)if(item)add('item:'+item.itemId);
 for(const b of w.beasts)add('beast:'+b.defId);
 const p=w.player;
 for(const e of w.wildEntities)if(Math.hypot(e.x-p.x,e.y-p.y)<11){
  if(e.kind==='beast')add('beast:'+e.defId);
  else if(e.kind==='raider'||e.kind==='boss')add('enemy:'+e.defId);
 }
 if(caveGuard(w))add('enemy:cave_guardian');
 if(w.bossDefeated||finaleStatus(w).whale)add('enemy:frost_whale');
 if(w.unlockedTech.includes('solar_ark'))add('building:solar_ark');
 if(size!==data.size)(w as Archive).codexP2=[...data];
 return data;
}
export function codexRows(w:WorldState,tab:CodexTab){
 const seen=observeCodex(w);
 return codexEntries.filter(e=>e.tab===tab).map(e=>({...e,seen:seen.has(e.id)}));
}
export function validCodex(w:WorldState):boolean{
 const v=(w as Archive).codexP2;
 return v===undefined||Array.isArray(v)&&v.length<=valid.size&&new Set(v).size===v.length&&v.every(id=>valid.has(id));
}
