const $=id=>document.getElementById(id)
const map=$('map'),ctx=$('overlay').getContext('2d')
let width,height,pixelRatio,focal,picks=[],dirty=true
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
const minZoom=Number($('slide').min),maxZoom=Number($('slide').max)
const homeDistance=1550, center=vec(),up=vec(0,0,1)
const earth=byName("Earth")
const earthDistance=()=>earth.size*focal/(Math.min(width,height)*.425)
function systemScale(){
  // Restore the exaggerated planetary sizes as the player pulls away from Earth.
  if(revealed)return 1
  const offset=center.distanceTo(xyz(earth))/earth.size
  const t=clamp(Math.max(offset,(distance()/earthDistance()-1.01)/1.12))
  return t*t*(3-2*t)
}
let earthYaw=0
let yaw=0,pitch=.435,zoom=0,transition=null,focus=null,panMode=false,paths=true
const distance=()=>homeDistance/2**zoom
const level=d=>clamp(Math.log2(homeDistance/d),minZoom,maxZoom)
function createRenderer(){
  try{return initSpace(map)}
  catch(error){
    $('unavailable').showModal()
    throw error
  }
}
const spaces=createRenderer()
const {camera,renderer}=spaces
const keys=new Set()
const today=dayKey(), rounds=dailyRows(today)
const targets=rounds.map(([name])=>byName(name))
let round=0,results=[],pin=null,revealed=false
const saveKey='spacetap.daily.v2'
function saveDaily(){
  try{localStorage.setItem(saveKey,JSON.stringify({today,rounds,results}))}catch{}
}
function resume(){
  let data
  try{data=JSON.parse(localStorage.getItem(saveKey))}catch{}
  if(data?.today===today&&JSON.stringify(data.rounds)===JSON.stringify(rounds)
      &&Array.isArray(data.results)&&data.results.length<=5&&data.results.every(n=>Number.isInteger(n)&&n>=0&&n<=1000)){
    results=data.results
    if(results.length===5){round=4;startRound();showResults();return}
    round=results.length
  }
  startRound()
}
function checkDay(){
  if(dayKey()!==today)location.reload()
}
setInterval(checkDay,15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkDay()})
let sound=true, audioContext
const total=()=>results.reduce((sum,n)=>sum+n,0)
const target=()=>targets[round]

const distanceLabel=ly=>ly>=1e6?(ly/1e6).toFixed(2)+'M ly':ly.toLocaleString('en-US',{maximumFractionDigits:2})+' ly'

function tone(notes) {
  if(!sound||!window.AudioContext)return
  audioContext??=new AudioContext()
  if(audioContext.state==='suspended')audioContext.resume()
  notes.forEach((f,i)=>{
    const osc=audioContext.createOscillator(), gain=audioContext.createGain()
    const t=audioContext.currentTime+i*.085
    osc.type='sine';osc.frequency.value=f
    gain.gain.setValueAtTime(.09,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.17)
    osc.connect(gain).connect(audioContext.destination)
    osc.start(t);osc.stop(t+.18)
  })
}

