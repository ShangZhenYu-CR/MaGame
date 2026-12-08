import { LivingView,LIVING_ART,paintFlue,rotating,type Rotator } from './living-view';
import { seaWhale,whaleBounds } from '../sim/whale-sea';
import { paintSeaCombat,paintSeaWhale } from './whale-view';
import { guardianLoot } from '../sim/guardians-p2';
import { paintGuardianEffects } from './guardian-view';
import { paintDefenseEffects } from './defense-view';
import { latteBoon,latteProfile,latteTreasure,outfits } from '../sim/latte-growth';
import { treasureCue } from './latte-view';
import { beastMood } from '../sim/beast-bond';
import { incubatorOccupied,type Variant } from '../sim/breeding';
import { paintCompanionBurst } from './beast-skills-view';
import { paintWindZone } from './wind-zones';
import { EVENT_ART,paintSkyEvent } from './sky-events-view';
import { activeCave,caveEntrance,caveEntranceArt,caveGuard,CAVE_OFFSET,CAVE_SIZE } from '../sim/cave';
import { CAVE_ART,paintCave } from './cave-view';
import { MANAN_ART,MananMotion } from './manan-motion';
import { fishingPanel,islandForage,patchReady,quarryDrops } from '../sim/forage';
import { LANDMARK_ART,landmarkScene } from './landmark-view';
import { docks,downDock } from '../sim/dock-direction';
import { catPerch } from '../sim/home';
import { heatedPipes,overlayKind } from '../sim/utilities';
import { cruiseSpeed } from '../sim/sky-map';
import { transportEvents } from '../sim/logistics';
import { doorOpen,indoor } from '../sim/rooms';
import { ELEMENT_ART,paintElementAura,paintElementSigns } from './element-view';
import { thawedDeck } from '../sim/elements';
import { JuiceView } from './juice-view';
import { paintWeaponCombat } from './weapon-view';
import { contourHull, HULL_NORTH, HULL_EAST, HULL_SOUTH, HULL_WEST, type HullProfile } from '../sim/hull';
import { GROUND_FOOTPRINTS } from '../sim/ground-footprint';
import { Lightmap } from './lightmap';
import { ArtLibrary } from './art-library';
import { clamp, cloudscape, ovalGlow, WeatherFinish } from './atmosphere';
import { primaryHearth } from '../sim/heatField';
import { finaleStatus } from '../sim/finale';
import { rollTrail } from '../sim/roll';
import { mananRollPose } from './manan-roll';
import { incapacitated, RESCUE_TICKS, rescuePoint } from '../sim/rescue';
import { isDeckDrop } from '../sim/latte';
import { buildingDefs,isDeck } from '../sim/ark';
import { getIndustrySave } from '../sim/m2-state';
import { dockedIsland, gangwayGeometry, islandNodes, islandNodeRemaining } from '../sim/island';
import { helmPoint } from '../sim/sky-map';
import { ISLAND_ART, islandActor, islandCameraExtent, paintGangway, paintIsland } from './island-view';
import { BEAST_ART, BeastScene, paintBeastCues } from './beast-view';
import { HOSTILE_ART, m5Actors, paintAttackTell, paintHostileBar, paintM5CombatEffects } from './combat-view';
import { aimEnd, hookTip } from '../sim/cloud';
import { hasFrostGrapple } from '../sim/grapple-tools';
import { GRAPPLE_RELEASE_BLEND,paintGrappleAim,paintGrappleHoop } from './grapple-aim-view';
import type { Vec2, WorldState } from '../sim/types';
import { PALETTE as P } from './palette';

export interface Ghost { x:number; y:number; ok:boolean; defId?:string; torch?:boolean; wall?:boolean }
const deckIds=['deck-1','deck-2','deck-3','deck-4'];
interface BuildingVisual { art:string; width:number; height:number; shadow:number }
const buildingVisuals:Readonly<Record<string,BuildingVisual>>={
  storage_box:{art:'storage',width:1.26,height:1.23,shadow:.51},
  wind_wall:{art:'wall',width:1.18,height:1.24,shadow:.57},
  torch_post:{art:'torch',width:.82,height:1.31,shadow:.26},
  workbench:{art:'building-workbench',width:1.20,height:1.14,shadow:.54},
  furnace:{art:'building-smelter',width:1.25,height:1.42,shadow:.51},
  stove:{art:'building-stove',width:1.20,height:1.33,shadow:.50},
  heat_relay:{art:'building-heat-relay',width:1.22,height:1.5,shadow:.45},
  incubator:{art:'building-incubator',width:1.28,height:1.18,shadow:.52},
  fishing_spot:{art:'building-fishing-spot',width:1.43,height:1.24,shadow:.27},
  catch_net:{art:'building-net',width:1.23,height:1.20,shadow:.45},
  sorter_arm:{art:'building-sorter',width:1.20,height:1.46,shadow:.47},
  greenhouse:{art:'building-greenhouse',width:2.26,height:2.17,shadow:.98},
  warm_cot:{art:'building-warm-cot',width:1.13,height:2.05,shadow:.61},
  tea_table:{art:'building-tea-table',width:1.21,height:1.19,shadow:.46},
  latte_climber:{art:'building-latte-climber',width:1.18,height:1.38,shadow:.45},
  water_purifier:{art:'building-water-purifier',width:1.23,height:1.28,shadow:.50},
  wall_lamp:{art:'building-wall-lamp',width:.63,height:.71,shadow:0},
  repair_station:{art:'building-repair-station',width:1.23,height:1.19,shadow:.54},
  heat_pipe:{art:'building-heat-pipe',width:1.12,height:1.09,shadow:0},
  wind_sail:{art:'building-wind-sail',width:1.40,height:1.50,shadow:.50},
  steam_thruster:{art:'building-steam-thruster',width:1.20,height:1.34,shadow:.50},
  wind_vane:{art:'building-wind-vane',width:1.16,height:1.38,shadow:.36},
  fuel_hopper:{art:'building-fuel-hopper',width:1.13,height:1.12,shadow:.46},
  steam_chute:{art:'building-steam-chute',width:1.17,height:1.04,shadow:.46},
  wind_door:{art:'building-wind-door',width:1.12,height:1.14,shadow:.45},
  frost_airlock:{art:'building-airlock',width:1.12,height:1.14,shadow:.47},
  warm_wall:{art:'building-insulated-wall',width:1.18,height:1.25,shadow:.55},
  ice_barricade:{art:'building-ice-barricade',width:1.12,height:.96,shadow:.53},
  ward_searchlight:{art:'building-ward-searchlight',width:1.17,height:1.38,shadow:.47},
  oil_mortar:{art:'building-oil-mortar',width:1.25,height:1.15,shadow:.55},
  auto_repairer:{art:'building-auto-repairer',width:1.2,height:1.16,shadow:.56},
  frost_turret:{art:'building-frost-arrow-turret',width:1.29,height:1.52,shadow:.59},
  fire_oil_turret:{art:'building-fire-oil-turret',width:1.33,height:1.53,shadow:.62},
  beast_den:{art:'building-beast-den',width:2.28,height:2.15,shadow:1.01},
  feed_trough:{art:'building-feed-trough',width:1.20,height:1.00,shadow:.54},
  buoyancy_core:{art:'building-buoyancy-core',width:1.20,height:1.38,shadow:.50},
};
const ironDeck='building-iron-deck';
const required=[...LIVING_ART,
  ...deckIds,'boss-frost-whale-1','boss-frost-whale-2','boss-frost-whale-3','solar-hearth','aurora-crystal',...MANAN_ART,'latte-sleep','latte-alert','latte-walk','latte-walk-alt',
  'hearth-1','hearth-2','hearth-3','rail','corner','rock','icicles',ironDeck,...Object.values(buildingVisuals).map(v=>v.art),
  ...outfits.filter(o=>o!=='classic').flatMap(o=>['sleep','alert','walk','walk-alt'].map(p=>'latte-'+o+'-'+p)),
  'icon-frostmane-blueprint','icon-riftcarapace-blueprint','icon-hook','icon-frost-grapple-hook',
  'debris-wood','debris-iron','debris-rope','debris-heavy','clouds','rail-side','rock-side','frost-frame','floor-insulated','icon-driftwood','icon-coal-chunk','icon-iron','icon-raw-root','icon-cloud-fish','icon-raw-meat','icon-beast-feed','building-wind-door-open','building-airlock-open','forage-berries','forage-grass','forage-tubers','forage-crystal','icon-fishing-bobber','icon-cloud-egg','variant-aurora-wisp','variant-ember-wisp','icon-mood-heart','icon-mood-drive','icon-mood-hungry','icon-mood-cold','icon-mood-salvage',...ISLAND_ART,...LANDMARK_ART,...CAVE_ART,...EVENT_ART,...BEAST_ART,...HOSTILE_ART,...ELEMENT_ART,
] as const;
interface Cell { x:number; y:number; hash:number; iron:boolean; insulated:boolean; temperature:number; left:boolean; right:boolean; front:boolean; back:boolean }
interface Actor {
  id?:string;x:number;y:number;art:string;shadow:number;
  turret?:Rotator;flue?:boolean;tint?:Variant;steam?:boolean;width?:number;height?:number;rotation?:number;scale?:number;flip?:boolean;float?:number;fire?:'hearth'|'torch'|'forge'|'stove'|'relay';hearthLevel?:number;
}
function dataHull(canvas:HTMLCanvasElement,hull:HullProfile):void{
  canvas.dataset.hullCones=String(hull.cones.reduce((n,x)=>n+x,0));
  canvas.dataset.hullInnerCorners=String(hull.corners.filter(x=>x.inside).length);
}
const tau=Math.PI*2;
const hash=(x:number,y:number)=>(Math.imul(x+101,1597334677)^Math.imul(y+291,3812015801))>>>0;

