const T=THREE
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const xyz=o=>vec(o.x,o.y,o.z)
const vertex=`
varying vec2 tex;
varying vec3 pos, norm;
void main(){
  tex=uv;
  pos=(modelMatrix*vec4(position,1.)).xyz;
  norm=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const planetShader=`
varying vec2 tex;
varying vec3 pos, norm;
uniform sampler2D surfaceMap, clouds, lights;
uniform vec3 air;
uniform float mode, clockTime, offset;
void main(){
  vec3 n=normalize(norm);
  vec3 view=normalize(cameraPosition-pos);
  float facing=clamp(dot(n,view),0.,1.);
  vec2 uv=vec2(fract(tex.x+offset),tex.y);
  vec3 albedo=texture2D(surfaceMap,uv).rgb;
  if(mode==1.){
    float fire=albedo.g*.86+albedo.r*.14;
    vec3 color=mix(vec3(1.,.31,.035),vec3(1.,.98,.79),smoothstep(.13,.88,fire));
    color+=vec3(.1,.06,.005)*facing;
    color+=vec3(.1,.35,.15)*pow(1.-facing,3.);
    gl_FragColor=vec4(color,1.);
    return;
  }
  vec3 light=normalize(-pos);
  float angle=dot(n,light);
  float day=smoothstep(-.115,.29,angle);
  float limb=pow(1.-facing,3.8);
  vec3 color=albedo;
  float water=0.;
  if(mode==2.){
    vec2 cloudUV=vec2(fract(uv.x+clockTime*.0008),uv.y);
    float cover=texture2D(clouds,cloudUV).r;
    water=smoothstep(.0,.13,color.b-color.r)*(1.-cover);
    color=mix(color*vec3(1.,1.08,1.23),vec3(1.),min(1.,cover*1.5));
  }
  float lit=pow(max(0.,angle),.54);
  color*=vec3(.135,.144,.19)+day*(.21+.88*lit)*vec3(1.04,1.,.97);
  color+=air*pow(1.-facing,2.3)*(.12+.58*day);
  color+=air*limb*.35;
  if(mode==2.){
    color+=albedo*vec3(.08,.14,.19)*(1.-day);
        color+=texture2D(lights,uv).rgb*vec3(1.18,1.1,.94)*(1.-day)*1.9;
    color+=vec3(1.,.98,.9)*water*pow(max(0.,dot(n,normalize(light+view))),50.)*.68;
  }
  gl_FragColor=vec4(color,1.);
}`
const skyShader=`
varying vec3 pos;
uniform sampler2D panorama;
uniform mat3 orientation;
void main(){
  vec3 dir=orientation*normalize(pos-cameraPosition);
  vec2 uv=vec2(.5+atan(dir.x,dir.z)/6.2831853,.5+asin(dir.y)/3.14159265);
  vec3 sky=texture2D(panorama,uv).rgb;
  float l=dot(sky,vec3(.299,.587,.114));
  vec3 dark=vec3(.006,.013,.039);
  vec3 haze=mix(vec3(.36,.67,1.16),vec3(.72,.55,1.),smoothstep(-.42,.31,dir.x));
  vec3 color=dark+sky*.25+haze*pow(l,1.21)*2.05;
  gl_FragColor=vec4(color,1.);
}`

function initSpace(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,1,100000)
  const rnd=randomSeed(148)
  const textures={}
  const loader=new T.TextureLoader()
  const load=(name)=>{
    if(textures[name])return textures[name]
    const t=loader.load(maps[name],()=>{dirty=true})
    t.wrapS=T.RepeatWrapping;t.anisotropy=2
    textures[name]=t
    return t
  }
  const skyOrientation=new T.Matrix3()
  const sphere=new T.SphereGeometry(1,96,64)
  const sky=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:skyShader,side:T.BackSide,depthWrite:false,depthTest:false,
    uniforms:{panorama:{value:load('stars_milky_way')},orientation:{value:skyOrientation}}
  }))
  sky.renderOrder=-10;scene.add(sky)
  const orbits=new T.Group()
  scene.add(orbits)
  const bodies=[],farBodies=[]
  const world=new T.Group();scene.add(world)
  const star=starMap()
  function sprite(map,add=true,color=0xffffff){
    const obj=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false,
      blending:add?T.AdditiveBlending:T.NormalBlending}))
    scene.add(obj)
    return obj
  }
  const halo=sprite(corona())
  halo.scale.setScalar(128*5.64)
  halo.renderOrder=1
  const names=['sun','mercury','venus_atmosphere','earth_daymap','mars','ceres_fictional','jupiter','saturn','uranus','neptune','moon','makemake_fictional','eris_fictional']
  const hues=[0,0x16111a,0xe78c38,0x429bff,0xdb5319,0x292721,0xb0784b,0xbf924d,0x62dbe5,0x2c67fc,0x513632,0x3d231a,0x354854]
  function globe(o,idx){
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:planetShader,uniforms:{
      surfaceMap:{value:load(names[idx])},clouds:{value:load('earth_clouds')},lights:{value:load('earth_nightmap')},
      air:{value:new T.Color(hues[idx])},mode:{value:idx===0?1:idx===3?2:0},
      clockTime:{value:0},offset:{value:idx===3?.24:rnd()}
    }})
    const body=new T.Mesh(sphere,mat)
    body.position.copy(xyz(o))
    body.scale.setScalar(o.size/2)
    body.rotation.x=Math.PI/2
    body.rotation.y=idx===7?-.32:idx===6?.08:0
    body.rotation.order='YXZ'
    if(idx===3)body.rotation.x-=23.4393*Math.PI/180
    world.add(body)
    bodies.push({body,o,idx})
    if(idx===7){
      const geo=new T.RingGeometry(1.17,2.28,192,1)
      const v=geo.attributes.position
      for(let i=0;i<v.count;i++){
        const d=Math.hypot(v.getX(i),v.getY(i))
        geo.attributes.uv.setXY(i,(d-1.17)/1.11,.5)
      }
      const rings=new T.Mesh(geo,new T.ShaderMaterial({
        side:T.DoubleSide,transparent:true,depthWrite:false,vertexShader:vertex,
        uniforms:{ring:{value:load('saturn_ring_alpha')},center:{value:body.position}},
        fragmentShader:`varying vec2 tex;varying vec3 pos;
        uniform sampler2D ring;uniform vec3 center;
        void main(){
          vec4 t=texture2D(ring,tex);
          vec3 dir=normalize(-pos);
          vec3 rel=center-pos;
          float shadow=dot(rel,dir)>0.?smoothstep(57.,62.,length(cross(rel,dir))):1.;
          gl_FragColor=vec4(t.rgb*(.24+.98*shadow),t.a*.95);
        }`
      }))
      rings.rotation.x=-Math.PI/2
      body.add(rings)
    }
    if(idx===3||idx===4||idx===9){
      const shell=new T.Mesh(sphere,new T.ShaderMaterial({vertexShader:vertex,side:T.BackSide,depthWrite:false,
        transparent:true,blending:T.AdditiveBlending,uniforms:{air:mat.uniforms.air},
        fragmentShader:`varying vec3 norm,pos;uniform vec3 air;void main(){
          vec3 n=normalize(norm);
          float edge=abs(dot(n,normalize(cameraPosition-pos)));
          float day=smoothstep(-.3,.55,dot(n,normalize(-pos)));
          gl_FragColor=vec4(air,smoothstep(.0,.32,edge)*(.045+.32*day));}`
      }))
      shell.scale.setScalar(1.035);body.add(shell)
    }
    return body
  }
  planets.forEach((o,i)=>globe(o,i===13?10:i))
  const population=createField(scene,camera)
  function setDate(utc){
    const rotation=setEpoch(utc)
    for(const {body,o,idx} of bodies){
      body.position.copy(xyz(o))
      if(idx===3)body.material.uniforms.offset.value=.25-rotation
    }
    population.update()
    for(const ring of [...orbits.children]){
      ring.geometry.dispose();ring.material.dispose();orbits.remove(ring)
    }
    for(const o of planets){
      if(o.name==='Sun'||o.name==='Moon'||o.name==='Ceres')continue
      const radial=xyz(o),gap=o.size*.78/o.radius
      const tangent=vec(-o.y,o.x,0).setLength(o.radius)
      const pts=Array.from({length:385},(_,j)=>{
        const theta=gap+j*(TAU-2*gap)/384
        return radial.clone().multiplyScalar(Math.cos(theta)).addScaledVector(tangent,Math.sin(theta))
      })
      orbits.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({
        color:0xaac4ed,transparent:true,opacity:.24,depthWrite:false})))
    }
  }
  scene.add(new T.AmbientLight(0xbdcfff,.47),new T.PointLight(0xffe1c7,2.6,0,0))
  // Resolve galaxy arms and clusters into individual stars on a close approach.
  function cloudGeometry(spiral){
    const geometry=new T.BufferGeometry(),points=[],colors=[]
    for(let j=0;j<9500;j++){
      const t=rnd()**.84,d=.42*t,a=spiral?(j%2)*Math.PI+t*5+(rnd()+rnd()-1)*1.3:rnd()*TAU
      const z=spiral?(rnd()+rnd()-1)*(.01+.048*(1-t)):(rnd()-.5)*.45*t
      points.push(d*Math.cos(a),d*Math.sin(a),z)
      const color=new T.Color(t<.23?0xffdfbb:[0x99cbff,0xffc0bd,0xecf7ff][j%3])
      color.multiplyScalar(.14+.85*rnd())
      colors.push(color.r,color.g,color.b)
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    return geometry
  }
  const spiral=cloudGeometry(true),cluster=cloudGeometry(false)
  let holeIndex=0
  // Approximate stellar colors, from cool red supergiants to hot blue stars.
  const tints=[0xffedd9,0xc4ddff,0xfff6e6,0xe3ecff,0xccdeff,0xd8ebff,
    0xffbc7a,0xffa45a,0xffdf9c,0xff9b57,0x91beff,0x91bcff,0xfff6e5,0xa2c4ff,
    0x99beff,0xff7342,0xff7644,0x9bc4ff,0xc9e1ff]
  deepSky.forEach((o,i)=>{
    const isStar=o.type==='Star',isHole=o.type==='Black hole'
    const glow=sprite(star,true,isHole?0xffbb86:isStar?tints[i]:0xe4daff)
    glow.position.copy(xyz(o))
    let model,particles,core
    if(isStar){
      core=new T.Mesh(sphere,new T.ShaderMaterial({
        uniforms:{surfaceMap:{value:load('sun')},tint:{value:glow.material.color}},
        vertexShader:vertex,fragmentShader:`varying vec2 tex;varying vec3 norm,pos;
        uniform sampler2D surfaceMap;uniform vec3 tint;
        void main(){
          float rim=abs(dot(normalize(norm),normalize(cameraPosition-pos)));
          float heat=texture2D(surfaceMap,tex).g;
          vec3 plasma=mix(.68*tint,vec3(1.,.939,.87),smoothstep(.14,.96,heat)*.79);
          gl_FragColor=vec4(plasma*(.83+.27*rim)+.13*tint,1.);
        }`
      }))
      core.position.copy(glow.position);scene.add(core)
    }
    if(isHole){
      model=sprite(blackHoleMap(holeIndex++),false)
      model.material.rotation=(rnd()-.5)*2.4
    }else if(!isStar){
      model=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
        map:makeNebula(i,o.type,o.name),side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false
      }))
      particles=new T.Points(o.type==='Galaxy'&&!/Cloud|Barnard|IC 1613/.test(o.name)?spiral:cluster,new T.PointsMaterial({
        size:1.2,vertexColors:true,sizeAttenuation:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending
      }))
      model.add(particles)
      scene.add(model)
    }
    if(model)model.position.copy(xyz(o))
    farBodies.push({o,glow,model,core,particles,isStar,isHole,tilt:o.name==='Sombrero'?1.34:o.name==='Andromeda'?1.17:rnd()*.78+.31,spin:rnd()*TAU})
  })
  const sunDot=sprite(star,true,0xffcf89)
  
  const projected=vec()
  function render(seconds,D,focal,showPaths,systemScale){
    sky.position.copy(camera.position);sky.scale.setScalar(D*50)

    const sunDistance=camera.position.length()
    const reach=Math.max(sunDistance,D)
    const skyFade=clamp((reach-3100)/3200)
    const s=focal/Math.max(1,sunDistance)
    world.visible=s>.026
    orbits.visible=showPaths&&s>.065&&D>340&&systemScale>0
    for(const line of orbits.children)line.material.opacity=.27*clamp(s*6)*clamp(D/350)*systemScale
    population.render(focal,renderer.getPixelRatio(),systemScale)
    halo.visible=s>.05&&systemScale>0
    halo.material.opacity=systemScale
    sunDot.visible=s<.12
    sunDot.scale.setScalar(40/Math.max(s,.0001))
    for(const {body,o,idx} of bodies){
      body.visible=idx===3||systemScale>0
      body.scale.setScalar(o.size*.5*(idx===3?1:systemScale))
      body.material.uniforms.clockTime.value=seconds
      if(idx!==3)body.material.uniforms.offset.value=idx*.147+seconds*(idx===6?.005:.002)
    }
    const picks=[]
    function place(o,p,objectRadius){
      projected.copy(p).project(camera)
      if(Math.abs(projected.z)>1||Math.abs(projected.x)>1.45||Math.abs(projected.y)>1.45)return
      const x=width*(.5+projected.x/2),y=height*(.5-projected.y/2)
      const depth=-p.clone().applyMatrix4(camera.matrixWorldInverse).z
      if(depth<=0)return
      const r=objectRadius*focal/depth
      if(r>=1.1)picks.push({o,x,y,r,depth})
    }
    if(world.visible)for(const {body,o} of bodies)if(body.visible)place(o,body.position,body.scale.x)
    for(const item of farBodies){
      const {o,glow,model,isStar,isHole,core,particles}=item
      const dist=glow.position.distanceTo(camera.position)
      const local=o.radius*focal/Math.max(1,dist)
      const visible=local>21 && (skyFade>0||dist<o.radius*.6)
      const alpha=Math.max(skyFade,clamp((.6-dist/o.radius)*5))
      glow.visible=visible
      if(model)model.visible=visible
      if(core)core.visible=visible&&local>800
      if(!visible)continue
      const size=clamp(22*Math.pow(local/170,.6),14,Math.min(width,height)*.84)
      const span=size*dist/focal
      const close=clamp((local-1450)/3500)
      if(core?.visible){
        core.rotation.y=seconds*.024
        core.scale.setScalar(Math.min(o.radius*.008,span*.22))
      }
      glow.scale.setScalar(span*(isStar?1.45:1))
      glow.material.opacity=alpha*clamp((local-21)/60)*(isStar?1:isHole?clamp(1-(local-330)/280):.4)
      if(isStar)glow.material.opacity*=1-.45*close
      if(model){
        model.scale.setScalar(span*1.82)
        model.material.opacity=alpha*clamp(isHole?(local-300)/300:(local-34)/61)
        if(!isHole){
          model.rotation.set(item.tilt,.1,item.spin+seconds*.002,'ZXY')

          particles.visible=close>0
          particles.material.opacity=.8*close
          particles.material.size=1.15+clamp(local/21000)*1.2
          model.material.opacity*=1-.36*close
        }
      }
      if(alpha>.14)place(o,glow.position,span*(isStar?.18:.39))
    }
    renderer.render(scene,camera)
    return picks.sort((a,b)=>a.depth-b.depth)
  }
  return {renderer,camera,skyOrientation,render,setDate,pick:population.pick}
}