function syncCamera(){
  const d=distance()
  camera.position.set(Math.sin(yaw)*Math.cos(pitch),-Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch)).multiplyScalar(d).add(center)
  // Keep the eye outside a planet's surface even on a free-flight approach.
  for(const o of planets){
    const body=xyz(o), gap=camera.position.distanceTo(body), safe=o.size*.525
    if(gap<safe){
      const v=camera.position.clone().sub(body)
      if(v.lengthSq()<1e-8)v.set(0,-1,0)
      camera.position.copy(body).add(v.setLength(safe))
    }
  }
  camera.up.copy(up)
  camera.lookAt(center)
  const portrait=clamp((height/width-1.15)/.58)
  camera.rotateZ(-.145-portrait*.96)
  // Keep the entire catalog in range even when focusing on a nearby object.
  camera.near=d*.00025
  camera.far=Math.max(d*90,camera.position.length()+660000)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function resize(){
  const atHome=focus===earth&&!transition&&!revealed&&Math.abs(zoom-level(earthDistance()))<.001
  width=map.clientWidth;height=map.clientHeight
  pixelRatio=Math.min(1.8,devicePixelRatio||1)
  renderer.setPixelRatio(pixelRatio)
  renderer.setSize(width,height,false)
  $('overlay').width=width*pixelRatio;$('overlay').height=height*pixelRatio
  ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0)
  camera.aspect=width/height
  focal=Math.min(width*(1.04+.54*clamp((height/width-1.15)/.58)),height*1.88)
  camera.fov=2*Math.atan(height/2/focal)*180/Math.PI
  if(atHome)zoom=level(earthDistance())
  syncCamera()
  updateScale();dirty=true
  fitTitle()
  if(revealed)frameAnswer()
}
function orientSky(){
  const view=new T.Matrix3().setFromMatrix4(camera.matrixWorldInverse)
  const roll=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationZ(-.44))
  const flip=new T.Matrix3().set(1,0,0,0,1,0,0,0,-1)
  spaces.skyOrientation.copy(flip).multiply(roll).multiply(view)
}
function updateScale(){
  $('slide').value=zoom
  const mag=2**zoom
  $('zoom').value=mag.toFixed(mag<.001?4:mag<.1?3:2)+'×'

  $('closer').disabled=zoom>=maxZoom-.001
  $('farther').disabled=zoom<=minZoom+.001
  dirty=true
}
function fly(to,z,ms=620,reset=false){
  const dest=to.clone().clampLength(0,650000)
  const endZoom=clamp(z,minZoom,maxZoom)
  if(reducedMotion||!ms){
    center.copy(dest);zoom=endZoom;transition=null
    if(reset){yaw=earthYaw;pitch=.34}
    updateScale();syncCamera()
    return
  }
  transition={start:performance.now(),ms,dest,endZoom,from:center.clone(),fromZoom:zoom,
    yaw:Math.atan2(Math.sin(yaw-earthYaw),Math.cos(yaw-earthYaw)),pitch,reset}
}
function animateCamera(now){
  const a=transition
  const t=clamp((now-a.start)/a.ms)
  const k=t*t*(3-2*t)
  zoom=T.MathUtils.lerp(a.fromZoom,a.endZoom,k)
  // Travel in the current view's units to keep a destination visible during a dive.
  const progress=a.fromZoom>a.endZoom?k*2**(zoom-a.fromZoom):1-(1-k)*2**(zoom-a.endZoom)
  center.lerpVectors(a.from,a.dest,progress)
  if(a.reset){yaw=earthYaw+a.yaw*(1-k);pitch=T.MathUtils.lerp(a.pitch,.34,k)}
  if(t===1)transition=null
  updateScale()
}
function hit(p,tol=1,detailed=true){
  const prominent=picks.find(b=>Math.hypot(b.x-p.x,b.y-p.y)<=Math.max(6,b.r*tol))
  if(!detailed)return prominent
  if(prominent&&Math.hypot(prominent.x-p.x,prominent.y-p.y)<2)return prominent
  const small=spaces.pick(p,width,height,focal)
  return small&&(!prominent||small.depth<prominent.depth)?small:prominent
}
function viewOffset(x,y){
  return vec(x,-y,0).multiplyScalar(distance()/focal).applyQuaternion(camera.quaternion)
}
function world(p){
  return center.clone().add(viewOffset(p.x-width/2,p.y-height/2))
}
function zoomAt(value,p,instant=false){
  const wanted=clamp(value,minZoom,maxZoom)
  let destination=center.clone()
  if(wanted>zoom){
    const b=p?hit(p,1.25,false):null
    if(!focus&&center.length()<1&&(!p||b?.o===planets[0]))focus=planets[0]
    if(b)focus=b.o
    else if(p && focus){
      const b=focus.index!==undefined?{...screen(xyz(focus)),r:10}:picks.find(b=>b.o===focus)
      if(!b||Math.hypot(p.x-b.x,p.y-b.y)>b.r+55)focus=null
    }
    if(focus){
      destination.copy(xyz(focus))
      const stop=level(focus.ly?focus.radius*(focus.index!==undefined?.001:.009):focus.size*.85)
      if(wanted>stop)value=stop
    }else if(p){
      destination.lerp(world(p),1-2**(zoom-wanted))
    }
  }else{
    const d=homeDistance/2**wanted
    if(focus && d>Math.max(950,focus.radius*1.2))focus=null
    if(!focus&&d>homeDistance*.85)destination.multiplyScalar(2**(wanted-zoom))
  }
  fly(destination,value,instant?0:240)
}
function flyTo(o){
  focus=o
  const approach=o.index!==undefined?.029:.14
  fly(xyz(o),level(o.ly?o.radius*Math.min(approach,focal/4400):o.size*focal/(Math.min(width,height)*.46)),840)
}
function returnToEarth(ms){
  focus=earth
  earthYaw=Math.atan2(earth.y,earth.x)-Math.PI/2+1.22
  fly(xyz(earth),level(earthDistance()),ms,true)
}
function home(){
  if(revealed){frameAnswer(true);return}
  returnToEarth(700)
}
function startRound(){
  keys.clear();picks=[]
  focus=null;pin=null;revealed=false;keyboard=false;lastTap=null
  $('number').textContent=round+1
  $('score').textContent=total().toLocaleString('en-US')
  Array.from($('steps').children).forEach((s,i)=>s.classList.toggle('done',i<=round))
  const utc=rounds[round][1]
  spaces.setDate(utc)
  $('target').textContent=target().name.replace(/^\((\d+)\)$/, 'Asteroid $1')
  $('clue').textContent=hint(utc)
  $('clue').dateTime=utc
  $('quips').textContent=['Hope that helps.','That should narrow it down.','You’ve got this. Probably.','Allow for traffic.','Practically a giveaway.'][round]
  $('verb').textContent='FIND'
  $('feedback').hidden=true
  document.querySelector('.action').hidden=false
  $('notice').textContent=''
  returnToEarth(0)
  fitTitle()
}
function fitTitle(){
  $('target').style.fontSize=''
  const rect=$('target').getBoundingClientRect()
  const maxWidth=Math.min(width*.9,750)
  if(rect.width>maxWidth)$('target').style.fontSize=parseFloat(getComputedStyle($('target')).fontSize)*maxWidth/rect.width+'px'
}

