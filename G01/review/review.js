"use strict";
window.G01ReviewStart=function({items,outlineMaterial,tileStep,renderer,data,returnHref="./index.html"}){
const T=THREE, scene=new T.Scene(), cam=new T.PerspectiveCamera(43,1,.05,430), target=new T.Vector3(), vec=new T.Vector3(), mat=new T.Matrix4();
scene.background=new T.Color('#172a36');scene.fog=new T.FogExp2('#172a36',.0038);
const hemi=new T.HemisphereLight(0xe6f2ff,0x809294,1.05);scene.add(hemi);
const sun=new T.DirectionalLight(0xffeccb,.78);sun.position.set(9,15,6);scene.add(sun);
function exact(node,all=false){const b=new T.Box3();node.updateMatrixWorld(true);mat.copy(node.matrixWorld).invert();
 function visit(o,vis){const ok=vis&&(o===node||o.visible);if(!ok&&!all)return;
  if(o.isMesh&&o.material!==outlineMaterial&&!o.name.match(/flame|Glow|spark|foam|helper|beam effect|target range|light cone/i)){
   const p=o.geometry?.attributes.position;if(p)for(let i=0;i<p.count;i++){vec.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).applyMatrix4(mat);if(Number.isFinite(vec.x+vec.y+vec.z))b.expandByPoint(vec);}
  }for(const c of o.children)visit(c,ok);
 }visit(node,true);return b;
}
function rect(w,h,fill){const g=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:fill}));g.rotation.x=-Math.PI/2;return g;}
function cube(w,h,d,fill){return new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:fill,roughness:.82}));}
function human(h,c){const g=new T.Group();
 const C=(ra,rb,l,x,y,z)=>{const o=new T.Mesh(new T.CylinderGeometry(ra,rb,l,10),new T.MeshStandardMaterial({color:c,roughness:.86}));o.position.set(x*h,y*h,z*h);o.scale.setScalar(h);g.add(o);};
 const body=new T.Mesh(new T.SphereGeometry(.104,14,10),new T.MeshStandardMaterial({color:c}));body.scale.set(h*.87,h*.72,h*.67);body.position.y=h*.92512;g.add(body);
 C(.106,.081,.281,0,.67,0);C(.033,.043,.270,-.137,.67,0);C(.033,.043,.270,.137,.67,0);C(.047,.029,.445,-.055,.236,0);C(.047,.029,.445,.055,.236,0);
 const feet=cube(.212*h,.028*h,.113*h,c);feet.position.y=.014*h;g.add(feet);return g;
}
const pl=human(1.8,0xf3aa56);items.unshift({id:'ref180',name:'马楠身高标尺 1.80 m',cat:'角色',node:pl,target:null,grid:'—',note:'仅中性等高标尺，非角色成品；不拿旧占位模型当基准。',status:'审片标尺'});
function label(text,col='#e3f1f5',wide=3.6){
 let c=document.createElement('canvas');c.width=704;c.height=106;let q=c.getContext('2d');q.fillStyle='#172631';q.fillRect(0,4,704,98);
 q.font='600 38px system-ui,sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillStyle=col;q.fillText(text,352,54,670);
 let t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const s=new T.Sprite(new T.SpriteMaterial({map:t,depthTest:false,transparent:true}));s.scale.set(wide,wide*.151,1);s.renderOrder=4;return s;
}
function fmt(a){return a?.map(v=>(v<.1?v.toFixed(3):v.toFixed(2))).join(' × ')||'未量／不适用';}
const groupDefs=[['建筑',-21,0,7,5.4,7.0],['道具',23,1,7,3.35,4.25],['地块',23,-19,4,3.35,4.1],['角色',-16,40,6,4.05,4.5],['新版白模',24,40,4,6.3,7.5]];
const counts={};const tabs=new Map();for(const [key] of groupDefs){const zone=new T.Group();zone.name=key;scene.add(zone);tabs.set(key,zone);}
const shapes=new Map(),records=[]; const stage=new T.Group();scene.add(stage);
for(const a of items){
 const d=groupDefs.find(d=>d[0]===a.cat);if(!d)continue;const [_,x0,z0,cols,dx,dz]=d,i=counts[a.cat]=(counts[a.cat]??0)+1,j=i-1;
 const x=x0+(j%cols-(cols-1)/2)*dx, z=z0+Math.floor(j/cols)*dz;
 const at=new T.Group();at.position.set(x,0,z);tabs.get(a.cat).add(at);
 const orig=a.node?.visible;if(a.node)a.node.visible=true;const b=a.node?exact(a.node):null;
 if(a.node)a.node.visible=orig; const ok=b&&!b.isEmpty(),sd=ok?b.getSize(new T.Vector3()):null;
 let actual=sd?[sd.x,sd.z,sd.y]:null;
 if(ok){const model=a.node.clone(true);model.position.set(-.5*(b.max.x+b.min.x),-b.min.y,-.5*(b.max.z+b.min.z));model.rotation.set(0,0,0);model.scale.setScalar(1);model.visible=true;
   // The model root's normal transform is intentionally removed to measure local authored geometry.
   at.add(model);
 }
 const status=a.status, tol=.025;
 const errors=a.target&&actual?actual.map((v,k)=>v-a.target[k]):null;
 const state=!ok?'无独立测量':errors?(errors.every(d=>Math.abs(d)<=tol)?'外包盒近似一致':'外包盒偏差'):'另测子项';
 const shade=status==='审片标尺'?0x746849:state==='外包盒偏差'?0x544751:!ok?0x354150:0x49656b;
 const base=rect(dx*.88,dz*.67,shade);base.position.y=-.023;at.add(base);
 if(a.cat==='建筑'||a.cat==='新版白模'){
  const p=human(1.8,0xf3aa56);p.position.set(-dx*.44,0,dz*.17);at.add(p);
 }
 const l=label(a.name,!ok?'#a5b8bc':state==='外包盒偏差'?'#ffc784':'#d6edf2',Math.min(dx*.85,4.25));l.position.set(0,.46,dz*.34);at.add(l);
 if(!ok){const m=new T.GridHelper(1.35,2,0x718a93,0x52636a);m.position.y=.002;at.add(m);}
 const obj={id:a.id,name:a.name,section:a.cat,grid:a.grid,target:a.target,actual,diff:errors,state,status,note:a.note};records.push(obj);shapes.set(a.id,{data:obj,group:at,size:actual});
}
// Links bridge the historical baseline to independent current geometry.
const reviewedCounterparts=new Map([
 ['workbench3','forge7-r3'],['warehouse3','warehouse9-r3'],['fence2','seawall11-stone'],['fence3','seawall11-alloy'],['pool3','palace13-r3'],
 ['nursery','nursery14-r3'],['nursery2','manor15-ext'],['seafood','cuisine22-feast'],['soup','cuisine22-soup'],['cotton','care23-cotton'],
 ['fish-soup','care23-soup'],['picture-book','learning24-book'],['carving','learning24-boat'],['mini-rod','mini25-rod'],['eggmermaid','hatch26-pearl'],['eggpet','hatch26-egg'],['can','craft27-can'],['manual','craft27-book']
].filter(([oldId,newId])=>shapes.has(oldId)&&!shapes.get(oldId).data.actual&&shapes.get(newId)?.data.actual));
const ground=rect(108,96,0x304753);ground.position.set(0,-.047,10);stage.add(ground);
const grid=new T.GridHelper(108,108,0x597d8c,0x405f6d);grid.position.y=-.020;grid.position.z=10;stage.add(grid);
const shell=document.createElement('div');shell.id='g01-review';
shell.innerHTML=`<div id="top"><b>G01 资产审片 · r40 尺度</b><span>独立开发场景 · 1m 网格 · 不读写航程存档</span><a href="./沿岸与作物审片.html">沿岸与作物</a><a href="./两级避难所动线审片.html">草棚与木屋动线</a><a href="./三级动线审片.html">三级动线</a><a href="./中心格审片.html">中心格审片</a><button id="fit-view" type="button" title="重置画面并适合窗口">适合画面</button><a id="return-game" href="${returnHref}">返回原试玩</a></div><aside><nav id="categories" aria-label="资产分类"></nav><nav id="asset-shortcuts" aria-label="快速审片"></nav><input id="search" aria-label="查找资产" placeholder="查找资产 / 等级"><div id="asset-list"></div></aside><div id="stage"></div><footer id="detail">点击左侧道具查看尺寸。滚轮缩放，拖动旋转。橙色人形是 1.80 m 标尺。</footer>`;
document.body.appendChild(shell);
const s=document.createElement('style');s.textContent=`
#g01-review{position:fixed;inset:0;z-index:2147483647;display:grid;grid-template-columns:273px 1fr;grid-template-rows:52px 1fr 63px;color:#e1f2f5;background:#162934;font:14px system-ui,sans-serif;text-align:left}
#g01-review #top{grid-column:1/3;display:flex;gap:18px;align-items:center;padding:0 18px;background:#12232e}
#g01-review #top b{font-size:18px}#g01-review #top span{color:#9fbbc2}#g01-review #top a{margin-left:auto;color:#f1bd78}#g01-review #top button{white-space:nowrap}
#g01-review aside{grid-row:2/4;display:flex;flex-direction:column;min-height:0;padding:12px;background:#1a303d;border-right:1px solid #506d77;gap:10px}
#g01-review nav{display:flex;flex-wrap:wrap;gap:5px}
#g01-review #categories{flex-shrink:0}
#g01-review #asset-shortcuts{overflow:auto;max-height:34dvh;align-content:flex-start;flex-shrink:0}
#g01-review button{font:inherit;background:#284755;color:#e4f1f3;border:1px solid #4b7281;border-radius:5px;padding:5px 8px;cursor:pointer;box-shadow:none}
#g01-review button.on{background:#805636;border-color:#d9a463}
#g01-review #search{background:#132631;color:#e4f1f3;border:1px solid #53717a;padding:7px 9px;border-radius:5px;min-width:0}
#g01-review #asset-list{overflow:auto;display:grid;gap:4px;align-content:start;min-height:0}
#g01-review #asset-list button{text-align:left;width:100%;font-size:12px}
#g01-review #asset-list button em{font-style:normal;float:right;color:#ffce8b}
#g01-review #asset-list button.has-counterpart{white-space:normal;overflow:visible;min-height:39px}
#g01-review #asset-list button.has-counterpart em{display:block;float:none;color:#9de1ce;font-size:10px;line-height:13px}
#g01-review #detail a{color:#9de1ce;white-space:nowrap}
#g01-review #stage{min-width:0;min-height:0;overflow:hidden;position:relative}
 #g01-review #stage:focus{outline:none}
 #g01-review #stage.fly-active,#g01-review #stage.fly-active canvas{cursor:none}
 #g01-review .fly-hint{position:absolute;z-index:1;left:12px;top:12px;pointer-events:none;max-width:calc(100% - 24px);padding:6px 9px;border:1px solid #506d77;border-radius:5px;background:#12232edb;color:#c4dce2;font-size:12px;line-height:1.4}
 #g01-review #stage.fly-active .fly-hint{border-color:#d9a463;color:#ffce8b}
 @media(pointer:coarse){#g01-review .fly-hint{display:none}}
#g01-review canvas{display:block;width:100%!important;height:100%!important;touch-action:none}
#g01-review #detail{padding:10px 16px;color:#d3e7e9;line-height:1.4;background:#12232e;font-size:12px;overflow:auto}
@media(max-width:760px){#g01-review{grid-template-columns:163px 1fr}#g01-review #top span{display:none}#g01-review #top b{font-size:15px}}
@media(max-width:820px) and (orientation:portrait){
#g01-review{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 166px minmax(0,1fr) auto}
#g01-review #top{grid-column:1;flex-wrap:wrap;gap:6px 10px;padding:8px}
#g01-review #top b{flex:0 0 100%}#g01-review #top span{display:none}
#g01-review #top a{margin:0;font-size:12px}#g01-review #top button{font-size:12px}
#g01-review aside{grid-row:2;border-right:0;border-bottom:1px solid #506d77;padding:6px 8px;gap:4px;display:grid;grid-template-rows:28px 32px 28px minmax(0,1fr)}
#g01-review nav{flex-wrap:nowrap;overflow:auto}#g01-review nav button{flex:0 0 auto;font-size:12px}
#g01-review #asset-list{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(26px,auto)}
#g01-review #asset-list button{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:18px;padding:2px 6px}
#g01-review #detail{max-height:100px}
}

`;document.head.append(s);
const spot=shell.querySelector('#stage');spot.append(renderer.domElement);renderer.toneMapping=T.NoToneMapping;renderer.toneMappingExposure=1;renderer.shadowMap.enabled=false;renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
let comparison=null, fixtureFocus=null,focusGround=null,focusFrame=[],framed=[],pairId=null,portrait=false, chosen='建筑',visibleId=null, az=.42, pol=1.02,r=31,dirty=true,drag=null;
const defaultBackdrop=scene.background,rodBackdrop=new T.Color('#51616b');
function draw(){if(!dirty)return;dirty=false;scene.background=/^(carbon33|mithril34|dragon35|drift36|soil37|sand38|blacksoil39|basalt40)-/.test(visibleId||'')?rodBackdrop:defaultBackdrop;const r14=/^(eggnest14|nursery14|manor15|chest16|chest17|enc18|water19|raw20|rare21|cuisine22|care23|learning24|mini25|hatch26|craft27|filter28|filter29|solar30|camp31|grill32|carbon33|mithril34|dragon35|drift36|soil37|sand38|blacksoil39|basalt40)-/.test(visibleId||'');hemi.intensity=r14?.61:1.05;sun.intensity=r14?.53:.78;const w=spot.clientWidth,h=spot.clientHeight;if(!w||!h)return;
 renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();cam.position.set(target.x+r*Math.sin(pol)*Math.sin(az),target.y+r*Math.cos(pol),target.z+r*Math.sin(pol)*Math.cos(az));cam.lookAt(target);renderer.render(scene,cam);}
