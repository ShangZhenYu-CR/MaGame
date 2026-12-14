const families=[...new Set(Object.values(moves).map(m=>m[0]))]
const familyMoves=family=>Object.keys(moves).filter(id=>moves[id][0]===family)
function remembered(family){
  const id=localStorage.getItem('g01.form.'+family)
  return familyMoves(family).includes(id)?id:familyMoves(family)[0]
}
function equip(id){
  const family=moves[id][0]
  localStorage.setItem('g01.family',family)
  localStorage.setItem('g01.form.'+family,id)
}
function initialForm(){
  return remembered(localStorage.getItem('g01.family')||'单手剑')
}
function autoSequence(family){
  return family==='单手剑'?['mixOne','mixBack','qSlash','mixSlash']:familyMoves(family)
}
function formSequence(id){
  const family=moves[id][0]
  const group=familyMoves(family)
  const saved=localStorage.getItem('g01.chain.'+family)
  if(saved==='repeat')return [id]
  if(saved){
    const chosen=saved.split(',').filter(k=>group.includes(k))
    if(chosen.includes(id))return chosen
  }
  return autoSequence(family)
}
function followingForm(start,played){
  const list=formSequence(start)
  const i=list.indexOf(played)
  return i<0?start:list[(i+1)%list.length]
}
function installGear(){
  let pending
  const family=$('family'),form=$('form')
  for(const f of families)family.add(new Option(f,f))
  function select(id,persist=true){
    family.value=moves[id][0]
    form.replaceChildren(...familyMoves(family.value).map(k=>new Option(moves[k][1],k)))
    form.value=id
    if(motion||fieldAction){
      pending={id,persist}
      show('收招后切换 · '+moves[id][1])
      return
    }
    pending=null
    activeForm=id
    resume=null
    if(persist)equip(id)
    reverseCut=false
    lastCut=-2
  }
  family.onchange=()=>select(remembered(family.value))
  form.onchange=()=>select(form.value)
  for(const field of [family,form]){

    field.addEventListener('change',()=>field.blur())
  }
  select(initialForm(),false)
  window.addEventListener('storage',e=>{
    if(e.key==='g01.family'||e.key?.startsWith('g01.form.'))select(initialForm(),false)
  })
  window.addEventListener('keydown',e=>{
    if(e.repeat||e.target.tagName==='SELECT')return
    if(e.code==='KeyQ')select(remembered(families[(family.selectedIndex+1)%families.length]))
    if(e.code==='KeyR')select(form.options[(form.selectedIndex+1)%form.length].value)
  })
  return ()=>{if(pending&&!motion&&!fieldAction)select(pending.id,pending.persist)}
}


