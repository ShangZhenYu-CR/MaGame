const archipelago={
  coast:{name:'失落的椰林遗迹',label:'普通',region:'椰林岔路',seed:121},
  jungle:{name:'雾藤雨林',label:'丛林',region:'垂藤谷',seed:324,asset:'板根榕与垂藤',soil:[0xc9b478,0x579340,0x235d47,0xaf905d],rock:0x344747,sky:0x96d9cb,fog:0x94ccba,bend:2.6,rise:.82},
  forest:{name:'金杉高地',label:'森林',region:'金杉岭',seed:547,asset:'高地针叶杉',soil:[0xe1c88e,0xb6ae52,0x627740,0xc39761],rock:0x49434a,sky:0x9dccef,fog:0xffe2b3,bend:-2.1,rise:1.45},
  desert:{name:'赤砂风廊',label:'沙漠',region:'月牙沙丘',seed:968,asset:'开花仙人掌',soil:[0xefd097,0xdba05e,0xb96942,0xf2c581],rock:0x914732,sky:0x88caec,fog:0xffdab0,bend:3,rise:1.72},
  ice:{name:'霜海冰脊',label:'冰山',region:'蓝冰裂谷',seed:742,asset:'蓝冰棱簇',soil:[0xb1d9e4,0xe1f1fe,0x81b6d8,0x96c6e0],rock:0x6597ba,sky:0xb5dafa,fog:0xe2f5ff,bend:-2.8,rise:1.22},
  lava:{name:'熔心火山',label:'火山',region:'余烬坡',seed:861,asset:'熔岩玄武柱',soil:[0x756166,0x51414a,0x272537,0x96604c],rock:0x302633,sky:0xb66b65,fog:0xe19872,bend:1.9,rise:1.05}
}
function biomeProp(v,type,x,z,size){
  if(type==='forest'||type==='jungle')woodland(v,type,x,z,size)
  else if(type==='desert')floweringCactus(v,x,z,size)
  else shardField(v,type,x,z,size)
}
function islandMarker(root,type,h){
  const {rock}=archipelago[type]
  function tier(y,top,bottom,length,color,finish=Finish.stone,sides=6){
    const m=part(root,new THREE.CylinderGeometry(top,bottom,length,sides),color,0,y,0)
    if(sides===4)m.rotation.y=Math.PI/4
    return coated(m,finish)
  }
  const timber=type==='forest'||type==='jungle'
  const accent={jungle:0x37e5ad,forest:0xffac32,desert:0xffbf46,ice:0x7eeeff,lava:0xff4b10}[type]
  tier(.26,.64,.78,.52,rock)
  if(timber){
    tier(.48+h*.5,.27,.44,h,0x77432a,Finish.bark,9)
    for(const y of [.63,h+.36])tier(y,.46,.46,.15,0xb58c55,Finish.rope)
    for(const side of [-1,1]){
      const wing=box(root,0x723928,side*.44,h+.44,0,.87,.17,.4)
      wing.rotation.z=side*.35
      coated(wing,Finish.timber)
    }
    tier(h+.75,.42,.38,.63,accent,Finish.crystal)
    tier(h+1.25,.07,.72,.48,type==='forest'?0x354956:0x28654a,Finish.stone)
  }else if(type==='desert'){
    tier(.46+h*.5,.43,.74,h,0xbf7850,Finish.stone,4)
    for(const y of [.58,h+.45])tier(y,.72,.72,.125,0xd39639,Finish.metal,4)
    tier(h+.83,.025,.65,.69,accent,Finish.metal,4)
    for(let i=0;i<3;i++){
      const mark=box(root,0x22677a,0,h+.16-i*.31,.35+i*.04,.17,.17,.085)
      mark.rotation.z=.785
      coated(mark,Finish.metal)
    }
  }else{
    const ice=type==='ice'
    tier(.43+h*.46,.44,.64,h*.92,rock)
    tier(h*.92+.5,.48,.48,.16,accent,Finish.crystal)
    for(let i=-1;i<=1;i++){
      const tooth=tier(h*.92+.78,.02,.27,i?.94:1.7,ice?0x9deaff:0x362337,ice?Finish.crystal:Finish.stone,5)
      tooth.position.x=i*.39
      tooth.rotation.z=-i*.32
    }
    coated(box(root,accent,0,h*.5+.39,.49,.092,h*.56,.11),Finish.crystal)
  }
  combineStatic(root)
}
