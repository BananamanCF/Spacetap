// Procedural sources for the glowing bodies and instanced particles.
const TAU=2*Math.PI
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
function randomSeed(s){
  return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
}
function paint(n,draw){
  const c=document.createElement('canvas')
  c.width=c.height=n
  const ctx=c.getContext('2d')
  ctx.translate(n/2,n/2)
  draw(ctx,n/2)
  const t=new THREE.CanvasTexture(c)
  t.colorSpace=THREE.SRGBColorSpace
  return t
}
function bloom(ctx,r,colors){
  const g=ctx.createRadialGradient(0,0,0,0,0,r)
  for(const [pos,color] of colors)g.addColorStop(pos,color)
  ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r)
}
function corona(){
  return paint(1024,(c,r)=>{
    const rand=randomSeed(35)
    bloom(c,r,[[0,'#fffae0'],[.17,'#ffce5ed9'],[.2,'#ff8b27a5'],[.26,'#ff6a1440'],[.42,'#ff752617'],[.66,'#ffa35408'],[1,'#ffa35400']])
    c.globalCompositeOperation='lighter'
    for(let i=0;i<10500;i++){
      const a=rand()*TAU
      const len=90+rand()**5*rand()*200+rand()*23
      const g=c.createLinearGradient(84,0,len,0)
      g.addColorStop(0,'#ffcd6728');g.addColorStop(1,'#ff591000')
      c.save();c.rotate(a);c.strokeStyle=g;c.lineWidth=rand()**2*1.2+.17
      c.beginPath();c.moveTo(82,0);c.quadraticCurveTo(96,rand()*4-2,len,(rand()-.5)*14);c.stroke();c.restore()
    }
    c.scale(1,.013)
    bloom(c,r,[[0,'#ffe3a3db'],[.32,'#ff892040'],[1,'#ff772000']])
  })
}
function starMap(){
  return paint(128,(c,r)=>{
    bloom(c,r,[[0,'#ffffff'],[.05,'#fffffe'],[.1,'#fffefdde'],[.2,'#fff7f482'],[.4,'#fffcf830'],[1,'#ffffff00']])
    c.globalCompositeOperation='lighter'
    for(let i=0;i<2;i++){
      c.rotate(Math.PI/2);c.save();c.scale(.022,1)
      bloom(c,r,[[0,'#ffffffcb'],[1,'#ffffff00']]);c.restore()
    }
  })
}
function makeNebula(index,type,name){
  const rand=randomSeed(1400+index)
  const palette=[['#4baaff','#a789ff','#fa97b7'],['#db5354','#a66687','#90dbff'],['#6ed8d6','#7375ef','#de97fe']][index%3]
  return paint(384,(c,r)=>{
    c.globalCompositeOperation='lighter'
    const irregular=name?.includes('Cloud')||name==='Barnard’s Galaxy'||name==='IC 1613'
    const spiral=type==='Galaxy'&&!irregular
    const cluster=type==='Star cluster'
    const arms=2+index%3
    const phase=TAU*rand()
    for(let i=0;i<8000;i++){
      const t=rand()**(cluster?2:.85)
      const a=(spiral?TAU*(i%arms)/arms+t*(index%2?-4.3:6.1)+(rand()+rand()-1)*1.55:TAU*rand())+phase
      const d=r*t*(spiral?.91:.68+.14*Math.sin(3*a+phase)+.17*Math.cos(5*a))
      const x=d*Math.cos(a),y=d*Math.sin(a)
      const color=spiral&&t<.24?'#fff0cb':palette[(i%3+Math.floor(2+Math.sin(a*2)))%3]
      c.globalAlpha=(1-t)*rand()*.88
      c.fillStyle=i%3?color:'#fff'
      const size=rand()*1.7+.35
      c.fillRect(x,y,size,size)
      if(!cluster && i%3===0){
        c.globalAlpha=(1-t)*.11
        c.save();c.translate(x,y)
        bloom(c,rand()*22+3,[[0,color],[1,color+'00']]);c.restore()
      }
    }
    c.globalAlpha=.8
    if(spiral)bloom(c,r*.3,[[0,'#fff9cc'],[.4,'#fec89d60'],[1,'#fff7c900']])
  })
}
function blackHoleMap(index){
  const [hot,warm,outer]=[
    ['#fff1cb','#ffb564','#f05419'],['#f5feff','#8ccfff','#5256fd'],
    ['#fff6e0','#ff9378','#c63448'],['#fff7ec','#fdc893','#b556fc']
  ][index%4]
  const tilt=[.13,.55,.24,.84,.36][index%5]
  const rand=randomSeed(19+index*713)
  return paint(512,(c,r)=>{
    const edge=52+(index*17)%34
    bloom(c,r,[[0,hot],[edge/r,warm],[(edge+14)/r,outer+'88'],[1,outer+'00']])
    c.globalCompositeOperation='lighter'
    for(let i=0;i<650;i++){
      const t=rand(),d=edge+3+(175-edge*.6)*t
      c.strokeStyle=t<.12?hot:t<.46?warm:outer
      c.globalAlpha=rand()*(1-t)*.09
      c.beginPath();c.ellipse(0,0,edge+2+t*52,edge+2+t*39,0,Math.PI,TAU);c.stroke()
      c.globalAlpha=rand()*(1-t)**2*(.24+.5*tilt)
      c.beginPath();c.ellipse(0,0,d,d*tilt,0,0,TAU);c.stroke()
    }
    c.globalCompositeOperation='source-over'
    c.globalAlpha=1;c.fillStyle='#010104'
    c.beginPath();c.arc(0,0,edge,0,TAU);c.fill()
    c.strokeStyle=hot;c.lineWidth=2.5;c.stroke()
    c.globalCompositeOperation='lighter'
    for(let i=0;i<140;i++){
      const d=edge+4+rand()*110
      c.strokeStyle=i%4?warm:hot;c.globalAlpha=rand()*.18
      const start=rand()*2.7
      c.beginPath();c.ellipse(0,0,d,d*tilt,0,start,start+.45);c.stroke()
    }
  })
}
