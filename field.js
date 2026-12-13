// One WebGL draw call per catalog class. No DOM elements or scene graphs per star.
function createField(scene,camera){
  const materials=[]
  const coords=new Float32Array(3*field.length)
  const colors=new Float32Array(3*field.length)
  const radii=new Float32Array(field.length)
  const intensity=new Float32Array(field.length)
  const profiles=new Float32Array(3*field.length)
  const groups=[[0,galaxyStart],[galaxyStart,rockStart],[rockStart,field.length]]
  const projection=new T.Matrix4()
  const position=new T.BufferAttribute(coords,3)
  function sync(start){
    for(let i=start;i<field.length;i++){
      const o=field[i]
      position.setXYZ(i,o.x,o.y,o.z)
      radii[i]=o.type==='Asteroid'?o.size*.5:o.radius
    }
    position.needsUpdate=true
  }
  sync(0)
  for(const [i,o] of field.entries()){
    const v=((i*631)%487)/487
    if(o.type==='Galaxy'){
      const [ratio,angle,style]=o.color??[0,-1,0]
      profiles.set([clamp(ratio||(.38+.58*v),.2,1),angle<0?v*Math.PI:angle*Math.PI/180,style],i*3)
    }
    const rgb=o.type==='Asteroid'?[.72,.64,.57]:o.type==='Galaxy'?(profiles[i*3+2]===1?[1,.78,.52]:[.55+.4*v,.72,1]):
      o.color>1.4?[1,.63,.4]:o.color>.8?[1,.83,.64]:o.color>.4?[1,.96,.88]:o.color>.05?[.8,.89,1]:[.55,.73,1]
    intensity[i]=o.type==='Asteroid'?.64+v*.36:clamp((11.7-o.mag)/7,.12,1)
    colors.set(rgb,i*3)
  }
  const profileAttribute=new T.BufferAttribute(profiles,3)
  const sizeAttribute=new T.BufferAttribute(radii,1)
  for(const [kind,[start,end]] of groups.entries()){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('profile',profileAttribute)
    geometry.setAttribute('position',position)
    geometry.setAttribute('tint',new T.BufferAttribute(colors,3))
    geometry.setAttribute('weight',new T.BufferAttribute(intensity,1))
    geometry.setAttribute('radius',sizeAttribute)
    geometry.setDrawRange(start,end-start)
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:kind===2?T.NormalBlending:T.AdditiveBlending,
      uniforms:{focal:{value:0},ratio:{value:1},kind:{value:kind},systemScale:{value:1}},
      vertexShader:`
        attribute vec3 tint,profile;
        attribute float weight,radius;
        uniform float focal,ratio,kind,systemScale;
        varying vec3 hue,shape;
        varying float strength,phase,diam;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          float scale=focal/max(.001,-p.z);
          float r=radius*scale;
          shape=profile;
          phase=fract(radius*.1099)*6.28;
          strength=weight;
          if(kind<.5){
            diam=1.6+weight*3.7+clamp(r*.00092,0.,53.);
            strength=(.42+.65*weight)*(.13+.87*smoothstep(280.,1350.,r))*smoothstep(6.,95.,r);
          }else if(kind<1.5){
            diam=4.+weight*3.+min(118.,r*.009);
            strength=.58+.4*weight;
          }else{
            diam=max(1.1,2.*r);
            strength=systemScale*weight*(.28+.72*smoothstep(.26,2.3,r))*smoothstep(.004,.085,r);
          }
          hue=tint;
          gl_PointSize=diam*ratio;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        uniform float kind;
        varying vec3 hue,shape;
        varying float strength,phase,diam;
        void main(){
          vec2 p=gl_PointCoord*2.-1.;
          float r=length(p);
          if(r>1.)discard;
          if(kind<.5){
            float brightness=exp(-r*r*12.)+.12*exp(-r*r*3.);
            gl_FragColor=vec4(hue,brightness*strength);
          }else if(kind<1.5){
            float angle=shape.y-1.5708;
            vec2 q=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
            q.y/=shape.x;
            float d=length(q);
            float light=exp(-d*d*18.);
            if(shape.z==1.){
              light+=.7*exp(-3.2*d);
            }else if(shape.z==2.){
              vec2 knot=q-vec2(.32,.16);
              light+=.9*exp(-dot(knot,knot)*28.)+.45*exp(-4.*d*d)*(1.+.6*sin(q.x*21.+phase)*cos(q.y*14.));
            }else{
              float arms=2.+floor(phase*.47);
              float twist=(phase<3.14?-1.:1.)*(7.+phase);
              float wave=sin(arms*atan(q.y,q.x+.00001)+twist*d+phase);
              light+=(.42+.32*wave)*exp(-3.4*d*d);
              if(shape.z==3.)light+=.75*exp(-6.*q.x*q.x-110.*q.y*q.y);
              if(shape.x<.4)light*=.35+.65*smoothstep(.0,.17,abs(q.y-.08));
            }
            gl_FragColor=vec4(mix(vec3(1.,.91,.7),hue,smoothstep(.0,.45,d)),strength*light);
          }else{
            vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
            float diffuse=.47+.53*dot(n,vec3(-.56,-.51,.65));
            gl_FragColor=vec4(hue*diffuse*1.3,strength);
          }
        }`
    })
    const mesh=new T.Points(geometry,material)
    mesh.frustumCulled=false
    materials.push(material)
    scene.add(mesh)
  }
  function update(){
    sync(rockStart)
    sizeAttribute.needsUpdate=true
  }
  function render(focal,ratio,systemScale=1){
    for(const m of materials){
      m.uniforms.focal.value=focal;m.uniforms.ratio.value=ratio;m.uniforms.systemScale.value=systemScale
    }
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  }
  // Project only on a pick, matching the shader's size and clip planes.
  function pick(p,w,h,focal){
    const m=projection.elements
    const nx=p.x-w/2,ny=h/2-p.y
    let best=null,score=Infinity
    const end=materials[2].uniforms.systemScale.value<.08?rockStart:field.length
    for(let i=0,j=0;i<end;i++,j+=3){
      const x=coords[j],y=coords[j+1],z=coords[j+2]
      const depth=x*m[3]+y*m[7]+z*m[11]+m[15]
      if(depth<=camera.near||depth>=camera.far)continue
      const r=radii[i]*focal/depth
      const rock=i>=rockStart,star=i<galaxyStart
      if(rock?r<.012:star&&r<10)continue
      const dx=(x*m[0]+y*m[4]+z*m[8]+m[12])*w*.5/depth-nx
      const radius=rock?Math.max(1,r):star?(1.6+intensity[i]*3.7+Math.min(53,r*.00092))*.28:
        (4+intensity[i]*3+Math.min(118,r*.009))*.37
      if(Math.abs(dx)>radius+2)continue
      const dy=(x*m[1]+y*m[5]+z*m[9]+m[13])*h*.5/depth-ny
      const dist=dx*dx+dy*dy
      const rank=dist/(radius+2)**2
      if(rank<=1&&rank<score){
        score=rank
        best={o:field[i],depth,r:radius,x:p.x+dx,y:p.y-dy}
      }
    }
    return best
  }
  return {update,render,pick}
}