export class ArkView {
  private ctx:CanvasRenderingContext2D;
  private scale=60;
  private userScale:number|undefined;
  private cameraCounter=0;
  cameraVersion(){return this.cameraCounter;}
  private origin:Vec2={x:0,y:0};
  private art=new ArtLibrary(required);
  private lightmap=new Lightmap();
  private beastScene=new BeastScene();
  private mananMotion=new MananMotion();
  private living=new LivingView();
  private weather=new WeatherFinish();
  readonly juice=new JuiceView();
  private hull:HullProfile|null=null;
  private hullSignature='';
  private deckLayer?:HTMLCanvasElement;
  private deckFinishKey='';
  private deckChunks=new Map<string,{layer:HTMLCanvasElement;key:string}>();
  private frostChunks=new Map<string,{layer:HTMLCanvasElement;key:string}>();
  private paintedChunks=0;
  private flamePlates=new Map<string,{tick:number;canvas:HTMLCanvasElement}>();
  private loaded=false;
  private loadError='';
  readonly ready:Promise<void> = this.art.ready;

  constructor(private canvas:HTMLCanvasElement) {
    this.ctx=canvas.getContext('2d',{alpha:false})!;
    this.ready.then(()=>{this.loaded=true;},err=>{this.loadError=err instanceof Error?err.message:String(err);});
    canvas.addEventListener('wheel',e=>{
      if(e.ctrlKey || e.metaKey)return;
      e.preventDefault();
      this.zoom(e.deltaY);
    },{passive:false});
  }

  zoom(deltaY:number):void{
    if(deltaY){this.userScale=clamp(this.scale-Math.sign(deltaY)*4,32,80);this.cameraCounter++;}
  }

  frameBenchmark(w:WorldState):void{
    this.userScale=Math.min(32,Math.max(14,Math.floor(Math.min(this.canvas.width/25,this.canvas.height/28))));
    this.cameraCounter++;this.position(w);
  }

  resize(w:WorldState):void {
    this.cameraCounter++;
    this.canvas.width=Math.max(1,this.canvas.clientWidth);
    this.canvas.height=Math.max(1,this.canvas.clientHeight);
    this.position(w);
  }

  position(w:WorldState):void {
    const {width,height}=this.canvas, center=w.ark.size/2+.5;
    this.scale=this.userScale??clamp(Math.round(Math.min(width/15.2,height/10.7)),56,64);
    const deadzoneX=clamp((width/this.scale-6)/2,.2,2.5);
    const deadzoneY=clamp(height/this.scale*.34-.55,.15,2.8);
    let cx=center+Math.sign(w.player.x-center)*Math.max(0,Math.abs(w.player.x-center)-deadzoneX);
    let cy=center+Math.sign(w.player.y-center)*Math.max(0,Math.abs(w.player.y-center)-deadzoneY);
    const cave=activeCave(w),island=cave?null:dockedIsland(w);
    let yFraming=this.scale<44?.50:.414;
    if(island){
      const bounds=islandCameraExtent(island);
      const connection=gangwayGeometry(w);
      // Reveal the shore from the deck and track the player over the same world
      // coordinates. Neither zoom nor crossing relocates the camera namespace.
      if(connection&&connection.side!=='east'){
        const d=docks[connection.side],p=w.player;
        const toward=(p.x-connection.deck.x)*d.x+(p.y-connection.deck.y)*d.y;
        const t=clamp((toward+.63)/5.2);
        const lx=clamp(p.x+d.x*.7,bounds.left+1.55,bounds.right-1.55);
        const ly=clamp(p.y+d.y*.7,bounds.top+1.55,bounds.bottom-1.55);
        cx=(cx+d.x*2.6)*(1-t)+lx*t;cy=(cy+d.y*2.1)*(1-t)+ly*t;yFraming+=t*.064;
      }else{
      const landWeight=clamp((w.player.x-(connection?.x??bounds.left)+1.1)/5.2);
      const shoreNudge=clamp((bounds.left-center)*.40,1.7,4.1);
      const landX=clamp(w.player.x+.7,center+shoreNudge,bounds.right-1.65);
      const landY=clamp(w.player.y,bounds.top+1.4,bounds.bottom-1.55);
      cx=(cx+shoreNudge)*(1-landWeight)+landX*landWeight;
      cy=cy*(1-landWeight)+landY*landWeight;
      yFraming+=landWeight*.064;
      }
    }
    const sea=seaWhale(w);
    if(sea){
      const {x0,x1,y0,y1}=whaleBounds(w),sx=(x0+x1)/2,sy=(y0+y1)/2;
      if(!this.userScale)this.scale=clamp(Math.round(Math.min(width/(x1-x0+12),height/(y1-y0+10.2))),44,56);
      cx=sx+Math.cos(sea.angle)*1.15+(w.player.x-sx)*.26;
      cy=sy+Math.sin(sea.angle)*1.48+(w.player.y-sy)*.32;yFraming=.50;
    }
    if(cave){
      if(!this.userScale)this.scale=Math.min(this.scale,Math.round(width/(CAVE_SIZE.x+1)));
      cx=(CAVE_OFFSET.x+CAVE_SIZE.x/2)*.78+w.player.x*.22;
      cy=CAVE_OFFSET.y+CAVE_SIZE.y*.52+(w.player.y-CAVE_OFFSET.y-CAVE_SIZE.y*.52)*.16;
      yFraming=.51;
    }
    this.origin={x:Math.round(width/2-cx*this.scale),y:Math.round(height*yFraming+clamp((680-height)*.15,0,24)-cy*this.scale)};
    const data=this.canvas.dataset;
    if(data.tileScale!==String(this.scale))data.tileScale=String(this.scale);
    if(data.originX!==String(this.origin.x))data.originX=String(this.origin.x);
    if(data.originY!==String(this.origin.y))data.originY=String(this.origin.y);
  }

  screen(x:number,y:number):Vec2 {
    return {x:this.origin.x+x*this.scale,y:this.origin.y+y*this.scale};
  }

  world(clientX:number,clientY:number):Vec2 {
    const b=this.canvas.getBoundingClientRect();
    return {x:((clientX-b.left)*this.canvas.width/Math.max(1,b.width)-this.origin.x)/this.scale,
      y:((clientY-b.top)*this.canvas.height/Math.max(1,b.height)-this.origin.y)/this.scale};
  }

