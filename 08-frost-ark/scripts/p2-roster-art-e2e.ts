import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import type {Browser} from 'playwright';
import {refreshBuoyancy} from '../src/sim/ark';
import {beastDefinitions} from '../src/sim/beasts';
import {ensureFauna} from '../src/sim/m4-state';
import {serializeWorld} from '../src/sim/save';
import {createInitialWorld} from '../src/sim/world';

export async function checkRosterArt(browser:Browser,url:string,dir:string,errors:string[]){
 const p=await browser.newPage({viewport:{width:1440,height:900}});
 p.on('pageerror',e=>errors.push('roster artwork: '+e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push('roster artwork: '+m.text());});
 p.on('response',r=>{if(r.status()===404)errors.push('roster artwork: '+r.url());});
 try{
  const w=createInitialWorld();
  for(const [i,d] of [...beastDefinitions.values()].entries()){
   w.beasts.push({id:'roster_art_'+i,defId:d.id,name:d.name,x:22+i*.54,y:26.55,hp:d.maxHp,maxHp:d.maxHp,
    warmth:85,hunger:99,role:'rest',denBuildingId:null,workCooldown:5});
  }
  ensureFauna(w);refreshBuoyancy(w);
  await p.goto(url,{waitUntil:'networkidle'});await p.locator('#game-canvas[data-art-ready=true]').waitFor();
  await p.locator('#save-file').setInputFiles({name:'visible-seven-roster.json',mimeType:'application/json',buffer:Buffer.from(serializeWorld(w))});
  await p.getByText('已载入 JSON 存档。',{exact:true}).waitFor();
  await p.keyboard.press('v');
  const roster=p.locator('#beast-roster');await roster.waitFor();
  const art=await roster.locator('[data-beast-id]').evaluateAll(async list=>await Promise.all(list.map(async row=>{
   const im=row.querySelector('img');if(im)await im.decode();
   return {species:row.getAttribute('data-species'),width:im?.naturalWidth??0};
  })));
  assert.equal(art.length,beastDefinitions.size);
  await roster.locator('[data-species=tempest_wyvern]').scrollIntoViewIfNeeded();
  await p.screenshot({path:resolve(dir,'P2-seven-cloud-beast-roster-portraits.png')});
  assert.deepEqual(art.filter(e=>e.width<48),[],'Every species must decode a real roster portrait.');
  console.log('[e2e:roster art] seven painted cloud beast portraits, including tempest wyvern, decode in the real roster');
 }finally{await p.close();}
}
