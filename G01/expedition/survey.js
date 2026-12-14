const surveyStops=[
  ['全岛',0,1,1,0,1.17,65],
  [plan.sites[0],-32,west-3,islandType==='coast'?5:islandType==='jungle'?4.62:3.1,.225,.31,islandType==='coast'?17:islandType==='jungle'?16:14],
  islandType==='desert'?[plan.goal,0,-26,gateY+10-height(0,-26),.36,.28,47]:[plan.goal,0,-11,3.26,-.11,.23,islandType==='jungle'?9:islandType==='coast'?11:15.5],
  [plan.sites[1],32,east-3,2.05,-.22,.32,11.4],
  [zone.region,plan.spine[3][0],plan.spine[3][1],.9,.55,.49,11]
]
let surveying=false,surveyYaw=0,surveyPitch=0,surveyDistance=0,surveyClock=0
const surveyTarget=V()
const playFog=scene.fog.density
const surveyLinks=$('sights')
function flyTo(index){
  if(!ready)return
  if(!surveying){
    surveying=true
    surveyClock=time
    document.body.classList.add('survey')
    keys.clear()
    attackPointer=null
    stick.set(0,0)
    for(const e of enemies)e.bar.visible=false
  }
  const [,x,z,lift,a,b,d]=surveyStops[index]
  surveyTarget.set(x,height(x,z)+lift,z)
  surveyYaw=a
  surveyPitch=b
  surveyDistance=index===0?Math.min(106,Math.max(55,102/camera.aspect)):d
  for(const button of surveyLinks.children)button.setAttribute('aria-pressed',String(Number(button.value)===index))
}
for(const [i,[title]] of surveyStops.entries()){
  const button=document.createElement('button')
  button.value=i
  button.textContent=title
  button.onclick=()=>flyTo(i)
  surveyLinks.append(button)
}
function exitSurvey(){
  surveying=false
  document.body.classList.remove('survey')
  scene.fog.density=playFog
  for(const e of enemies)e.bar.visible=true
  meadowTime.value=time
  cameraRelease=time+1
}
$('survey').onclick=()=>flyTo(0)
$('resume').onclick=exitSurvey
function surveyFrame(dt){
  surveyClock+=dt
  meadowTime.value=surveyClock
  scene.fog.density=playFog*Math.min(1,14/surveyDistance)
  const span=surveyDistance*Math.cos(surveyPitch)
  camera.position.copy(surveyTarget).add(V(span*Math.sin(surveyYaw),surveyDistance*Math.sin(surveyPitch),span*Math.cos(surveyYaw)))
  camera.lookAt(surveyTarget)
  if(islandType==='forest')tower.userData.rotor.rotation.z=surveyClock*.36
}