  draw(w:WorldState,ghost:Ghost|null,now=performance.now(),weaponAim:Vec2|null=null):void {
    this.position(w);
    const tremor=this.juice.shake(now);this.origin.x+=tremor.x;this.origin.y+=tremor.y;
    const c=this.ctx,s=this.scale;
    if(!this.loaded){
      c.fillStyle=P.skyDeep;c.fillRect(0,0,c.canvas.width,c.canvas.height);
      c.textAlign='center';c.font='15px system-ui';c.fillStyle=P.uiMuted;
      c.fillText(this.loadError?`美术资产载入失败 · ${this.loadError}`:'正在准备霜云方舟…',c.canvas.width/2,c.canvas.height/2);
      return;
    }
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality='medium';
    const project=this.screen.bind(this);
    const {width,height}=c.canvas;
    const cavern=activeCave(w);
    const pose=this.mananMotion.sample(w,cavern?'cave':'surface');
    if(this.canvas.dataset.mananPose!==pose.art)this.canvas.dataset.mananPose=pose.art;
    if(this.canvas.dataset.mananGrapple!==pose.grappling)this.canvas.dataset.mananGrapple=pose.grappling;
    const phase=pose.spin===undefined?'':pose.spin.toFixed(3);
    if(this.canvas.dataset.grappleSpin!==phase)this.canvas.dataset.grappleSpin=phase;
    if(cavern){
      this.canvas.dataset.scene='cave';
      this.canvas.dataset.caveGuardHp=String(Math.ceil(caveGuard(w)?.hp??0));
      this.canvas.dataset.indoorTiles='0';
      paintCave(c,this.art,w,cavern,project,s,now,pose);
      return;
    }
    if(this.canvas.dataset.scene!=='surface')this.canvas.dataset.scene='surface';
    const deck=(x:number,y:number)=>x>=0&&y>=0&&x<w.ark.size&&y<w.ark.size&&!!w.ark.decks[y*w.ark.size+x];
    const signature=w.ark.decks.join('');
    if(!this.hull||signature!==this.hullSignature){
      this.hullSignature=signature;
      this.hull=contourHull(w.ark);
      dataHull(this.canvas,this.hull);
    }
    const hull=this.hull;
    const cells:Cell[]=[],thawed=thawedDeck(w),rooms=indoor(w);
    const surface=new Set(w.ark.buildings.filter(b=>b.defId==='insulated_floor').map(b=>b.gy*w.ark.size+b.gx));
    const a=this.worldBounds();
    for(let y=a.top;y<=a.bottom;y++) for(let x=a.left;x<=a.right;x++){
      if(!deck(x,y))continue;
      const i=y*w.ark.size+x,mask=hull.edges[i];
      cells.push({x,y,hash:hash(x,y),iron:w.ark.decks[i]===2,insulated:surface.has(i),temperature:(w.ark.heatGrid[i]??w.ambientTemp)+(thawed?.has(i)?9:0),
        left:!!(mask&HULL_WEST),right:!!(mask&HULL_EAST),front:!!(mask&HULL_SOUTH),back:!!(mask&HULL_NORTH)});
    }

    // L0: Parallax cloud ocean and high-altitude haze.
    cloudscape(c,this.art.image('clouds'),w,{
      x:this.origin.x+w.sky.x*3.5,y:this.origin.y+w.sky.y*1.9,
    });
    paintWindZone(c,this.art,w);
    paintSkyEvent(c,this.art,w,project,s);
    const finale=finaleStatus(w), whale=finale.atAurora?finale.whale:null;
    if(finale.sea&&whale)paintSeaWhale(c,this.art,w,whale,project,s);
    const where=finale.sea&&whale?`${whale.x.toFixed(2)},${whale.y.toFixed(2)}`:'';
    if(this.canvas.dataset.seaWhale!==where)this.canvas.dataset.seaWhale=where;
    // Free-floating scrap belongs to the lower air lane. Hull silhouettes can
    // occlude it; deck drops only enter the foreground after a grab/placement.
    const pl=w.player,g=pl.grapple;
    const held=w.sky.debris.find(d=>d.id===g.caughtDebrisId);
    const deckDrops:Actor[]=[];
    let rareSalvage=0,relics=0;
    for(const d of w.sky.debris){
      if(d.x<0||!d.loot.length)continue;
      const pos=project(d.x,d.y);
      if(pos.x< -s||pos.x>width+s||pos.y< -s||pos.y>height+s)continue;
      const drop=isDeckDrop(d),id=d.loot[0].itemId;
      const art=d.heavy?'debris-heavy':id==='frost_iron_scrap'?'debris-iron':id==='rope'?'debris-rope':'debris-wood';
      if(drop){deckDrops.push({x:d.x,y:d.y+.14,art,shadow:.24,width:.60,height:.60}); continue;}
      const fy=pos.y+s*(.17-.075*Math.sin(w.tick*.10+d.x));
      c.save();c.globalAlpha=.92;
      this.art.paint(c,art,pos.x,fy,s,{width:d.heavy?1.05:.78,height:d.heavy?1.05:.78,rotation:.048*Math.sin(w.tick*.052+d.y)});
      c.restore();
      ovalGlow(c,pos.x+s*.07,fy-s*.12,s*.55,s*.13,'rgba(159,192,211,.19)','rgba(159,192,211,0)');
      if(d.heavy&&d!==held&&latteTreasure(w,d)){treasureCue(c,{x:pos.x,y:fy},s,w.tick);rareSalvage++;}
    }
    // L1: Both traversable surfaces and the physical gangway share one
    // projection and one scenery pass, including the space between them.
    const island=dockedIsland(w), gangway=gangwayGeometry(w);
    if(island?.nodeId==='aurora_vault'){
      c.save();c.globalCompositeOperation='screen';
      for(let i=0;i<6;i++){
        const top=height*(.08+i*.019);
        const sky=c.createLinearGradient(0,0,width,0);
        sky.addColorStop(0,'rgba(40,101,127,0)');sky.addColorStop(.35,'rgba(90,194,186,.23)');
        sky.addColorStop(.70,'rgba(123,190,212,.12)');sky.addColorStop(1,'rgba(39,122,146,0)');
        c.strokeStyle=sky;c.lineWidth=5+i;
        c.beginPath();c.moveTo(0,top+s*.8);
        c.bezierCurveTo(width*.32,top-s*.75,width*.76,top+s*1.3,width,top-s*.32);c.stroke();
      }
      c.restore();
    }
    if(island)paintIsland(c,this.art,island,project,s,w.tick);
    const prints=this.living.prints(c,this.art,w,project,s),printsText=prints.boot+'/'+prints.hoof;
    if(this.canvas.dataset.snowTrails!==printsText)this.canvas.dataset.snowTrails=printsText;
    const b=this.deckStructure(c,cells,w,hull,surface,thawed);
    const hotPipes=heatedPipes(w),allPipes=w.ark.buildings.filter(b=>b.defId==='heat_pipe');
    const pipeLocations=new Set(allPipes.map(b=>b.gy*w.ark.size+b.gx));
    for(const pipe of allPipes){
      const xx=pipe.gx,yy=pipe.gy,i=yy*w.ark.size+xx,p=project(xx+.5,yy+.50);
      if(p.x< -s||p.y< -s||p.x>width+s||p.y>height+s)continue;
      const northSouth=pipeLocations.has(i-w.ark.size)||pipeLocations.has(i+w.ark.size);
      const side=pipeLocations.has(i-1)||pipeLocations.has(i+1);
      const turned=northSouth&&!side,active=hotPipes.has(pipe.id);
      const paint=()=>{
        this.art.paint(c,'building-heat-pipe',0,s*.105,s,{width:1.09,height:1.0});
      };
      c.save();c.translate(p.x,p.y);if(turned)c.rotate(Math.PI/2);
      paint();
      if(active){
        c.globalCompositeOperation='screen';c.globalAlpha=.59;
        ovalGlow(c,0,s*.025,s*.44,s*.20,'rgba(255,161,81,.81)','rgba(212,117,70,0)');
      }
      c.restore();
    }
    const hot=String(hotPipes.size);if(this.canvas.dataset.warmPipes!==hot)this.canvas.dataset.warmPipes=hot;
    if(gangway?.deployed)paintGangway(c,this.art,gangway,project,s);
    const actors:Actor[]=[...this.edgeActors(cells,w,ghost,gangway,hull),...deckDrops];
    if(island){
      actors.push(...landmarkScene(c,this.art,w,project,s,()=>{relics++;}));
      const gate=caveEntrance(w);
      if(gate)actors.push({...gate,art:caveEntranceArt(gate.tier),shadow:.65,width:2.18,height:1.76});
      for(const item of quarryDrops(w))actors.push({x:item.x,y:item.y,art:'icon-raw-meat',shadow:.21,width:.45,height:.41});
      for(const patch of islandForage(w)){
        const at=project(patch.x,patch.y);
        if(at.x<-s*2||at.x>width+s*2||at.y<-s*2||at.y>height+s*2)continue;
        const art='forage-'+patch.kind;
        if(patchReady(w,patch))actors.push({...patch,art,shadow:.23});
        else {
          c.save();c.globalAlpha=.46;
          this.art.paint(c,art,at.x,at.y,s,{width:.67,height:.42});c.restore();
        }
      }
      for(const node of islandNodes(w)){
        const p=project(node.x,node.y);
        if(p.x< -s*2||p.x>width+s*2||p.y< -s*2||p.y>height+s*3)continue;
        const actor=islandActor(node,islandNodeRemaining(w,node),island.biomeId);
        if(actor)actors.push(actor);
      }
    }
    if(island?.nodeId==='aurora_vault'&&gangway?.deployed){
      for(const [dx,dy] of [[4,-3],[9,4],[11,-3]]){
        const {x,y}=downDock(gangway.landing,gangway.side,dx,dy);
        const i=(Math.floor(y)-island.offsetY)*island.size+Math.floor(x)-island.offsetX;
        if(island.tiles[i])actors.push({x,y,art:'aurora-crystal',width:1.25,height:1.26,shadow:.36});
      }
    }
    if(whale){
      if(!finale.sea)actors.push({id:'whale',x:whale.x,y:whale.y,art:whale.art,width:4.0,height:3.64,shadow:1.27,
        float:s*(.35+.10*Math.sin(w.tick*.085)),rotation:.017*Math.sin(w.tick*.042)});
      if(whale.warning){
        const {warning,radius}=whale;
        for(const [spot,r] of [[warning,radius],[warning.echo,radius*.87]] as const){
          if(!spot)continue;
          const at=project(spot.x,spot.y), pulse=.26+.06*Math.sin(w.tick*.43);
          const icy=warning.style==='breath';
          ovalGlow(c,at.x,at.y,s*r,s*r,icy?`rgba(154,213,240,${pulse})`:`rgba(235,162,100,${pulse})`,'rgba(242,134,66,.02)');
          c.save();c.strokeStyle=icy?'rgba(168,224,244,.91)':'rgba(255,207,155,.86)';c.lineWidth=2.4;
          c.setLineDash([7,5]);c.lineDashOffset=-w.tick*.62;c.beginPath();c.arc(at.x,at.y,s*r,0,Math.PI*2);c.stroke();c.restore();
        }
      }
    }
    const helm=helmPoint(w);
    actors.push({...helm,art:'ark-helm',width:.98,height:1.24,shadow:.38,
      rotation:w.sky.cruising?Math.sin(w.tick*.085)*.017:0});
    const beasts=this.beastScene.actors(w,s).filter(b=>{
      const p=project(b.x,b.y);
      return p.x> -s*3&&p.x<width+s*3&&p.y> -s*3&&p.y<height+s*4;
    });
    actors.push(...beasts);
    this.canvas.dataset.alphaVisible=String(beasts.filter(b=>b.alpha).length);
    paintGuardianEffects(c,w,project,s);
    const blueprint=guardianLoot(w);
    if(blueprint&&!activeCave(w))actors.push({x:blueprint.x,y:blueprint.y,art:blueprint.art,width:.73,height:.73,
      shadow:.22,float:s*(.16+.045*Math.sin(w.tick*.092))});
    const hostiles=m5Actors(w);
    for(const hostile of hostiles)paintAttackTell(c,project(hostile.x,hostile.y),hostile,s,w.tick);
    actors.push(...hostiles);
    const fire=primaryHearth(w);
    const fireArt=fire?.level===4?'solar-hearth':fire?.level===3?'hearth-3':fire?.level===2?'hearth-2':'hearth-1';
    if(this.canvas.dataset.hearthArt!==fireArt)this.canvas.dataset.hearthArt=fireArt;
    const jobs:string[]=[];
    for(const bld of w.ark.buildings){
      if(overlayKind(bld.defId)&&bld.defId!=='wall_lamp')continue;
      const {gx,gy}=bld;
      if(bld.defId==='wall_lamp'){
        actors.push({...buildingVisuals.wall_lamp,x:gx+.65,y:gy+.88,float:s*.30});continue;
      }
      if(bld.defId==='hearth_core')actors.push({x:gx+1,y:gy+GROUND_FOOTPRINTS.hearth_core!.anchorY,art:fireArt,
        width:2.65,height:2.43,shadow:1.15,fire:bld.fuel>0?'hearth':undefined,hearthLevel:bld.level});
      const visuals=buildingVisuals[bld.defId];
      if(!visuals)continue;
      const [spanX,spanY]=buildingDefs.get(bld.defId)?.size??[1,1];
      const station=getIndustrySave(w)?.stations[bld.id],job=station?.job;
      const working=job&&bld.hp>1&&!bld.frozen&&(!job.networkFuel||bld.fuel>0)&&job.progress<job.duration;
      const effect=bld.defId==='torch_post'?'torch':bld.defId==='heat_relay'?'relay':
        working?(bld.defId==='furnace'?'forge':bld.defId==='stove'?'stove':undefined):undefined;
      const turning=rotating[bld.defId as keyof typeof rotating];
      const crop=bld.defId==='greenhouse'?(station?.output.length||job&&job.progress/job.duration>=.64?'ripe':job?'seedling':''):null;
      const design=turning?'turret-'+turning.key+'-base':crop?'building-greenhouse-'+crop:visuals.art;
      const doorArt=doorOpen(bld)?design+'-open':design;
      if(crop)jobs.push(crop);
      if(effect==='forge'||effect==='stove')jobs.push(effect);
      const r=w.sky.cruising&&bld.hp>1&&bld.defId==='wind_sail'?.032*Math.sin(w.tick*.31+gx):undefined;
      actors.push({...visuals,art:doorArt,id:bld.id,turret:turning,height:turning?.baseH??visuals.height,flue:effect==='forge'||effect==='stove',rotation:r,steam:w.sky.cruising&&bld.defId==='steam_thruster'&&bld.hp>1,x:gx+spanX*.5,y:gy+(GROUND_FOOTPRINTS[bld.defId]?.anchorY??spanY*.80),fire:effect});
      if(bld.defId==='incubator'&&incubatorOccupied(w,bld.id))
        actors.push({x:gx+.50,y:gy+.94,art:'icon-cloud-egg',width:.39,height:.42,shadow:0,float:s*.33});
    }
    const runs=jobs.join(',');
    if(this.canvas.dataset.livingJobs!==runs)this.canvas.dataset.livingJobs=runs;
    const latte=w.latte;
    const perch=catPerch(w);
    const perched=perch&&latte.mood==='cozy'&&Math.hypot(latte.x-perch.gx-.52,latte.y-perch.gy-.59)<.23;
    if(this.canvas.dataset.catPerched!==String(!!perched))this.canvas.dataset.catPerched=String(!!perched);
    const catWalking=!perched&&fire?Math.hypot(latte.x-fire.gx-2.4,latte.y-fire.gy-2.4)>.23:false;
    const wardrobe=latteProfile(w).outfit,catPose=catWalking?(Math.floor(w.tick/7)%2?'walk':'walk-alt'):latte.mood==='cozy'?'sleep':'alert';
    const catArt=wardrobe==='classic'?'latte-'+catPose:'latte-'+wardrobe+'-'+catPose;
    if(this.canvas.dataset.latteDraw!==catArt)this.canvas.dataset.latteDraw=catArt;
    const findCount=`${rareSalvage}/${relics}`;
    if(this.canvas.dataset.latteFind!==findCount)this.canvas.dataset.latteFind=findCount;
    actors.push({x:latte.x,y:latte.y,art:catArt,
      width:.94*.65,height:.94*.65,shadow:.32*.65,scale:1+(.5+.5*Math.sin(w.tick*.12))*.03,rotation:catWalking?Math.sin(w.tick*.45)*.026:0,float:perched?s*.39:0});
    const down=incapacitated(w),age=w.tick-(pl.rescue.startedAt??w.tick);
    const land=w.activeIsland||!deck(Math.floor(pl.x),Math.floor(pl.y));
    const pull=down&&!land?clamp((age-RESCUE_TICKS*.55)/(RESCUE_TICKS*.45)):0;
    const target=pull?rescuePoint(w):pl;
    const actorX=pl.x+(target.x-pl.x)*pull,actorY=pl.y+(target.y-pl.y)*pull;
    const player:Actor={id:'player',x:actorX,y:actorY,art:pose.art,width:pose.width,height:pose.height,shadow:.34,scale:pose.scale,rotation:pose.rotation};
    actors.push(player);
    // Give the readable body pose priority. A short afterimage follows only
    // actual swept positions and reuses the pose from the sampled roll tick.
    if(pl.roll.startedAt!==null&&!down)for(const mark of rollTrail(w)){
      const since=w.tick-mark.tick;
      if(since>6||Math.hypot(mark.x-pl.x,mark.y-pl.y)<.29)continue;
      const trail=mananRollPose(pl.roll.dx,pl.roll.dy,mark.tick-pl.roll.startedAt);
      const path=project(mark.x,mark.y);
      c.save();c.globalAlpha=.16*(1-since/7);
      this.art.paint(c,trail.art,path.x,path.y,s,{width:1.39,height:1.39,rotation:trail.rotation});
      c.restore();
    }

    // L2: Whole-scene grounding before painting the sprites.
    const firePos=fire&&fire.fuel>0?{x:fire.gx+1,y:fire.gy+1.18}:null;
    for(const actor of actors){
      if(!actor.shadow)continue;
      const p=project(actor.x,actor.y),r=s*actor.shadow;
      if(firePos){
        const dx=actor.x-firePos.x,dy=actor.y-firePos.y,dist=Math.hypot(dx,dy);
        if(dist>.32&&dist<4){
          c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(dy,dx));
          ovalGlow(c,r*.56,0,r*1.37,r*.37,`rgba(8,16,28,${.23*(1-dist/4)})`);
          c.restore();
        }
      }
      ovalGlow(c,p.x,p.y+r*.12,r*1.14,r*.42,'rgba(8,16,28,.44)');
    }
    if(ghost)this.paintGhost(c,ghost);