function screen(p){
  const v=p.clone().project(camera)
  return {x:(1+v.x)*width/2,y:(1-v.y)*height/2,behind:Math.abs(v.z)>1}
}
function marker(p,color){
  const {x,y,behind}=screen(p)
  if(behind)return
  ctx.save();ctx.translate(x,y);ctx.shadowColor='#020711';ctx.shadowBlur=6
  ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-2,-5,-13,-14,-13,-22)
  ctx.arc(0,-22,13,Math.PI,2*Math.PI)
  ctx.bezierCurveTo(13,-14,2,-5,0,0)
  ctx.moveTo(5,-22);ctx.arc(0,-22,5,0,TAU);ctx.fillStyle=color;ctx.fill('evenodd')

  ctx.restore()
}
function drawHUD(){
  ctx.clearRect(0,0,width,height)
  if(revealed){
    const a=screen(pin),b=screen(xyz(target()))
    if(!a.behind&&!b.behind){
      ctx.save();ctx.strokeStyle='#ffdc92';ctx.lineWidth=1.7;ctx.setLineDash([5,5])
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore()
    }
    marker(pin,'#78e5ff')
    marker(xyz(target()),'#ffdf8c')
  }else if(pin)marker(pin,'#73e7ff')
  if(keyboard){
    ctx.strokeStyle='#d3f8ff';ctx.lineWidth=1.5
    ctx.beginPath();ctx.arc(width/2,height/2,10,0,TAU);ctx.stroke()
  }
}
let lastFrame=0
function draw(now){
  requestAnimationFrame(draw)
  const dt=Math.min(.05,(now-lastFrame)*.001)
  if(keys.size)navigate(dt)
  if(transition)animateCamera(now)
  if(!dirty&&(reducedMotion||document.querySelector('dialog[open]')||now-lastFrame<40))return
  lastFrame=now;dirty=false
  syncCamera()
  picks=spaces.render(reducedMotion?0:now*.001,distance(),focal,paths,systemScale())
  drawHUD()
}
function place(p){
  if(revealed)return
  const b=hit(p)
  pin=b?xyz(b.o):world(p)
  pin.picked=b?.o
  $('notice').textContent=''
  tone([440,660]);dirty=true
}
function frameAnswer(animate=false){
  const o=target(),answer=xyz(o)
  const mid=answer.clone().lerp(pin,.5)
  const dist=pin.distanceTo(answer)
  const d=Math.max(dist*1.55,dist*focal/(Math.min(width,height)*.44),
    o.ly?o.radius*.28:o.size*focal/(Math.min(width,height)*.245))
  focus=dist===0?o:null
  fly(mid,level(d),animate?720:0)
}
let noticeTimer
function submit(){
  if(revealed)return
  if(!pin){
    $('notice').textContent='Place a pin on the map first'
    clearTimeout(noticeTimer)
    noticeTimer=setTimeout(()=>$('notice').textContent='',2300)
    return
  }
  revealed=true;keyboard=false
  const o=target()
  const score=points(o,pin)
  results.push(score)
  saveDaily()
  $('score').textContent=total().toLocaleString('en-US')
  $('verb').textContent='ANSWER'
  $('picked').hidden=pin.picked===o
  $('picked').textContent=pin.picked?'That was '+pin.picked.name+'.':'You pinned empty space.'
  $('outcome').textContent=(score===1000?'Bullseye! ':score>=750?'So close! ':score>=350?'In orbit! ':'Lost in space! ')+'+'+score
  $('detail').textContent=o.type+' · '+(o.ly?distanceLabel(o.ly)+' away':o.au.toLocaleString('en-US',{maximumFractionDigits:3})+' AU from the Sun')
  document.querySelector('.action').hidden=true
  $('feedback').hidden=false
  $('next').firstElementChild.textContent=round===4?'See Results':'Next Round'
  frameAnswer(true)
  tone(score>740?[523,659,784,1047]:[392,330,262])
}
function advance(){
  if(round<4){
    round++;startRound();tone([440,587])
  }else showResults()
}
function scoreSummary(scores){
  const lines=scores.map((score,i)=>'Round '+(i+1)+': '+score.toLocaleString('en-US'))
  lines.push('Total: '+scores.reduce((sum,n)=>sum+n,0).toLocaleString('en-US')+' / 5,000')
  return lines.join('\n')
}
$('copyScore').onclick=async()=>{
  const text=scoreSummary(results)
  try{
    await navigator.clipboard.writeText(text)
    $('copyScore').textContent='Score copied!'
    $('scoreText').hidden=true
  }catch{
    const field=$('scoreText')
    field.value=text
    field.hidden=false
    field.focus()
    field.select()
    $('copyScore').textContent='Copy manually below'
  }
}
function showResults(){
    $('copyScore').textContent='Copy score'
    $('scoreText').hidden=true
    $('final').textContent=total().toLocaleString('en-US')
    $('breakdown').replaceChildren(...targets.map((o,i)=>{
      const row=document.createElement('div')
      const index=document.createElement('span'),score=document.createElement('b')
      index.textContent='0'+(i+1);score.textContent=results[i]
      row.append(index,o.name,score)
      return row
    }))
    $('results').showModal();tone([523,659,784,1047,784,1047])
}
$('results').oncancel=e=>e.preventDefault()
$('lock').onclick=submit
$('next').onclick=advance
$('restart').onclick=()=>{
  $('results').close()
  round=0;results=[];startRound();saveDaily();tone([392,523])
}
$('help').onclick=()=>{keys.clear();$('guide').showModal()}
for(const b of document.querySelectorAll('#guide button'))b.onclick=()=>$('guide').close()
$('guide').onclick=e=>{if(e.target===$('guide')&&!e.target.matches(':hover'))e.target.close()}
function setToggle(id,icon,title){
  $(id).querySelector('use').setAttribute('href','#'+icon)
  $(id).ariaLabel=$(id).title=title
}
$('audio').onclick=()=>{
  sound=!sound
  setToggle('audio',sound?'sound':'silent',sound?'Mute sound':'Enable sound')
  tone([523,784])
}
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>setToggle('fullscreen',document.fullscreenElement?'exit':'full',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen')

const pendingZoom=()=>transition?.endZoom??zoom
$('closer').onclick=()=>zoomAt(pendingZoom()+.72)
$('farther').onclick=()=>zoomAt(pendingZoom()-.72)
$('home').onclick=home
$('slide').oninput=e=>zoomAt(Number(e.target.value),null,true)
$('paths').onclick=()=>{
  paths=!paths;$('paths').setAttribute('aria-pressed',String(paths));dirty=true
}
$('pan').onclick=()=>{
  panMode=!panMode;$('pan').setAttribute('aria-pressed',String(panMode))
  $('dragText').textContent=panMode?'Drag to pan':'Drag to orbit'
}
function navigate(dt){
  const axis=(p,n)=>Number(keys.has(p))-Number(keys.has(n))
  const delta=vec(axis('d','a'),axis('e','q'),axis('s','w')).applyQuaternion(camera.quaternion)
  center.addScaledVector(delta,distance()*dt*.65).clampLength(0,650000)
  transition=null;focus=null;updateScale()
}
const pointers=new Map()
let gesture=null
let drag=false,down,keyboard=false,lastTap=null
const local=e=>({x:e.clientX,y:e.clientY-map.getBoundingClientRect().top})
function pinch(){
  const [a,b]=pointers.values()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(32,Math.hypot(a.x-b.x,a.y-b.y))}
}
function pan(dx,dy){
  center.sub(viewOffset(dx,dy)).clampLength(0,650000)
  focus=null;transition=null;updateScale()
}
map.oncontextmenu=e=>e.preventDefault()
map.onpointerdown=e=>{
  if((e.button!==0&&e.button!==2)||pointers.size>=2)return
  transition=null;keyboard=false;dirty=true
  map.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,local(e))
  drag=pointers.size>1||e.button===2;down=local(e)
  if(pointers.size===2){
    const start=pinch()
    gesture={start,zoom,anchor:world(start),scaling:false}
    lastTap=null
  }
}
map.onpointermove=e=>{
  const prev=pointers.get(e.pointerId)
  const p=local(e)
  if(!prev){map.style.cursor=hit(p,1,false)?'pointer':'crosshair';return}
  if(pointers.size>=2){
    pointers.set(e.pointerId,p)
    // Anchor both transforms to the original midpoint. Touch events arrive
    // one finger at a time, so incremental auto-focus used to jump between stars.
    const b=pinch(),a=gesture.start
    if(Math.abs(b.d-a.d)>Math.max(6,a.d*.035))gesture.scaling=true
    zoom=clamp(gesture.zoom+(gesture.scaling?Math.log2(b.d/a.d):0),minZoom,maxZoom)
    center.copy(gesture.anchor).sub(viewOffset(b.x-width/2,b.y-height/2)).clampLength(0,650000)
    focus=null
    updateScale()
  }else{
    if(!drag&&Math.hypot(p.x-down.x,p.y-down.y)<5)return
    drag=true;lastTap=null;map.style.cursor='grabbing'
    const dx=p.x-prev.x,dy=p.y-prev.y
    if(panMode||e.shiftKey||e.buttons===2)pan(dx,dy)
    else{
      yaw-=dx*.005
      pitch=clamp(pitch+dy*.005,-1.535,1.535)
    }
    pointers.set(e.pointerId,p)
  }
  dirty=true
}
function endPointer(e){
  if(!pointers.delete(e.pointerId))return
  gesture=null
  if(pointers.size)drag=true
  map.style.cursor='crosshair'
}
map.onpointerup=e=>{
  if(!drag&&pointers.has(e.pointerId)){
    const p=local(e),b=hit(p),now=performance.now()
    if(b&&lastTap?.o===b.o&&now-lastTap.time<360){
      pin=lastTap.old;flyTo(b.o);lastTap=null
    }else{
      lastTap={o:b?.o,time:now,old:pin};place(p)
    }
  }
  endPointer(e)
}
map.onlostpointercapture=map.onpointercancel=endPointer
map.addEventListener('wheel',e=>{
  e.preventDefault()
  const delta=clamp(e.deltaY*(e.deltaMode?16:1)*(e.ctrlKey?.018:.0034),-1,1)
  zoomAt(pendingZoom()-delta,local(e))
},{passive:false})
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.target.tagName==='INPUT'&&e.key.startsWith('Arrow'))return
  if(e.target.tagName==='BUTTON'&&[' ','Enter'].includes(e.key))return
  switch(e.key.toLowerCase()){
    case 'arrowleft':pan(40,0);break
    case 'arrowright':pan(-40,0);break
    case 'arrowup':pan(0,40);break
    case 'arrowdown':pan(0,-40);break
    case 'w':case 'a':case 's':case 'd':case 'q':case 'e':keys.add(e.key.toLowerCase());break
    case '+':case '=':zoomAt(pendingZoom()+.5);break
    case '-':zoomAt(pendingZoom()-.5);break
    case 'r':home();break
    case ' ':place({x:width/2,y:height/2});break
    case 'enter':revealed?advance():submit();break
    default:return
  }
  e.preventDefault();keyboard=!revealed;dirty=true;map.focus()
})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
window.addEventListener('blur',()=>{keys.clear();pointers.clear();gesture=null;lastTap=null})
if(matchMedia('(pointer:coarse)').matches){
  $('pan').click()
  $('click').textContent='Tap';$('scroll').textContent='Pinch';$('double').textContent='Double tap'
}
window.addEventListener('resize',resize)
resize();resume();orientSky()
document.fonts.ready.then(()=>{fitTitle();dirty=true})
requestAnimationFrame(draw)