function clearPair(){if(comparison){scene.remove(comparison);comparison=null;framed=[];pairId=null;stage.visible=true;}if(chosen==='本批对照'){chosen='新版白模';tabs.get(chosen).visible=true;}}
function clearFixtureFocus(){if(focusGround){scene.remove(focusGround);focusGround=null;focusFrame=[];stage.visible=true;}if(!fixtureFocus)return;for(const h of shapes.values())h.group.visible=true;for(const o of fixtureFocus.children)o.visible=true;fixtureFocus=null;}
function focus(id){stopFly();clearFixtureFocus();clearPair();const v=shapes.get(id);if(!v)return;visibleId=id;
 if(/^(?:bench-r3|rain-r3|rain-filter-r5|net6-[a-z0-9]+|farm6-[a-z0-9]+|forge7-r3|alchemy7-r3|feeder8-r3|petnest8-r3|warehouse9-r3|rack9-r3|rack9-fit|woodstore10-r3|signal10-r3|seawall11-(?:wood|stone|alloy|inside|outside|levels)|spring12-r3|treasure12-r3|lagoon13-r3|palace13-r3|palace13-portal|eggnest14-(?:r3|fit)|nursery14-(?:r3|cut)|manor15-(?:ext|stair|balcony)|chest16-[a-z]+(?:-[a-z]+)?|chest17-[a-z]+(?:-[a-z]+)?|enc18-[a-z]+|water19-[a-z]+|raw20-[a-z]+|rare21-[a-z]+|cuisine22-[a-z]+|care23-[a-z]+|learning24-[a-z]+|mini25-[a-z]+|hatch26-[a-z]+|craft27-[a-z]+|filter28-[a-z]+|filter29-[a-z]+|solar30-[a-z]+|camp31-[a-z]+|grill32-[a-z]+|carbon33-[a-z]+|mithril34-[a-z]+|dragon35-[a-z]+|drift36-[a-z]+|soil37-[a-z]+|sand38-[a-z]+|blacksoil39-[a-z]+|basalt40-[a-z]+)$/.test(id)){
  fixtureFocus=v.group;for(const h of shapes.values())h.group.visible=h===v;
  for(let i=1;i<v.group.children.length;i++)v.group.children[i].visible=false;
  if(/^((forge7|alchemy7|feeder8|petnest8|warehouse9|rack9|woodstore10|signal10)-r3|rack9-fit|woodstore10-r3|signal10-r3|seawall11-(?:wood|stone|alloy|inside|outside|levels)|spring12-r3|treasure12-r3|lagoon13-r3|palace13-r3|palace13-portal|eggnest14-(?:r3|fit)|nursery14-(?:r3|cut)|manor15-(?:ext|stair|balcony)|chest16-[a-z]+(?:-[a-z]+)?|chest17-[a-z]+(?:-[a-z]+)?|enc18-[a-z]+|water19-[a-z]+|raw20-[a-z]+|rare21-[a-z]+|cuisine22-[a-z]+|care23-[a-z]+|learning24-[a-z]+|mini25-[a-z]+|hatch26-[a-z]+|craft27-[a-z]+|filter28-[a-z]+|filter29-[a-z]+|solar30-[a-z]+|camp31-[a-z]+|grill32-[a-z]+|carbon33-[a-z]+|mithril34-[a-z]+|dragon35-[a-z]+|drift36-[a-z]+|soil37-[a-z]+|sand38-[a-z]+|blacksoil39-[a-z]+|basalt40-[a-z]+)$/.test(id)){
   stage.visible=false;focusGround=new T.Group();focusGround.position.copy(v.group.position);scene.add(focusGround);
   if(!/^(drift36|soil37|sand38|blacksoil39|basalt40)-/.test(id)&&((!id.startsWith('hatch26-')&&!id.startsWith('craft27-'))||id.endsWith('nest'))){const plate=rect(12,12,0x354d58);plate.position.y=-.025;focusGround.add(plate);
   const gg=new T.GridHelper(12,12,0x66808b,0x45626f);gg.position.y=-.023;focusGround.add(gg);}
   if(id.startsWith('seawall11-')||id.startsWith('palace13-')||id==='nursery14-r3'||id==='manor15-ext'){const h=human(1.8,0xf3aa56);h.position.set(id==='seawall11-levels'?-2.77:id==='seawall11-inside'?-1.49:id.startsWith('palace13-')?-2.38:id==='nursery14-r3'?-2.06:id==='manor15-ext'?-2.95:1.42,0,id.startsWith('palace13-')?.58:id==='nursery14-r3'?1.40:id==='manor15-ext'?2.20:.27);focusGround.add(h);focusFrame=[v.group.children[0],h];}
  }
 }
 target.copy(v.group.position);target.y=(v.size?.[2]??1)*.39;az=id==='warehouse9-r3'||id==='woodstore10-r3'?-.38:id==='seawall11-inside'?-.66:id==='seawall11-outside'?.63:.37;pol=id==='seawall11-levels'?1.06:1.18;r=Math.max(3.3,...(v.size??[2]).map(x=>x*(id==='signal10-r3'?2.00:2.4)));if(id==='seawall11-inside'||id==='seawall11-outside')r=Math.max(r,5.25);if(id.startsWith('eggnest14-')||id.startsWith('nursery14-')){if(!focusFrame.length)focusFrame=[v.group.children[0]];if(id==='nursery14-cut'){target.y=.73;az=.53;pol=.87;r=7.50;}else if(id.startsWith('eggnest14-')){target.y=.65;az=.25;pol=1.04;r=5.75;}}if(id.startsWith('manor15-')){if(!focusFrame.length)focusFrame=[v.group.children[0]];if(id.endsWith('ext')){target.y=2.88;az=.35;pol=1.27;r=13.3;}else if(id.endsWith('stair')){target.y=2.16;az=-.97;pol=.98;r=11.65;}else{target.x+=.54;target.y=3.0;az=.30;pol=.98;r=10.6;}}if(id.startsWith('chest16-')){focusFrame=[v.group.children[0]];const rack=id.endsWith('rack'),compare=id.endsWith('beforeafter'),trio=id.endsWith('trio');target.y=rack?.75:compare?.21:.205;az=rack?.25:compare?.10:trio?.39:.38;pol=rack?1.17:compare?.77:1.06;r=rack?5.30:compare?4.05:trio?3.32:1.77;}if(id.startsWith('chest17-')){focusFrame=[v.group.children[0]];const rack=id.endsWith('rack'),cmp=id.endsWith('compare'),line=id.endsWith('line'),fx=id.endsWith('effects');target.y=rack?.76:fx?.32:.24;az=rack?.24:cmp?.10:line?.13:.34;pol=rack?1.17:cmp?.77:line?1.08:1.03;r=rack?5.45:cmp?4.44:line?5.68:fx?4.00:1.92;}if(id.startsWith('enc18-')){focusFrame=[v.group.children[0]];const b=id.endsWith('bottle'),w=id.endsWith('water'),c=id.endsWith('compare'),e=id.endsWith('effects');target.y=b?.195:w?.14:c?.18:e?.27:.24;az=b?.14:w?.29:c?.13:.43;pol=b?1.26:w?.90:c?.85:1.14;r=b?1.15:w?3.1:c?3.4:1.80;}if(id.startsWith('water19-')){focusFrame=[v.group.children[0]];const c=id.endsWith('compare'),row=id.endsWith('row'),lv=id.endsWith('level');target.y=.21;az=c?.10:row?.23:lv?.11:.26;pol=c?.86:lv?1.04:row?1.08:1.16;r=c?2.42:row?1.67:lv?1.72:1.14;}if(id.startsWith('raw20-')){focusFrame=[v.group.children[0]];const c=id.endsWith('compare'),row=id.endsWith('row'),q=id.endsWith('exploded');target.y=q?.19:.105;az=c?.10:row?.34:q?.14:.39;pol=c?.83:q?.69:1.03;r=c?2.86:row?2.26:q?1.98:1.20;}if(id.startsWith('rare21-')){focusFrame=[v.group.children[0]];const c=id.endsWith('compare'),row=id.endsWith('row'),q=id.endsWith('shafts');target.y=q?.13:.135;az=c?.10:row?.30:q?.21:.36;pol=c?.80:q?.79:1.06;r=c?1.87:row?1.33:q?1.20:.84;}if(id.startsWith('cuisine22-')){focusFrame=[v.group.children[0]];const f=id.endsWith('feast'),pair=id.endsWith('row'),fx=id.endsWith('fx');target.y=fx?.21:.119;az=f?-.17:pair?.24:.33;pol=f?.86:pair?.95:fx?1.20:.94;r=pair?1.63:f?1.22:fx?1.02:.95;}if(id.startsWith('care23-')){focusFrame=[v.group.children[0]];const p=id.endsWith('row'),c=id.endsWith('cotton'),q=id.endsWith('section');target.y=q?.092:c?.097:.075;az=c?-.74:p?-.39:q?-1.19:.43;pol=q?1.18:c?1.10:.89;r=p?1.03:c?.78:q?.69:.57;}if(id.startsWith('learning24-')){focusFrame=[v.group.children[0]];const row=id.endsWith('row'),book=id.endsWith('book'),ed=id.endsWith('edge');target.y=row?.084:book||ed?.021:.092;az=book?.36:ed?.56:row?.26:.29;pol=book?.46:ed?1.14:row?.95:1.26;r=row?.85:book?.56:ed?.53:.59;}if(id.startsWith('mini25-')){focusFrame=[v.group.children[0]];const q=id.endsWith('detail'),cmp=id.endsWith('compare');target.y=q?.045:cmp?.19:.085;az=q?.40:cmp?.15:.24;pol=q?.80:cmp?.98:.88;r=q?.71:cmp?4.20:1.79;}if(id.startsWith('hatch26-')){focusFrame=[v.group.children[0]];const nest=id.endsWith('nest'),row=id.endsWith('colors')||id.endsWith('motifs');target.y=nest?.68:.168;az=nest?.09:row?.02:.04;pol=nest?1.03:1.46;r=nest?4.75:row?.91:.58;}if(id.startsWith('craft27-')){focusFrame=[v.group.children[0]];const k=id.slice(8);az=k==='rose'?1.12:k==='can'?.56:k==='colors'?.04:.34;pol=k==='rose'?.98:k==='can'?1.09:k==='colors'?.47:.64;r=1.1;}if(id.startsWith('filter28-')){focusFrame=[v.group.children[0]];const pair=id.endsWith('compare');az=pair?.08:.44;pol=pair?1.30:1.08;r=pair?3.7:3.1;}if(id.startsWith('filter29-')){focusFrame=[v.group.children[0]];const pair=id.endsWith('compare');az=pair?.09:.34;pol=pair?1.28:1.19;r=pair?4.0:3.50;}if(id.startsWith('solar30-')){focusFrame=[v.group.children[0]];const pair=id.endsWith('compare');az=pair?.12:.29;pol=pair?1.26:1.19;r=pair?4.70:3.92;}if(id.startsWith('camp31-')){focusFrame=[v.group.children[0]];const pair=id.endsWith('compare');az=pair?.12:.48;pol=pair?1.03:.86;r=pair?2.68:1.86;}if(id.startsWith('grill32-')){focusFrame=[v.group.children[0]];const pair=id.endsWith('compare');az=pair?.13:.16;pol=pair?1.09:1.06;r=pair?3.45:2.50;}if(id.startsWith('carbon33-')){focusFrame=[v.group.children[0]];const detail=id.endsWith('detail');az=detail?.27:.045;pol=detail?1.05:1.35;r=detail?.70:3.9;}if(id.startsWith('mithril34-')){focusFrame=[v.group.children[0]];const detail=id.endsWith('detail');az=detail?-.92:.045;pol=detail?1.12:1.35;r=detail?.70:4.1;}if(id.startsWith('dragon35-')){focusFrame=[v.group.children[0]];const detail=id.endsWith('detail');az=detail?-.90:.045;pol=detail?1.16:1.35;r=detail?.60:4.30;}if(id.startsWith('drift36-')){
 focusFrame=[v.group.children[0]];const seam=id.endsWith('seam'),water=id.endsWith('water'),compare=id.endsWith('compare');
 target.y=seam?.24:.17;az=water?.04:compare?.12:.50;pol=water?1.42:seam?.55:compare?.94:.90;r=seam?4.4:2.1;
 if(water){const y=.25,z=.505,L=1.01;const points=[new T.Vector3(-L/2,y-.075,z), new T.Vector3(-L/2,y,z),new T.Vector3(L/2,y,z),new T.Vector3(L/2,y-.075,z)];const mat=new T.LineBasicMaterial({color:0x56dada,depthTest:false});const w=new T.Line(new T.BufferGeometry().setFromPoints(points),mat);w.name='Waterline (viewer only)';w.renderOrder=30;focusGround.add(w);}
}if(id.startsWith('soil37-')){
 focusFrame=[v.group.children[0]];
 const seam=id.endsWith('seam'),water=id.endsWith('water'),compare=id.endsWith('compare'),mixed=id.endsWith('mixed');
 target.y=seam?.53:water?.4:.43;az=water?.035:compare?.08:mixed?.32:.52;pol=water?1.36:seam?.65:mixed?1.11:.97;r=seam?4.4:2.1;
 if(water){const y=.60,z=.51,L=1.015;const p=[new T.Vector3(-L/2,y-.06,z),new T.Vector3(-L/2,y,z),new T.Vector3(L/2,y,z),new T.Vector3(L/2,y-.06,z)];const mat=new T.LineBasicMaterial({color:0x5de0dc,depthTest:false});const w=new T.Line(new T.BufferGeometry().setFromPoints(p),mat);w.name='Waterline preview (not exported)';w.renderOrder=30;focusGround.add(w);}
 if(mixed){const z=.51,y=.8;const mat=new T.LineBasicMaterial({color:0xcaddad,depthTest:false});const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-1.01,y,z),new T.Vector3(1.01,y,z)]),mat);line.renderOrder=30;focusGround.add(line);}
}if(id.startsWith('sand38-')){
 focusFrame=[v.group.children[0]];
 const water=id.endsWith('water'),compare=id.endsWith('compare'),mixed=id.endsWith('mixed');
 target.y=water?.367:mixed?.44:.38;az=water?1.53:compare?.08:mixed?.76:.48;pol=water?1.44:mixed?.88:compare?.97:.95;r=2.3;
 if(water){const y=.55,x=.512,z=.51;const p=[new T.Vector3(x,y-.057,-z),new T.Vector3(x,y,-z),new T.Vector3(x,y,z),new T.Vector3(x,y-.057,z)];const mat=new T.LineBasicMaterial({color:0x61e3e2,depthTest:false});const w=new T.Line(new T.BufferGeometry().setFromPoints(p),mat);w.name='Waterline preview (not exported)';w.renderOrder=30;focusGround.add(w);}
}if(id.startsWith('blacksoil39-')){
 focusFrame=[v.group.children[0]];
 const w=id.endsWith('water'),c=id.endsWith('compare'),s=id.endsWith('seam');
 target.y=s?.53:w?.43:.46;az=w?.04:c?.10:s?.44:.46;pol=w?1.18:c?1.03:s?.63:.92;r=s?4.4:2.3;
 if(w){
  const y=.63,z=.515,x=.515;
  const guide=(name,col,coords)=>{const g=new T.Line(new T.BufferGeometry().setFromPoints(coords.map(p=>new T.Vector3(...p))),new T.LineBasicMaterial({color:col,depthTest:false}));g.name=name;g.renderOrder=30;focusGround.add(g);};
  guide('Audit waterline −0.22m',0x61e3e2,[[-x,y-.044,z],[-x,y,z],[x,y,z],[x,y-.044,z]]);
  guide('Roundwood 0.08m full height',0xebb778,[[.49,.85,.44],[.562,.85,.44],[.562,.77,.44],[.49,.77,.44]]);
 }
}if(id.startsWith('basalt40-')){
 focusFrame=[v.group.children[0]];
 const w=id.endsWith('water'),c=id.endsWith('compare'),s=id.endsWith('seam'),m=id.endsWith('mixed');
 target.y=s?.53:w?.43:.50;az=w?.11:c?.10:s?.44:m?.30:.54;pol=w?1.24:c?1.03:s?.63:m?.90:.93;r=s?4.4:2.3;
 if(w){
  const y=.75,z=.515,x=.515;
  const guide=(name,col,coords)=>{const g=new T.Line(new T.BufferGeometry().setFromPoints(coords.map(p=>new T.Vector3(...p))),new T.LineBasicMaterial({color:col,depthTest:false}));g.name=name;g.renderOrder=30;focusGround.add(g);};
  guide('Audit waterline −0.30m',0x61e3e2,[[-x,y-.044,z],[-x,y,z],[x,y,z],[x,y-.044,z]]);
 }
}if(focusFrame.length&&(portraitFit()||/^(hatch26|craft27|filter28|filter29|solar30|camp31|grill32|carbon33|mithril34|dragon35|drift36|soil37|sand38|blacksoil39|basalt40)-/.test(id)))fitFrame(focusFrame);
 const a=v.data; const de=document.querySelector('#detail');de.replaceChildren();const b=document.createElement('b');
 b.textContent=a.name+'  |  实测 '+fmt(a.actual)+' m  |  目标 '+fmt(a.target)+'  |  占格 '+a.grid;de.append(b,document.createElement('br'),document.createTextNode(a.note));if(a.actual){const jump=document.createElement('a');jump.id='asset-deep-link';jump.href='#asset='+encodeURIComponent(id);jump.textContent='此模型直达链接';de.append(document.createTextNode('　'),jump);}dirty=true;list();
}
function pick(k){stopFly();clearFixtureFocus();clearPair();chosen=k;visibleId=null;const a=[...shapes.values()].filter(v=>k==='总览'||v.data.section===k);
 for(const [j,g] of tabs)g.visible=k==='总览'||j===k;
 if(a.length){const v=a.map(s=>s.group.position);target.set((Math.min(...v.map(x=>x.x))+Math.max(...v.map(x=>x.x)))/2,.6,(Math.min(...v.map(x=>x.z))+Math.max(...v.map(x=>x.z)))/2);
 r=k==='总览'?114:k==='建筑'?55:k==='道具'?41:k==='新版白模'?23:k==='角色'?30:23;}
 az=.26;pol=.95;dirty=true;list();
 shell.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.group===k));
}
function openAsset(raw){
 const id=reviewedCounterparts.get(raw)??raw,v=shapes.get(id);
 if(!v)return false;
 pick(v.data.section);focus(id);
 return true;
}
function openHash(fallback){
 const raw=new URLSearchParams(location.hash.slice(1)).get('asset');
 if(raw&&openAsset(raw))return;
 if(fallback)pick('总览');
}
function list(){
 const t=shell.querySelector('#search').value.trim().toLowerCase(),l=shell.querySelector('#asset-list');l.replaceChildren();
 for(const a of records){
  const linked=reviewedCounterparts.get(a.id),related=linked&&shapes.get(linked).data;
  if(chosen!=='总览'&&a.section!==(chosen==='本批对照'?'新版白模':chosen))continue;
  if(t&&![a.name,a.id,related?.name,linked].some(k=>k?.toLowerCase().includes(t)))continue;
  const b=document.createElement('button');b.dataset.asset=a.id;b.textContent=a.name;b.classList.toggle('on',a.id===visibleId||linked===visibleId);
  const i=document.createElement('em');
  i.textContent=linked?'原版无独立模型 · 新版可看':a.actual?(a.state==='外包盒偏差'?'偏差':''):'缺/待查';
  if(linked){b.classList.add('has-counterpart');b.dataset.counterpart=linked;b.title=a.name+'：'+i.textContent;}
  b.append(i);b.onclick=()=>linked?openAsset(linked):focus(a.id);l.append(b);
 }
}
for(const k of ['总览',...groupDefs.map(d=>d[0]).filter(k=>counts[k])]){const b=document.createElement('button');b.textContent=k;b.dataset.group=k;b.onclick=()=>pick(k);shell.querySelector('#categories').append(b);}
function pair(key){stopFly();
 clearFixtureFocus();clearPair();
 const ids=[key+'-r021',key+'-r3'],v=ids.map(i=>shapes.get(i));if(v.some(x=>!x))return;
 chosen='本批对照';visibleId=null;stage.visible=false;for(const g of tabs.values())g.visible=false;
 comparison=new T.Group();pairId=key;framed=[];comparison.position.set(24,0,44);scene.add(comparison);const floor=rect(20,20,0x354d58);floor.position.y=-.025;comparison.add(floor);const metre=new T.GridHelper(20,20,0x66808b,0x45626f);metre.position.y=-.024;comparison.add(metre);
 v.forEach((rec,i)=>{
   const x=i===0?-2.1:key==='cabin'?2.1:1.5;
   if(rec.data.actual){const model=rec.group.children[0].clone(true);model.position.x+=x;comparison.add(model);framed.push(model);}
   const marker=label(rec.data.actual?(i===0?'旧  ':'新  ')+fmt(rec.data.actual)+' m':(key==='warehouse9'?'旧版无独立三级货仓':key==='palace13'?'旧版无独立水晶宫':'旧版无独立三级模型'),i===0?'#f7ca91':'#d6edf2',2.94);
   marker.position.set(i===0?-2.1:key==='cabin'?2.1:1.5,.19,key==='cabin'?1.75:1.3);comparison.add(marker);framed.push(marker);
   const plinth=rect(2.52,2.1,i===0?0x654d54:0x4c6b6c);plinth.position.set(i===0?-2.1:1.5,-.018,0);comparison.add(plinth);
 });
 const h=human(1.80,0xf3aa56);h.position.set(-.36,0,.3);comparison.add(h);framed.push(h);
 const d=v[1].data;target.copy(comparison.position);target.y=d.actual[2]*.43;target.x-=.26;
 r=['stove','bench','rain','net6','farm6','forge7','alchemy7','feeder8','petnest8'].includes(key)?10.35:key==='cabin'?13.7:key==='warehouse9'?14.9:key==='rack9'?11.5:key==='signal10'?14.5:key==='woodstore10'?12.5:key==='treasure12'?15.3:key==='spring12'?14:key==='palace13'?16.9:key==='lagoon13'?13.8:12.0;az=key==='warehouse9'||key==='woodstore10'?-.31:key==='forge7'||key==='alchemy7'?.22:.04;pol=key==='stove'?1.16:1.29;dirty=true;if(portraitFit())fitPair();list();
 shell.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.group===key));
 const de=document.querySelector('#detail'), st=document.createElement('b');st.textContent=d.name.replace(' · 新白模','')+((key==='forge7'||key==='warehouse9'||key==='palace13')?' ｜ 左侧无独立旧模・右侧为新版・标尺 1.80 m':' ｜ 左旧右新・同一镜头・橙色标尺 1.80 m');
 de.replaceChildren(st,document.createElement('br'),document.createTextNode(d.note));
}
for(const [key,name] of [['stove','石灶台对照'],['lighthouse','灯塔对照'],['shed','草棚对照'],['cabin','木屋对照'],['bench','木工台对照'],['rain','雨水槽对照'],['net6','捞网对照'],['farm6','种植箱对照'],['forge7','锻造炉审片'],['alchemy7','炼制工坊对照'],['feeder8','投喂台对照'],['petnest8','萌宠小窝对照'],['warehouse9','海岛货仓审片'],['rack9','宝箱架对照'],['woodstore10','一级木仓对照'],['signal10','信号塔对照'],['spring12','灵泉池对照'],['treasure12','聚宝坛对照'],['lagoon13','浅海池对照'],['palace13','水晶宫审片']])if(shapes.has(key+'-r3')){
 const b=document.createElement('button');b.textContent=name;b.dataset.group=key;b.onclick=()=>pair(key);const nav=shell.querySelector('#asset-shortcuts');if(key==='lagoon13'||key==='palace13')nav.prepend(b);else nav.append(b);
}
for(const [id,name] of [['manor15-balcony','大宅内凹阳台'],['manor15-stair','大宅楼梯剖面'],['manor15-ext','二级海岛家族大宅']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['nursery14-cut','育婴房内部动线'],['nursery14-r3','一级育婴房'],['eggnest14-fit','三蛋槽验装'],['eggnest14-r3','珊瑚育卵巢']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['chest16-rack','基础宝箱上架'],['chest16-beforeafter','基础宝箱新旧'],['chest16-trio','基础三箱并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['chest17-effects','高阶宝箱光效'],['chest17-rack','六阶宝箱上架'],['chest17-compare','高阶宝箱新旧'],['chest17-line','六阶宝箱并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['enc18-effects','黑箱烟缕试样'],['enc18-compare','奇遇道具新旧'],['enc18-water','海面横漂试样'],['enc18-black','诡异黑箱'],['enc18-bottle','漂流瓶内卷轴']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['water19-jade','灵泉玉瓶近看'],['water19-level','桶内水面对照'],['water19-compare','水源道具新旧'],['water19-row','三款水源并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['raw20-exploded','木捆四板拆审'],['raw20-compare','基础建材新旧'],['raw20-row','三款建材并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['rare21-fx','珊瑚露微光'],['rare21-shafts','晶簇五柱六棱'],['rare21-compare','珍稀特产新旧'],['rare21-row','三款珍稀特产并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['cuisine22-fx','滋补汤暖汽'],['cuisine22-soup','灵泉滋补汤'],['cuisine22-feast','极品海鲜宴'],['cuisine22-row','两款料理并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['care23-section','棉布卷层与丝带'],['care23-soup','温热鱼汤碗'],['care23-cotton','柔软棉布卷'],['care23-row','两款育儿物资并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['learning24-edge','画册书脊与页块'],['learning24-boat','巧手木雕'],['learning24-book','启蒙画册'],['learning24-row','启蒙道具并排']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['dragon35-detail','仙龙竿龙首近看'],['dragon35-compare','仙龙竿同尺对照'],['dragon35-hero','五级仙龙神竿']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['mithril34-detail','秘银竿蓝宝石轮'],['mithril34-compare','秘银竿握柄校正对照'],['mithril34-hero','四级深海秘银竿']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['carbon33-detail','握柄和纺车轮'],['carbon33-compare','碳纤竿同尺对照'],['carbon33-hero','三级碳纤维海钓竿']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['grill32-compare','二级吊锅新旧同尺'],['grill32-hero','二级吊锅与烤网']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['camp31-compare','一级篝火新旧同尺'],['camp31-hero','一级篝火烤鱼架']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['solar30-compare','三级净化器新旧同尺'],['solar30-lvthree','三级净化器 v1.2']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['filter29-compare','二级净化器新旧同尺'],['filter29-lvtwo','二级净化器 v1.2']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['filter28-compare','净化器新旧同尺'],['filter28-lvone','一级净化器 v1.2']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['craft27-colors','秘籍四色封套'],['craft27-rose','莲蓬头通孔'],['craft27-book','功法秘籍'],['craft27-can','蒋玲的浇水壶']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['hatch26-nest','灵珠与萌宠蛋入巢'],['hatch26-eggmotifs','三种萌宠蛋纹'],['hatch26-pearlcolors','灵珠三色'],['hatch26-egg','海洋萌宠蛋'],['hatch26-pearl','人鱼灵珠']])if(shapes.has(id)){
 const button=document.createElement('button');button.textContent=name;button.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(button);
}
for(const [id,name] of [['mini25-detail','迷你鱼竿绑绳与浮漂'],['mini25-compare','鱼竿真实尺寸并排'],['mini25-rod','迷你鱼竿']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
if(shapes.has('palace13-portal')){const b=document.createElement('button');b.textContent='水晶拱门净空';b.onclick=()=>{pick('新版白模');focus('palace13-portal');};shell.querySelector('#asset-shortcuts').prepend(b);}
for(const [id,name] of [['drift36-compare','浮木旧件同尺'],['drift36-seam','浮木四格拼接'],['drift36-water','浮木水线侧看'],['drift36-hero','浮木浅滩块']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
if(shapes.has('seawall11-levels')){
 for(const [id,name] of [['seawall11-outside','合金外角'],['seawall11-inside','合金内角'],['seawall11-levels','三阶防浪并排']]){
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>{pick('新版白模');focus(id);};shell.querySelector('#asset-shortcuts').append(b);
 }
}
if(shapes.has('rack9-fit')){const b=document.createElement('button');b.textContent='六槽圣匣验装';b.onclick=()=>{pick('新版白模');focus('rack9-fit');};shell.querySelector('#asset-shortcuts').append(b);}
for(const [id,name] of [['soil37-compare','泥土旧件同尺'],['soil37-mixed','泥土与浮木齐平'],['soil37-seam','泥土四格拼接'],['soil37-water','泥土水线侧看'],['soil37-hero','常规泥土地块']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['sand38-compare','沙滩旧件同尺'],['sand38-mixed','泥土接沙滩'],['sand38-water','沙滩坡和水线'],['sand38-hero','细软沙滩块']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['blacksoil39-compare','黑土旧件同尺'],['blacksoil39-seam','黑土四格拼接'],['blacksoil39-water','田埂和水线'],['blacksoil39-hero','肥沃黑土地块']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
for(const [id,name] of [['basalt40-compare','火山岩旧件同尺'],['basalt40-mixed','草地与火山岩齐平'],['basalt40-seam','火山岩四格拼接'],['basalt40-water','火山岩水线侧看'],['basalt40-hero','火山岩石地块']])if(shapes.has(id)){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>openAsset(id);shell.querySelector('#asset-shortcuts').prepend(b);
}
if(shapes.has('rain-filter-r5')){
 const b=document.createElement('button');b.textContent='蜂窝滤盖';b.onclick=()=>{pick('新版白模');focus('rain-filter-r5');};shell.querySelector('#asset-shortcuts').append(b);
}
shell.querySelector('#search').oninput=list;
// UE-style hold-to-fly: maintain the orbit representation to preserve the
// exact world-space camera pose when RMB is released.
const flyKeys=new Set(),flightCodes=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE']);
const flyOffset=new T.Vector3(),flyRight=new T.Vector3(),flyDelta=new T.Vector3();
const minPitch=.025,maxPitch=Math.PI-.025;
let fly=null;
spot.tabIndex=-1;
const flyHint=document.createElement('div');flyHint.className='fly-hint';spot.append(flyHint);
const idleHint='按住右键：鼠标转向 · WASD 移动 · Q/E 升降';
function showFlyHint(){flyHint.textContent=fly?'飞行视角 · WASD 移动 · Q/E 升降 · 滚轮调速 '+fly.speed.toFixed(2)+' m/s':idleHint;}
showFlyHint();
function orbitOffset(out){return out.set(Math.sin(pol)*Math.sin(az),Math.cos(pol),Math.sin(pol)*Math.cos(az));}
function turnFly(dx,dy){
 if(!dx&&!dy)return;
 // Recover the old eye position and rebuild the pivot in front of it.
 target.addScaledVector(orbitOffset(flyOffset),r);
 az-=dx*.0035;pol=Math.max(minPitch,Math.min(maxPitch,pol-dy*.0035));
 target.addScaledVector(orbitOffset(flyOffset),-r);dirty=true;
}
function startFly(e){
 if(fly)return;
 drag=null;flyKeys.clear();spot.focus({preventScroll:true});
 fly={id:e.pointerId,x:e.clientX,y:e.clientY,locked:false,speed:Math.max(.12,Math.min(35,r*.75))};
 spot.classList.add('fly-active');showFlyHint();
 try{spot.setPointerCapture(e.pointerId);}catch(_){}
 // Use pointer lock for unbounded mouse motion; capture is the fallback.
 try{const pending=spot.requestPointerLock?.();pending?.catch(()=>{});}catch(_){}
}
function stopFly(){
 if(!fly)return;
 const id=fly.id;fly=null;flyKeys.clear();drag=null;
 spot.classList.remove('fly-active');showFlyHint();
 if(document.pointerLockElement===spot)document.exitPointerLock();
 try{if(spot.hasPointerCapture(id))spot.releasePointerCapture(id);}catch(_){}
}
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement===spot){if(fly)fly.locked=true;else document.exitPointerLock();}
 else if(fly?.locked)stopFly();
});
document.addEventListener('mousemove',e=>{
 if(!fly||document.pointerLockElement!==spot)return;
 if(!(e.buttons&2)){stopFly();return;}
 turnFly(e.movementX||0,e.movementY||0);
});
window.addEventListener('mouseup',e=>{if(e.button===2)stopFly();},true);
window.addEventListener('blur',()=>{drag=null;stopFly();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){drag=null;stopFly();}});
window.addEventListener('keydown',e=>{
 if(!fly)return;
 if(e.code==='Escape'){stopFly();return;}
 if(!flightCodes.has(e.code))return;
 e.preventDefault();e.stopImmediatePropagation();flyKeys.add(e.code);
},true);
window.addEventListener('keyup',e=>{
 if(!fly||!flightCodes.has(e.code))return;
 e.preventDefault();e.stopImmediatePropagation();flyKeys.delete(e.code);
},true);
function stepFly(dt){
 if(!fly||!flyKeys.size||dt<=0)return;
 const axis=(plus,minus)=>Number(flyKeys.has(plus))-Number(flyKeys.has(minus));
 const forward=axis('KeyW','KeyS'),side=axis('KeyD','KeyA'),vertical=axis('KeyE','KeyQ');
 flyDelta.set(0,vertical,0).addScaledVector(orbitOffset(flyOffset),-forward)
  .addScaledVector(flyRight.set(Math.cos(az),0,-Math.sin(az)),side);
 const length=flyDelta.length();if(length<1e-8)return;
 target.addScaledVector(flyDelta,fly.speed*dt/length);dirty=true;
}
spot.addEventListener('contextmenu',e=>e.preventDefault());
spot.onpointerdown=e=>{
 if(e.pointerType==='mouse'&&e.button===2){e.preventDefault();startFly(e);return;}
 if(fly||e.button!==0)return;
 drag={x:e.clientX,y:e.clientY,shift:e.shiftKey};spot.setPointerCapture(e.pointerId);
};
spot.onpointerup=e=>{if(fly&&(e.button===2||!(e.buttons&2)))stopFly();drag=null;};
spot.onpointercancel=()=>{drag=null;stopFly();};
spot.onpointermove=e=>{
 if(fly){
  if(document.pointerLockElement===spot||e.pointerId!==fly.id)return;
  if(!(e.buttons&2)){stopFly();return;}
  turnFly(e.clientX-fly.x,e.clientY-fly.y);fly.x=e.clientX;fly.y=e.clientY;return;
 }
 if(!drag)return;
 if(drag.shift){target.x-=(e.clientX-drag.x)*r*.0012;target.z+=(e.clientY-drag.y)*r*.0012;}
 else{az-=(e.clientX-drag.x)*.006;pol=Math.max(minPitch,Math.min(maxPitch,pol-(e.clientY-drag.y)*.009));}
 drag.x=e.clientX;drag.y=e.clientY;dirty=true;
};
spot.addEventListener('wheel',e=>{
 e.preventDefault();
 if(fly){const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?spot.clientHeight:1);fly.speed=Math.max(.05,Math.min(100,fly.speed*Math.exp(-dy*.0025)));showFlyHint();return;}
 r=Math.min(165,Math.max(.12,r*Math.exp(e.deltaY*.0012)));dirty=true;
},{passive:false});
function framingPoints(objects=framed){
 const points=[];comparison?.updateMatrixWorld(true);focusGround?.updateMatrixWorld(true);
 for(const o of objects){
  if(o.isSprite){const c=o.getWorldPosition(new T.Vector3()),d=o.getWorldScale(new T.Vector3());for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])points.push(new T.Vector3(c.x+d.x*.5*x,c.y+d.y*.5*y,c.z+d.x*.13*z));}
  else{const b=new T.Box3().setFromObject(o);for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(new T.Vector3(x,y,z));}
 }return points;
}
function portraitFit(){return matchMedia("(max-width: 820px) and (orientation: portrait)").matches||spot.clientWidth<spot.clientHeight;}
function fitPair(){if(comparison)fitFrame(framed);}
function fitFrame(objects){
 if(!objects.length||!spot.clientWidth||!spot.clientHeight)return;
 const pts=framingPoints(objects),bb=new T.Box3().setFromPoints(pts);bb.getCenter(target);
 cam.aspect=spot.clientWidth/spot.clientHeight;cam.updateProjectionMatrix();const turn=new T.Vector3(Math.sin(pol)*Math.sin(az),Math.cos(pol),Math.sin(pol)*Math.cos(az));
 const fit=(d)=>{cam.position.copy(target).addScaledVector(turn,d);cam.lookAt(target);cam.updateMatrixWorld(true);return pts.every(p=>{const v=p.clone().project(cam);return Math.abs(v.x)<=.85&&Math.abs(v.y)<=.80&&v.z<1;});};
 let a=/^(drift36|soil37|sand38|blacksoil39|basalt40)-/.test(visibleId||'')?.50:/^(carbon33|mithril34|dragon35|drift36|soil37|sand38|blacksoil39|basalt40)-detail$/.test(visibleId||'')?.17:visibleId?.startsWith('craft27-')?.075:visibleId?.startsWith('hatch26-')?.40:1.6,b=64;for(let i=0;i<18;i++){const m=(a+b)*.5;if(fit(m))b=m;else a=m;}
 r=b;dirty=true;
}
shell.querySelector('#fit-view').onclick=()=>{if(pairId){const k=pairId;pair(k);fitPair();}else if(visibleId){focus(visibleId);if(focusFrame.length)fitFrame(focusFrame);}else pick(chosen);};
new ResizeObserver(()=>{const isPortrait=portraitFit();if(!fly){if(comparison&&(isPortrait||portrait))fitPair();else if(focusFrame.length&&(isPortrait||portrait))fitFrame(focusFrame);}portrait=isPortrait;dirty=true;}).observe(spot);
openHash(true);window.addEventListener('hashchange',()=>openHash(true));let lastFrame=performance.now();const run=(now)=>{const dt=Math.max(0,Math.min(.1,(now-lastFrame)/1000));lastFrame=now;stepFly(dt);draw();requestAnimationFrame(run);};run(lastFrame);
for(let i=1;i<=8;i++)setTimeout(()=>{dirty=true},i*260);
window.__G01Review={records,reviewedCounterparts:Object.fromEntries(reviewedCounterparts),tileStep,focus,pick,pair,state:()=>({shown:chosen,focused:visibleId,focusDistance:r,counts}),cameraState:()=>({position:cam.position.toArray(),target:target.toArray(),flying:!!fly,speed:fly?.speed??null}),bounds:exact,pairedProjection:()=>framingPoints().map(p=>p.project(cam).toArray()),focusProjection:()=>framingPoints(focusFrame).map(p=>p.project(cam).toArray())};
}
window.G01ReviewVillaModel=function(T){
 const colors={stone:0x82939a,deck:0x9c8876,wood:0xa7805e,steel:0x5a6d77,alloy:0xdbe2e0,wall:0xb1bab9,fabric:0x779797};
 const g=new T.Group(),mt=Object.fromEntries(Object.entries(colors).map(([a,b])=>[a,new T.MeshStandardMaterial({color:b,roughness:.84})]));
 for(const [k,c] of [['glass',0x92cfd2],['rail',0xb6e0e5]])mt[k]=new T.MeshStandardMaterial({color:c,transparent:true,opacity:k==='glass'?.24:.30,side:T.DoubleSide,depthWrite:false,roughness:.18});
 for(const a of window.G01VillaV12.parts){
  if(a.name==='Sunken base plate')continue;
  let b;
  if(a.kind==='box')b=new T.BoxGeometry(...a.dim);
  else{b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(a.verts.flat(),3));b.setIndex(a.faces.flatMap(([i,j,k,l])=>[i,j,k,i,k,l]));b.computeVertexNormals();}
  const o=new T.Mesh(b,mt[a.mat]);o.position.fromArray(a.pos);o.rotation.y=a.angle??0;o.rotation.x=a.slope??0;o.name=a.name;if(a.kind==='pane')o.renderOrder=5;
  // Audit prototype deliberately avoids authored UV unwrap and textures.
  b.deleteAttribute('uv');g.add(o);
 }
 return g;
};