    const speed=w.sky.cruising?cruiseSpeed(w):0,navSpeed=speed.toFixed(2);
    if(this.canvas.dataset.cruiseSpeed!==navSpeed)this.canvas.dataset.cruiseSpeed=navSpeed;
    const jets:Vec2[]=[],aims:string[]=[];
    // L3: Ground-point based depth ordering (including foreground edge fittings).
    actors.sort((a,b)=>a.y-b.y);
    for(const actor of actors){
      const p=project(actor.x,actor.y);
      const glow=this.juice.flash(actor.id,now);
      this.art.paint(c,actor.art,p.x,p.y-(actor.float??0)-this.juice.bounce(actor.id,now)*s,s,glow?{...actor,flash:true}:actor);
      if(actor.turret&&actor.id)aims.push(actor.id+':'+this.living.turret(c,this.art,w,actor.id,actor.turret,p,actor,s));
      if(actor.flue)paintFlue(c,p,w,s,actor.fire==='forge',actor.x);
      if(actor.steam)jets.push(p);
      if(actor.fire)this.paintFire(c,actor,p,w.tick);
      paintElementAura(c,w,actor,p,s);
    }
    const aimText=aims.join(',');if(this.canvas.dataset.turretAims!==aimText)this.canvas.dataset.turretAims=aimText;
    for(const p of jets){
      c.save();c.globalCompositeOperation='screen';
      const lead=w.sky.headingX;
      for(let i=21;i>=0;i--){
        const u=(w.tick*(.043+speed*.011)+i*.049)%1,side=i%2===0?-.12:.12;
        const x=p.x+s*(side-lead*u*.52+Math.sin(i*9.12+w.tick*.19)*u*.26);
        const y=p.y+s*(.16+u*(1.43+speed*.072));
        c.globalAlpha=Math.max(0,1-u)*.83;
        ovalGlow(c,x,y,s*(.09+u*.43),s*(.08+u*.24),'rgba(249,235,208,.88)','rgba(190,214,229,0)');
      }
      c.restore();
    }
    if(this.canvas.dataset.steamJets!==String(jets.length))this.canvas.dataset.steamJets=String(jets.length);
    const parcel:Record<string,string>={driftwood:'driftwood',coal_chunk:'coal-chunk',frost_iron_scrap:'iron',
      raw_root:'raw-root',cloud_fish:'cloud-fish',raw_meat:'raw-meat',beast_feed:'beast-feed'};
    for(const event of transportEvents(w)){
      const t=Math.min(event.path.length-1,(w.tick-event.tick)/22*(event.path.length-1));
      const i=Math.floor(t),a=event.path[i],b=event.path[Math.min(i+1,event.path.length-1)];
      const pos=project(a.x+(b.x-a.x)*(t-i),a.y+(b.y-a.y)*(t-i));
      const icon=parcel[event.item]??'driftwood';
      this.art.paint(c,'icon-'+icon,pos.x,pos.y-s*.18,s,{width:.28,height:.28,rotation:.12});
    }
    const cast=fishingPanel(w),fish=cast&&w.ark.buildings.find(b=>b.id===cast.station);
    if(fish){
      const shore=[[0,1],[1,0],[-1,0],[0,-1]].find(([x,y])=>!isDeck(w,fish.gx+x,fish.gy+y));
      if(shore){
        const [dx,dy]=shore,base=project(fish.gx+.89,fish.gy+.15);
        const end=project(fish.gx+.5+dx*1.56,fish.gy+.5+dy*1.56);
        const bob=Math.sin(w.tick*.23)*s*.04;
        c.save();c.strokeStyle='rgba(213,205,179,.71)';c.lineWidth=1.15;c.beginPath();
        c.moveTo(base.x,base.y);c.quadraticCurveTo((base.x+end.x)/2,(base.y+end.y)/2+s*.18,end.x,end.y+bob);c.stroke();
        this.art.paint(c,'icon-fishing-bobber',end.x,end.y+bob,s,{width:.34,height:.38});c.restore();
      }
    }
    const feet=project(actorX,actorY),bounce=this.juice.bounce('player',now)*s;
    const fist=g.active||g.charging?{x:feet.x+(pose.fist?.x??0)*s,y:feet.y+(pose.fist?.y??-.45)*s-bounce}:null;
    const release=pose.spinExit?{x:feet.x+pose.spinExit.x*s,y:feet.y+pose.spinExit.y*s-bounce}:undefined;
    if(g.active&&fist)this.paintHook(c,w,held,fist,release);
    if(g.charging&&fist&&pose.spin!==undefined)
      paintGrappleHoop(c,this.art.image(hasFrostGrapple(w)?'icon-frost-grapple-hook':'icon-hook'),fist,s,pose.spin,g.charge);
    paintWeaponCombat(c,w,project,s);
    // L4 and L5: Night/fire composite, then screen particles and hypothermia.
    this.lightmap.paint(c,w,project,s,{x:feet.x+pose.lantern.x*s,y:feet.y+pose.lantern.y*s-bounce});
    if(b && w.weather!=='clear')this.lowClouds(c,b,w.tick,true);
    const snowMask=rooms.spans.length?new Path2D():undefined;
    if(snowMask){
      snowMask.rect(0,0,width,height);
      c.save();c.globalCompositeOperation='screen';c.fillStyle='rgba(180,107,48,.11)';
      const warmth=new Path2D();
      for(const span of rooms.spans){
        const p=project(span.x,span.y),x=Math.max(0,p.x),y=Math.max(0,p.y);
        const right=Math.min(width,p.x+s*span.width),bottom=Math.min(height,p.y+s);
        if(right<=x||bottom<=y)continue;
        snowMask.rect(x,y,right-x,bottom-y);warmth.rect(x,y,right-x,bottom-y);
      }
      c.fill(warmth);c.restore();
    }
    const cellCount=String(rooms.tiles);
    if(this.canvas.dataset.indoorTiles!==cellCount)this.canvas.dataset.indoorTiles=cellCount;
    this.weather.paint(c,w,this.art.image('frost-frame'),snowMask);
    paintM5CombatEffects(c,w,project,s);
    const salvo=String(paintSeaCombat(c,w,project,s));
    if(this.canvas.dataset.seaSalvo!==salvo)this.canvas.dataset.seaSalvo=salvo;
    const defense=paintDefenseEffects(c,w,project,s);
    if(this.canvas.dataset.defenseFx!==defense)this.canvas.dataset.defenseFx=defense;
    paintCompanionBurst(c,w,project,s);
    if(latteBoon(w)){
      const who=project(pl.x,pl.y);
      ovalGlow(c,who.x,who.y-s*.24,s*.78,s*.42,'rgba(250,174,94,.39)','rgba(250,174,94,0)');
      c.save();c.strokeStyle='rgba(255,211,144,.7)';c.lineWidth=2;
      c.beginPath();c.ellipse(who.x,who.y,s*.52,s*.29,0,0,Math.PI*2);c.stroke();c.restore();
    }
    for(const hostile of hostiles)paintHostileBar(c,project(hostile.x,hostile.y),hostile,s);
    const moodMarks:string[]=[];
    for(const b of beasts){
      const p=project(b.x,b.y);paintBeastCues(c,p,b,s,w.tick);
      const owned=w.beasts.find(v=>v.id===b.id),mood=owned&&beastMood(w,owned);
      if(mood&&moodMarks.length<7&&Math.hypot(b.x-pl.x,b.y-pl.y)<=6.2){
        moodMarks.push(mood.kind);
        c.save();
        const w=56+(mood.kind==='salvage'?18:0);
        const yy=clamp(p.y-b.float-b.height*b.scale*s-.22*s,26,c.canvas.height-25);
        const xx=clamp(p.x,w/2+5,c.canvas.width-w/2-5);
        c.lineWidth=1;c.strokeStyle=mood.kind==='heart'||mood.kind==='drive'?'#c69966':'#6b9aae';
        c.fillStyle='rgba(22,41,55,.91)';c.beginPath();c.roundRect(xx-w/2,yy-21,w,22,4);c.fill();c.stroke();
        c.beginPath();c.moveTo(xx-4,yy+1);c.lineTo(xx,yy+6);c.lineTo(xx+5,yy+1);c.fill();
        this.art.paint(c,'icon-mood-'+mood.kind,xx-w/2+12,yy-10,1,{width:20,height:20});
        c.fillStyle='#e9e6da';c.font='600 10px system-ui, sans-serif';c.textBaseline='middle';
        c.fillText(mood.label,xx-w/2+23,yy-10);c.restore();
      }

      if(b.tint){
        c.save();c.globalAlpha=.46+.20*Math.sin(w.tick*.072);c.globalCompositeOperation='screen';
        this.art.paint(c,'variant-'+b.tint+'-wisp',p.x,p.y-s*(.08+.08*Math.sin(w.tick*.11)),s,{width:b.width*(b.alpha?1.16:.82),height:b.alpha?.67:.51});
        c.restore();
      }
    }
    const moods=moodMarks.join(',');if(this.canvas.dataset.beastMoods!==moods)this.canvas.dataset.beastMoods=moods;
    paintElementSigns(c,this.art,actors,w,project,s);
    this.juice.paint(c,project,s,now);
    // Aiming is a control cue, not world geometry. Keep it above night tint,
    // snow and frost so a reachable endpoint stays visible in all weather.
    if(g.charging&&fist){
      const tip=aimEnd(w,{x:g.targetX,y:g.targetY});
      // Share the socket already used by the rotating tether, but keep the
      // preview above weather and leave the collision endpoint unchanged.
      paintGrappleAim(c,fist,project(tip.x,tip.y),g.charge,w.tick,s);
    }
    const aim=weaponAim?project(weaponAim.x,weaponAim.y):null;
    if(aim){
      c.save();c.lineWidth=2;c.strokeStyle='#ffe0a7';
      for(let i=0;i<4;i++){c.beginPath();c.ellipse(aim.x,aim.y,s*.32,s*.17,0,i*Math.PI/2+.17,(i+1)*Math.PI/2-.17);c.stroke();}
      c.restore();
    }
    if(this.canvas.dataset.aimLocked!==String(!!aim))this.canvas.dataset.aimLocked=String(!!aim);
    if(this.canvas.dataset.artReady!=='true')this.canvas.dataset.artReady='true';
  }

  private worldBounds():{left:number;top:number;right:number;bottom:number}{
    const {width,height}=this.canvas,s=this.scale;
    return {left:Math.max(0,Math.floor(-this.origin.x/s)-3),right:Math.ceil((width-this.origin.x)/s)+3,
      top:Math.max(0,Math.floor(-this.origin.y/s)-5),bottom:Math.ceil((height-this.origin.y)/s)+2};
  }

  private deckStructure(c:CanvasRenderingContext2D,cells:Cell[],w:WorldState,hull:HullProfile,floors:Set<number>,thawed:Set<number>|null):HullBounds|null{
    if(!cells.length)return null;
    const s=this.scale;
    const {minX,minY,maxX,maxY}=hull;
    const p=this.screen((minX+maxX)/2,maxY);
    const b:HullBounds={x:p.x,y:p.y,w:(maxX-minX)*s,d:(maxY-minY)*s};
    ovalGlow(c,p.x+s*.17,p.y+s*.79,b.w*.66,b.d*.26,'rgba(12,31,46,.48)');
    this.lowClouds(c,b,w.tick,false);

    // The rim remains authored and is rebuilt only when topology or zoom
    // changes. Adjacent static floor chunks and frost overlays are separate:
    // a heating change in one room is no reason to redraw the entire hull.
    const x0=minX-1,y0=minY-1,finish=this.hullSignature+'|'+s;
    const layer=this.deckLayer??(this.deckLayer=document.createElement('canvas'));
    if(finish!==this.deckFinishKey){
      this.deckFinishKey=finish;this.deckChunks.clear();this.frostChunks.clear();
      const width=(maxX-x0+1)*s,height=(maxY-y0+3)*s;
      if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height;}
      const ctx=layer.getContext('2d')!;
      ctx.clearRect(0,0,width,height);
      const rim:Cell[]=[];
      for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++){
        const i=y*w.ark.size+x,mask=hull.edges[i];
        if(!w.ark.decks[i]||!mask)continue;
        rim.push({x,y,hash:hash(x,y),iron:false,insulated:false,temperature:0,left:!!(mask&HULL_WEST),
          right:!!(mask&HULL_EAST),front:!!(mask&HULL_SOUTH),back:!!(mask&HULL_NORTH)});
      }
      this.paintDeckLayer(ctx,rim,w,hull,(x,y)=>({x:(x-x0)*s,y:(y-y0)*s}));
    }
    const corner=this.screen(x0,y0);
    c.drawImage(layer,corner.x,corner.y);
    const bounds=this.worldBounds(),chunk=6;
    let painted=0;
    const get=(map:Map<string,{layer:HTMLCanvasElement;key:string}>,id:string,key:string)=>{
      let e=map.get(id);
      if(!e){const layer=document.createElement('canvas');layer.width=layer.height=chunk*s;
        e={layer,key:''};map.set(id,e);}
      return {e,changed:e.key!==key};
    };
    for(let cy=Math.floor(Math.max(minY,bounds.top)/chunk)*chunk;cy<Math.min(maxY,bounds.bottom+1);cy+=chunk)
      for(let cx=Math.floor(Math.max(minX,bounds.left)/chunk)*chunk;cx<Math.min(maxX,bounds.right+1);cx+=chunk){
        const corner=this.screen(cx,cy);
        if(corner.x>c.canvas.width||corner.y>c.canvas.height||corner.x+chunk*s<0||corner.y+chunk*s<0)continue;
        const coords=cx+':'+cy;
        let floorKey='',iceKey='',hasTile=false;
        for(let y=cy;y<cy+chunk&&y<w.ark.size;y++)for(let x=cx;x<cx+chunk&&x<w.ark.size;x++){
          const i=y*w.ark.size+x,dk=w.ark.decks[i];
          if(!dk)continue;
          hasTile=true;
          const floor=floors.has(i);
          const level=Math.round(clamp((8-(w.ark.heatGrid[i]??w.ambientTemp)-(thawed?.has(i)?9:0))/28)*6);
          floorKey+=(dk===2?'2':'1')+(floor?'i':'w');iceKey+=level.toString(16);
        }
        if(!hasTile)continue;
        const base=get(this.deckChunks,coords,floorKey),overlay=get(this.frostChunks,coords,iceKey);
        if(base.changed||overlay.changed){
          const parts:Cell[]=[];
          for(let y=cy;y<cy+chunk&&y<w.ark.size;y++)for(let x=cx;x<cx+chunk&&x<w.ark.size;x++){
            const i=y*w.ark.size+x,dk=w.ark.decks[i];
            if(!dk)continue;
            const mask=hull.edges[i],floor=floors.has(i);
            const level=Math.round(clamp((8-(w.ark.heatGrid[i]??w.ambientTemp)-(thawed?.has(i)?9:0))/28)*6);
            parts.push({x,y,hash:hash(x,y),iron:dk===2,insulated:floor,temperature:8-level*4.6,
              left:!!(mask&HULL_WEST),right:!!(mask&HULL_EAST),front:!!(mask&HULL_SOUTH),back:!!(mask&HULL_NORTH)});
          }
          if(base.changed){
            const d=base.e.layer.getContext('2d')!;d.clearRect(0,0,chunk*s,chunk*s);
            for(const tile of parts)this.paintFloor(d,tile,{x:(tile.x-cx)*s,y:(tile.y-cy)*s});
            base.e.key=floorKey;
          }
          const d=overlay.e.layer.getContext('2d')!;d.clearRect(0,0,chunk*s,chunk*s);
          d.drawImage(base.e.layer,0,0);
          for(const tile of parts)this.frost(d,tile,{x:(tile.x-cx)*s,y:(tile.y-cy)*s});
          overlay.e.key=iceKey;
        }
        c.drawImage(overlay.e.layer,corner.x,corner.y);
        painted++;
      }
    this.paintedChunks=painted;
    if(this.canvas.dataset.deckChunks!==String(painted))this.canvas.dataset.deckChunks=String(painted);
    return b;
  }

  private paintDeckLayer(c:CanvasRenderingContext2D,cells:Cell[],w:WorldState,hull:HullProfile,
    project:(x:number,y:number)=>Vec2):void{
    const s=this.scale;
    const rim=cells.filter(t=>t.left||t.right);
    for(const t of rim){
      for(const side of [t.left?-1:0,t.right?1:0]){
        if(!side)continue;
        const point=project(t.x+(side<0?0:1),t.y+.5);
        // Thin side cross-sections are kept near the wood line, never a tall
        // hanging cone. Mirroring keeps the visible cut face outside on both sides.
        this.art.paint(c,'rock-side',point.x+side*s*.025,point.y+s*.02,s,
          {width:.31,height:1.05,flip:side>0});
      }
    }
    // Long cones and icicles only belong to the ground-facing front contour.
    for(const t of cells.filter(t=>t.front)){
      const p=project(t.x+.5,t.y+1);
      if(!hull.cones[t.y*w.ark.size+t.x]){
        this.art.paint(c,'rock',p.x,p.y+s*.23,s,{width:1.10,height:.32,flip:!!(t.hash%2)});
        continue;
      }
      const height=1.42+((t.hash>>>5)%5)*.17;
      this.art.paint(c,'rock',p.x,p.y+s*height*.73,s,{width:1.46,height,flip:!!(t.hash%2)});
      this.art.paint(c,'icicles',p.x+s*(t.hash%2===0?-.24:.27),p.y+s*(.53+((t.hash>>>6)%4)*.13),s,
        {width:.69,height:.65+((t.hash>>>13)%5)*.12,flip:!!(t.hash%2)});
      if(t.hash%3!==1){
        c.save();c.globalCompositeOperation='screen';
        ovalGlow(c,p.x+s*.17,p.y+s*.47,s*.18,s*.22,'rgba(64,155,172,.18)','rgba(64,155,172,0)');
        c.restore();
      }
    }
  }
  private paintFloor(c:CanvasRenderingContext2D,t:Cell,p:Vec2):void{
    const s=this.scale,id=t.insulated?'floor-insulated':t.iron?ironDeck:deckIds[t.hash%4];
    this.art.paintTile(c,id,p.x,p.y,s,s);
    for(const side of [t.left?-1:0,t.right?1:0]){
      if(!side)continue;
      c.save();
      c.translate(p.x+(side<0?.052:.948)*s,p.y+s*.5);
      c.rotate(Math.PI/2);
      c.filter='brightness(1.23) saturate(.85)';
      this.art.paintTile(c,id,-s*.5,-s*.052,s,s*.104);
      c.restore();
    }
  }

  private lowClouds(c:CanvasRenderingContext2D,b:HullBounds,tick:number,front:boolean):void {
    const n=front?5:9;
    for(let i=0;i<n;i++){
      const width=b.w*(.16+(i%3)*.091);
      const dx=b.w*(((i*.221+tick*.00043)%1)-.5);
      const y=b.y+(i%4)*b.d*.04+(front?.21:.11)*b.d;
      ovalGlow(c,b.x+dx,y,width,width*.16,front?'rgba(139,180,202,.08)':'rgba(118,166,188,.16)','rgba(118,166,188,0)');
    }
  }

  private frost(c:CanvasRenderingContext2D,t:Cell,p:Vec2):void {
    const strength=clamp((8-t.temperature)/28);
    if(!strength)return;
    const s=this.scale;
    const a=Math.min(.55,.12+strength*.4);
    const overlay=c.createLinearGradient(p.x,p.y,p.x+s,p.y+s);
    overlay.addColorStop(0,`rgba(163,206,225,${a*.8})`);
    overlay.addColorStop(.40,`rgba(162,202,221,${a*.45})`);
    overlay.addColorStop(.68,`rgba(167,199,214,${a*.32})`);
    overlay.addColorStop(1,`rgba(191,226,235,${a*.90})`);
    c.fillStyle=overlay;c.fillRect(p.x,p.y,s,s);
    c.save();c.lineCap='round';
    for(const [ex,ey,dx,dy] of [
      ...(t.back?[[0,0,1,0]]:[]),...(t.right?[[1,0,0,1]]:[]),
      ...(t.front?[[1,1,-1,0]]:[]),...(t.left?[[0,1,0,-1]]:[]),
    ]){
      const edge=c.createLinearGradient(p.x+s*ex,p.y+s*ey,p.x+s*(ex-dy*.19),p.y+s*(ey+dx*.19));
      edge.addColorStop(0,`rgba(218,239,246,${a})`);edge.addColorStop(1,'rgba(188,225,240,0)');
      c.fillStyle=edge;
      c.beginPath();c.moveTo(p.x+s*ex,p.y+s*ey);c.lineTo(p.x+s*(ex+dx),p.y+s*(ey+dy));
      c.lineTo(p.x+s*(ex+dx-dy*.17),p.y+s*(ey+dy+dx*.17));c.lineTo(p.x+s*(ex-dy*.17),p.y+s*(ey+dx*.17));c.closePath();c.fill();
      c.strokeStyle=`rgba(218,236,241,${a*.67})`;c.lineWidth=.6;
      c.beginPath();
      for(let i=0;i<8;i++){
        const q=(i+.5)/8, n=((t.hash>>>(i*3))&7)*.011+.025;
        const x=p.x+s*(ex+dx*q),y=p.y+s*(ey+dy*q);
        c.moveTo(x,y);c.lineTo(x-s*dy*n,y+s*dx*n);
        c.lineTo(x-s*dy*n-s*dx*.045,y+s*dx*n-s*dy*.045);
      }
      c.stroke();
    }
    c.fillStyle=`rgba(220,239,246,${a*.71})`;
    c.beginPath();
    for(let i=0;i<9;i++){
      const q=hash(t.x+i*49,t.y-i*17);
      const x=p.x+s*(.04+(q%87)*.0105), y=p.y+s*(.05+((q>>>9)%87)*.0103);
      c.moveTo(x+.84,y);c.arc(x,y,.4+(q>>>24)%4*.22,0,tau);
    }
    c.fill();c.restore();
  }

  private edgeActors(cells:Cell[],w:WorldState,ghost:Ghost|null,gangway:ReturnType<typeof gangwayGeometry>,hull:HullProfile):Actor[]{
    const trims:Actor[]=[];
    const put=(x:number,y:number,art:string,width:number,height:number,flip=false)=>
      trims.push({x,y,art,width,height,shadow:art==='corner'?.17:.26,flip});
    const center=w.ark.size/2;
    const hasGhost=(x:number,y:number)=>!!ghost&&ghost.x===x&&ghost.y===y&&ghost.ok&&
      (!ghost.defId||ghost.defId==='wood_deck')&&!ghost.torch&&!ghost.wall;
    const nets=new Set(w.ark.buildings.filter(b=>b.defId==='catch_net').map(b=>b.gy*w.ark.size+b.gx));
    const isLaunchPort=(x:number,y:number,side:string)=>
      (side==='north'&&x===center&&y===center-3)||(side==='south'&&x===center&&y===center+3)||
      (side==='west'&&x===center-3&&y===center-1)||(side==='east'&&x===center+3&&y===center-1);
    for(const t of cells){
      const {x,y}=t;
      if(!(t.left||t.right||t.front||t.back)||nets.has(y*w.ark.size+x))continue;
      const bridgeExit=(side:string)=>gangway?.deployed&&gangway.side===side&&gangway.gx===x&&gangway.gy===y;
      const bowGap=isLaunchPort(x,y,'north'),sternGap=isLaunchPort(x,y,'south');
      if(t.back&&!hasGhost(x,y-1)){
        if(!bowGap&&!bridgeExit('north'))put(x+.5,y+.10,'rail',1.18,.54);
        else{put(x+.16,y+.1,'corner',.34,.46);put(x+.87,y+.1,'corner',.34,.46,true);}
      }
      if(t.front&&!hasGhost(x,y+1)){
        if(!sternGap&&!bridgeExit('south'))put(x+.5,y+.97,'rail',1.14,.55);
        else{put(x+.16,y+1,'corner',.34,.46);put(x+.87,y+1,'corner',.34,.46,true);}
      }
      if(t.left&&!bridgeExit('west')&&!hasGhost(x-1,y)&&!isLaunchPort(x,y,'west'))put(x+.08,y+1.02,'rail-side',.405,1.11);
      if(t.right&&!bridgeExit('east')&&!hasGhost(x+1,y)&&!isLaunchPort(x,y,'east'))put(x+.92,y+1.02,'rail-side',.405,1.11,true);
    }
    const visible=this.worldBounds();
    for(const corner of hull.corners){
      const {x,y,dx,dy,inside}=corner;
      if(x<visible.left||x>visible.right+1||y<visible.top||y>visible.bottom+1)continue;
      if(gangway?.deployed&&x===gangway.x&&y>gangway.y&&y<gangway.y+gangway.height)continue;
      if(hasGhost(x+(dx>0?-1:0),y+(dy>0?-1:0)))continue;
      put(x+dx*(inside?.06:.11),y+(dy>0?.11:-.015),'corner',inside?.34:.43,inside?.47:.58,dx>0);
    }
    return trims;
  }

  private paintGhost(c:CanvasRenderingContext2D,ghost:Ghost):void {
    const p=this.screen(ghost.x,ghost.y),s=this.scale;
    c.save();
    const id=ghost.defId??(ghost.wall?'wind_wall':ghost.torch?'torch_post':'wood_deck');
    const [spanX,spanY]=buildingDefs.get(id)?.size??[1,1];
    const visual=buildingVisuals[id];
    c.globalAlpha=ghost.ok?.57:.30;
    if(visual){
      this.art.paint(c,visual.art,p.x+s*spanX*.5,p.y+s*(GROUND_FOOTPRINTS[id]?.anchorY??spanY*.80),s,visual);
    }else if(id==='wood_deck'||id==='iron_deck'||id==='insulated_floor'){
      this.art.paintTile(c,id==='insulated_floor'?'floor-insulated':id==='iron_deck'?ironDeck:deckIds[hash(ghost.x,ghost.y)%4],p.x,p.y,s,s);
    }
    c.globalAlpha=.96;c.strokeStyle=ghost.ok?P.uiConfirmTeal:P.uiDanger;
    c.fillStyle=ghost.ok?'rgba(56,168,157,.12)':'rgba(217,91,91,.14)';
    c.fillRect(p.x,p.y,s*spanX,s*spanY);
    c.lineWidth=2;c.setLineDash([5,4]);c.strokeRect(p.x+.5,p.y+.5,s*spanX-1,s*spanY-1);
    c.lineWidth=1;c.globalAlpha=.46;
    c.beginPath();
    for(let j=1;j<spanX;j++){c.moveTo(p.x+s*j,p.y);c.lineTo(p.x+s*j,p.y+s*spanY);}
    for(let j=1;j<spanY;j++){c.moveTo(p.x,p.y+s*j);c.lineTo(p.x+s*spanX,p.y+s*j);}
    c.stroke();
    c.restore();
  }

  private paintHook(c:CanvasRenderingContext2D,w:WorldState,held:Vec2|undefined,fist:Vec2,release?:Vec2):void{
    const s=this.scale,{x,y}=fist;
    const worldTip=hookTip(w),q=this.screen(worldTip.x,worldTip.y);
    if(held)q.y-=s*.19;
    else if(release){
      const blend=clamp(1-w.player.grapple.charge/GRAPPLE_RELEASE_BLEND)**2;
      q.x+=(release.x-q.x)*blend;q.y+=(release.y-q.y)*blend;
    }
    const dx=q.x-x,dy=q.y-y,len=Math.hypot(dx,dy);
    const theta=Math.atan2(dy,dx),ux=Math.cos(theta),uy=Math.sin(theta);
    // The hook graphic sits behind the actual collision tip. Keep the tether's
    // end on the metal eye and leave the simulation's world trajectory intact.
    const back=Math.min(s*.19,len*.48),hx=q.x-ux*back,hy=q.y-uy*back;
    const sag=Math.min(s*.24,len*.055)*(held?.26:1);
    c.save();
    c.lineCap='round';
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+hx)/2,(y+hy)/2+sag,hx,hy);
    c.strokeStyle='rgba(16,25,33,.88)';c.lineWidth=4;c.stroke();
    c.strokeStyle=held?'#e4bb83':'#bba082';c.lineWidth=1.8;c.stroke();
    c.translate((hx+q.x)/2,(hy+q.y)/2);c.rotate(theta+Math.PI/4);
    const img=this.art.image(hasFrostGrapple(w)?'icon-frost-grapple-hook':'icon-hook');
    const span=s*.38;
    c.drawImage(img,-span/2,-span/2,span,span);
    c.restore();
    if(held){
      c.save();c.beginPath();c.ellipse(q.x,q.y,s*.35,s*.25,0,0,tau);
      c.lineWidth=1.4;c.strokeStyle='rgba(255,208,138,.58)';c.stroke();c.restore();
    }
  }

  private paintFire(c:CanvasRenderingContext2D,actor:Actor,p:Vec2,tick:number):void {
    const hearth=actor.fire==='hearth',s=this.scale;
    const sourceV=hearth?(actor.hearthLevel===3?.84:.79):actor.fire==='forge'?.74:actor.fire==='relay'?.53:actor.fire==='stove'?.69:.17;
    const anchor=this.art.offset(actor.art,hearth?.48:actor.fire==='stove'?.58:.50,sourceV,s*actor.width!,s*actor.height!);
    const x=p.x+anchor.x,y=p.y+anchor.y;
    const r=s*(hearth?.30:actor.fire==='stove'?.09:.14);
    // The same authored flame geometry and sparks share one raster per
    // radius and simulation tick. Screen blending is associative for this
    // translucent light, so a single draw retains every original particle.
    const key=r+':'+Number(hearth);
    let fire=this.flamePlates.get(key);
    if(!fire){
      const canvas=document.createElement('canvas'), extent=Math.ceil(r*5+6)*2;
      canvas.width=canvas.height=extent;
      fire={tick:-1,canvas};
      if(this.flamePlates.size>=36)this.flamePlates.delete(this.flamePlates.keys().next().value!);
      this.flamePlates.set(key,fire);
    }
    const mid=fire.canvas.width/2;
    if(fire.tick!==tick){
      fire.tick=tick;
      const layer=fire.canvas.getContext('2d')!;
      layer.clearRect(0,0,fire.canvas.width,fire.canvas.height);
      this.paintFlame(layer,mid,mid,r,tick);
      this.paintSparks(layer,mid,mid,r,tick,hearth?17:8,hearth?3.36:3.0);
    }
    c.save();c.globalCompositeOperation='screen';
    c.drawImage(fire.canvas,x-mid,y-mid);
    c.restore();
    if(hearth){
      const leveled=actor.hearthLevel===2,pressurized=actor.hearthLevel===3;
      const chimney=this.art.offset(actor.art,pressurized?.87:leveled?.79:.80,pressurized?.095:.035,s*actor.width!,s*actor.height!);
      const chimneyX=p.x+chimney.x,chimneyY=p.y+chimney.y;
      this.paintSparks(c,chimneyX,chimneyY,r*.73,tick+37,7,2.8);
      for(let i=0;i<6;i++){
        const f=(tick*.013+i/6)%1;
        ovalGlow(c,chimneyX+s*(f*.37+Math.sin(f*6+tick*.03)*.12),chimneyY-s*f*.75,
          s*(.12+f*.22),s*(.078+f*.14),`rgba(144,170,177,${.23*(1-f)})`,'rgba(144,170,177,0)');
      }
    }
  }

  private paintFlame(c:CanvasRenderingContext2D,x:number,y:number,r:number,tick:number):void{
    const up=r*(1.12+Math.sin(tick*.29)*.16+Math.sin(tick*.73)*.07);
    c.save();
    c.globalCompositeOperation='screen';
    ovalGlow(c,x,y,r*1.45,r*1.07,'rgba(230,105,44,.54)','rgba(230,105,44,0)');
    const g=c.createLinearGradient(x,y-up,x,y+r*.50);
    g.addColorStop(0,'rgba(242,133,51,0)');g.addColorStop(.33,'rgba(232,99,39,.74)');
    g.addColorStop(.72,'rgba(255,172,65,.88)');g.addColorStop(1,'rgba(255,229,154,.94)');
    c.fillStyle=g;
    for(let i=0;i<3;i++){
      const xx=x+(i-1)*r*.46,h=up*(.66+i%2*.34+Math.sin(tick*.31+i*2)*.18);
      const lean=Math.sin(tick*.22+i)*r*.28;
      c.beginPath();c.moveTo(xx-r*.28,y+r*.32);
      c.bezierCurveTo(xx-r*.62,y-r*.13,xx+r*.25,y-h*.38,xx+lean,y-h);
      c.bezierCurveTo(xx+r*.22,y-h*.58,xx+r*.64,y-r*.08,xx+r*.31,y+r*.28);
      c.closePath();c.fill();
    }
    c.restore();
  }

  private paintSparks(c:CanvasRenderingContext2D,x:number,y:number,r:number,tick:number,n:number,rise:number):void{
    c.save();c.globalCompositeOperation='screen';c.lineCap='round';
    for(let i=0;i<n;i++){
      const speed=.014+(i%5)*.0032, f=(tick*speed+i*.179)%1;
      const dx=(i%2?-1:1)*r*(f*.96+Math.sin(f*5+i*1.8)*.26);
      const ex=x+dx,ey=y-f*r*rise;
      c.globalAlpha=Math.min(1,f*9)*(1-f)*(.76+(i%3)*.10);
      c.strokeStyle=i%2?'#f7a64c':'#ffe2a6';c.lineWidth=.65+(i%4)*.24;
      c.beginPath();c.moveTo(ex,ey);c.lineTo(ex-dx*.028,ey+r*(.06+(i%3)*.04));c.stroke();
    }
    c.restore();
  }
}

interface HullBounds { x:number; y:number; w:number; d:number }
