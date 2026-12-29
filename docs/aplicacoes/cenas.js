import * as T from './three.module.min.js'
const stage=document.querySelector('#maquete'), canvas=stage.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const world=new T.Scene(), camera=new T.OrthographicCamera(-7,7,5,-5,.1,65)
const sun=new T.DirectionalLight(0xfff1d5,2.3)
sun.position.set(-5,10,6);sun.castShadow=true
sun.shadow.mapSize.set(1024,1024)
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:30})
sun.shadow.normalBias=.025
world.add(sun,new T.HemisphereLight(0xe7faff,0xe8cda9,1.85))
const shade=new T.Mesh(new T.PlaneGeometry(35,35),new T.ShadowMaterial({opacity:.13}))
shade.rotation.x=-Math.PI/2;shade.position.y=-.72;shade.receiveShadow=true;world.add(shade)
const cube=new T.BoxGeometry(), sphere=new T.DodecahedronGeometry(.5,0),tube=new T.CylinderGeometry(.5,.5,1,32)
const dark=0x253952,blue=0x126cae,white=0xfff9e9,wood=0xa86336,steel=0x7790a0,roof=0xb84d32
const materials=new Map()
let root,updates,pins
function group(parent,x=0,y=0,z=0){
 const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o
}
function shape(g,parent,color,x,y,z,w,h,d){
 if(typeof color==='number'){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.85,flatShading:g===sphere}))
  color=materials.get(color)
 }
 const o=new T.Mesh(g,color);o.scale.set(w,h,d);o.position.set(x,y,z)
 o.castShadow=o.receiveShadow=!color.transparent&&!color.isMeshBasicMaterial;parent.add(o);return o
}
const box=(...a)=>shape(cube,...a),ball=(...a)=>shape(sphere,...a)
const cyl=(p,c,x,y,z,w,h)=>shape(tube,p,c,x,y,z,w,h,w)
function rod(p,c,a,b,d){
 const v=new T.Vector3(...a),u=new T.Vector3(...b),m=v.clone().lerp(u,.5)
 const r=cyl(p,c,m.x,m.y,m.z,d,u.distanceTo(v))
 r.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize());return r
}
function tree(x,z,s){
 const g=group(root,x,0,z);g.scale.setScalar(s)
 cyl(g,wood,0,.8,0,.23,1.6)
 ball(g,0x207851,0,1.84,0,1.6,1.96,1.56)
 ball(g,0x52a446,.26,2.35,.1,1.2,1.36,1.3)
 ball(g,0x76b93c,-.42,1.8,.23,1.18,1.25,1.2)
}
function fence(x,z,n,rot=0){
 const g=group(root,x,0,z);g.rotation.y=rot
 for(let i=0;i<=n;i++)box(g,0xffdfad,i,.4,0,.13,.8,.13)
 for(const h of [.28,.62])box(g,0xeab87f,n/2,h,0,n,.12,.09)
}
function building(x,z,barn=false){
 const g=group(root,x,0,z), wall=barn?0xba4032:0xffeed1, roofColor=barn?dark:roof
 box(g,wall,0,1,0,4.1,2,2.85)
 box(g,0xb5ae99,0,.12,0,4.22,.24,2.96)
 // Front and back gables
 const tri=new T.Shape();tri.moveTo(-2.05,0);tri.lineTo(2.05,0);tri.lineTo(0,1.24);tri.closePath()
 const geo=new T.ExtrudeGeometry(tri,{depth:2.85,bevelEnabled:false})
 shape(geo,g,wall,0,2,-1.425,1,1,1)
 for(const side of [-1,1]){
  const slat=group(g,side*1.14,2.59,0);slat.rotation.z=-side*.54
  box(slat,roofColor,0,0,0,2.72,.16,3.35)
  for(let j=-8;j<=8;j++)box(slat,barn?0x415670:0xdb6642,0,.09,j*.2,2.72,.05,.058)
  box(slat,white,0,-.04,1.68,2.74,.13,.08)
  box(g,white,side*2,1,1.44,.13,2,.13)
 }
 box(g,roofColor,0,3.32,0,.16,.12,3.42)
 if(barn){
  box(g,white,0,1,1.45,2.3,2,.12)
  box(g,0x572d2c,0,.94,1.52,2.06,1.88,.05)
  for(const s of [-1,1]){
   box(g,wood,s*.9,.94,1.58,.72,1.84,.08)
   for(const d of [-1,1])rod(g,white,[s*.9-.32,.94+d*.83,1.64],[s*.9+.32,.94-d*.83,1.64],.065)
  }
  cyl(g,white,0,2.53,1.47,.73,.1).rotation.x=Math.PI/2
  cyl(g,dark,0,2.53,1.54,.6,.08).rotation.x=Math.PI/2
  const fan=group(g,0,2.53,1.6)
  for(let i=0;i<3;i++)box(fan,steel,0,0,0,.54,.08,.04).rotation.z=i*Math.PI/3
  updates.push(t=>fan.rotation.z=t*3)
 }else{
  box(g,0x713e2e,0,.86,1.45,.86,1.72,.1)
  ball(g,0xffca62,.28,.9,1.54,.12,.12,.12)
  const glass=new T.MeshStandardMaterial({color:0x83acc3,emissive:0xffad34})
  for(const s of [-1,1]){
   box(g,white,s*1.21,1.16,1.45,1.13,1.1,.1)
   box(g,glass,s*1.21,1.16,1.53,.97,.94,.06)
   box(g,white,s*1.21,1.16,1.58,.055,.95,.04)
   box(g,white,s*1.21,1.16,1.58,.97,.055,.04)
  }
  box(g,0x955341,-1,2.9,-.68,.46,1.72,.54)
  box(g,dark,-1,3.8,-.68,.56,.12,.64)
  for(const side of [-1,1]){
   const post=group(g,side*.92,0,3.9)
   cyl(post,dark,0,.49,0,.095,.98)
   cyl(post,glass,0,1,0,.26,.33)
   cyl(post,dark,0,1.2,0,.34,.09)
   const lamp=new T.PointLight(0xffb849,0,2.6)
   lamp.position.set(0,.9,0);post.add(lamp)
   updates.push(t=>lamp.intensity=glass.emissiveIntensity*1.8)
  }
  updates.push(t=>glass.emissiveIntensity=.05+1.6*T.MathUtils.smoothstep(Math.cos(t*.82),-.3,.3))
  for(let i=0;i<2;i++)box(g,0x3e778a,2.063,1.16,-.6+i*1.2,.05,.91,.75)
 }
 return g
}
function tank(x,z,s=1){
 const g=group(root,x,0,z);g.scale.setScalar(s)
 cyl(g,0xa6bbc6,0,.13,0,2,.26)
 const water=cyl(g,0x19cddd,0,1,0,1.73,1.65)
 const glass=new T.MeshStandardMaterial({color:0x188ad2,transparent:true,opacity:.28,depthWrite:false})
 cyl(g,glass,0,1.38,0,1.79,2.3)
 for(const h of [.28,2.47,2.62])cyl(g,blue,0,h,0,1.91,.14)
 cyl(g,dark,0,2.74,0,.91,.14)
 for(let i=0;i<9;i++)box(g,white,0,.54+i*.21,.907,i%2?.16:.31,.04,.04)
 updates.push(t=>{const level=1.28+.64*Math.cos(.76*t);water.scale.y=level;water.position.y=.33+level/2})
 return g
}
function pump(x,z){
 const g=group(root,x,0,z)
 box(g,0xc8cbbe,0,.09,0,1.76,.18,1)
 cyl(g,blue,0,.5,0,.62,1.02).rotation.z=Math.PI/2
 for(let i=0;i<6;i++)cyl(g,0x318acc,-.25+.13*i,.5,0,.69,.05).rotation.z=Math.PI/2
 cyl(g,dark,-.55,.5,0,.83,.34).rotation.z=Math.PI/2
 box(g,dark,.19,.87,0,.45,.2,.36)
 const wheel=group(g,.56,.5,0)
 for(let i=0;i<3;i++)box(wheel,white,0,0,0,.07,.49,.07).rotation.x=i*Math.PI/3
 updates.push(t=>wheel.rotation.x=-t*5)
}
function sprinkler(x,z,r){
 cyl(root,dark,x,.53,z,.08,1.06);cyl(root,steel,x,1.08,z,.21,.12)
 const drops=new T.InstancedMesh(sphere,new T.MeshBasicMaterial({color:0xbffaff}),96)
 drops.frustumCulled=false;root.add(drops)
 const tr=new T.Object3D()
 updates.push(t=>{
  for(let i=0;i<96;i++){
   const phase=(t*1.27+(i%24)/24)%1, a=Math.floor(i/24)*Math.PI/2+t*.48-phase*.36
   tr.position.set(x+Math.cos(a)*phase*r,1.13+phase*(2.7-3.68*phase),z+Math.sin(a)*phase*r)
   tr.scale.setScalar(.065);tr.updateMatrix();drops.setMatrixAt(i,tr.matrix)
  }
  drops.instanceMatrix.needsUpdate=true
 })
}
function cow(x,z,s,angle){
 const g=group(root,x,0,z);g.scale.setScalar(s);g.rotation.y=angle
 for(const a of [-1,1])for(const b of [-1,1]){
  box(g,white,.58*a,.45,b*.265,.19,.83,.19);box(g,dark,.58*a,.09,b*.265,.21,.18,.21)
 }
 box(g,white,0,1,0,1.62,.84,.76)
 for(const a of [-1,1]){box(g,0x242932,a*.51,1.11,a*.08,.47,.65,.64);box(g,0x242932,a*.43,.91,-a*.32,.4,.47,.18)}
 rod(g,dark,[-.81,1.31,0],[-.99,.51,.02],.065)
 const head=group(g,.7,1.25,0)
 box(head,white,.39,-.12,0,.64,.74,.65)
 box(head,0xecaa91,.68,-.38,0,.33,.32,.72)
 for(const a of [-1,1]){
  ball(head,dark,.57,-.06,a*.325,.13,.13,.09)
  ball(head,dark,.32,.16,a*.42,.27,.16,.33)
  ball(head,dark,.85,-.37,a*.18,.05,.08,.08)
 }
 updates.push(t=>head.rotation.z=-.22-.43*Math.sin(t*1.15+x))
}
function industry(){
 const yellow=0xffb015,concrete=0xbac9d2,navy=0x174165,orange=0xe76719
 box(root,navy,0,-.4,0,10,.56,7)
 box(root,concrete,0,-.09,0,10.05,.18,7.05)
 for(const z of [-2.9,2.95])box(root,yellow,0,.01,z,9.45,.02,.115)
 for(const x of [-4.68,4.68])box(root,yellow,x,.01,0,.11,.02,5.9)
 // Parede de fundo com janelas altas e tubulação aparente.
 box(root,0xdae4e8,0,1.83,-3.33,9.8,3.66,.22)
 box(root,navy,0,.59,-3.18,9.8,1.18,.12)
 box(root,navy,0,3.67,-3.33,10,.18,.36)
 for(let i=-2;i<=2;i++){
  const x=i*1.94
  box(root,navy,x,2.74,-3.19,1.78,1.22,.1)
  box(root,0x75c2db,x,2.74,-3.12,1.59,1.04,.06)
  box(root,white,x,2.74,-3.07,.06,1.05,.06)
  box(root,white,x,2.74,-3.07,1.6,.06,.06)
 }
 for(const x of [-4.86,4.86])box(root,navy,x,1.86,-3.17,.23,3.72,.41)
 for(const h of [1.5,1.77])rod(root,h===1.5?orange:steel,[-4.75,h,-3],[4.75,h,-3],.13)
 // Esteira e roletes. As caixas reaparecem dentro das carenagens.
 const line=group(root,0,0,1.06)
 box(line,dark,0,1.05,0,8.75,.34,1.45)
 for(const side of [-1,1]){
  box(line,steel,0,.98,side*.76,8.85,.34,.13)
  box(line,yellow,0,1.12,side*.83,8.85,.065,.04)
  for(const x of [-3.85,-1.3,1.3,3.85]){
   box(line,navy,x,.47,side*.69,.19,.94,.19)
   box(line,dark,x,.075,side*.69,.39,.15,.36)
  }
  for(let i=-8;i<=8;i++)box(line,white,i*.51,1,side*.837,.06,.06,.035)
  const hood=group(line,side*3.79,0,0)
  box(hood,blue,0,1.93,0,1.37,1.4,1.81)
  box(hood,navy,-side*.69,1.86,0,.03,1.26,1.44)
  box(hood,navy,0,2.65,0,1.42,.12,1.92)
  for(let j=0;j<4;j++)box(hood,navy,0,2.02+j*.12,.92,.78,.05,.04)
  box(hood,yellow,0,1.44,.92,1.35,.12,.035)
 }
 const speed=.87,span=7.58,spacing=span/4
 for(let i=0;i<4;i++){
  const parcel=group(line,0,1.22,0)
  box(parcel,0xc88748,0,.43,0,1.04,.86,1.05)
  box(parcel,0xf4c485,0,.43,0,.21,.88,1.06)
  box(parcel,white,.28,.48,.536,.34,.24,.02)
  for(let j=0;j<5;j++)box(parcel,dark,.17+j*.05,.48,.55,.024,.14,.01)
  updates.push(t=>parcel.position.x=(t*speed+i*spacing+.33)%span-span/2)
 }
 const motor=group(line,-2.84,.82,1.19)
 cyl(motor,blue,0,0,0,.79,.91).rotation.x=Math.PI/2
 for(let i=0;i<5;i++)cyl(motor,navy,0,0,i*.115-.2,.84,.041).rotation.x=Math.PI/2
 const rotor=group(motor,0,0,.48)
 for(let i=0;i<3;i++)box(rotor,white,0,0,0,.6,.07,.04).rotation.z=i*Math.PI/3
 updates.push(t=>rotor.rotation.z=-speed*t/.39)
 // Barreira óptica e sinal luminoso sincronizados com a passagem das embalagens.
 for(const side of [-1,1]){
  box(line,orange,0,1.84,side*.85,.19,1.65,.18)
  box(line,navy,0,1.62,side*.84,.31,.37,.33)
 }
 box(line,orange,0,2.63,0,.26,.24,1.91)
 const led=new T.MeshBasicMaterial({color:0x00ffc4})
 const beam=rod(line,new T.MeshBasicMaterial({color:0xff3737}),[0,1.62,-.8],[0,1.62,.8],.037)
 cyl(line,dark,0,2.81,0,.26,.13)
 cyl(line,led,0,3,0,.24,.29)
 updates.push(t=>{
  const distance=(t*speed+.33+spacing/2)%spacing-spacing/2
  beam.visible=Math.abs(distance)>.52
  led.color.setHex(beam.visible?0x115558:0x00ff91)
 })
 // Gabinete, ventilador e transmissor de ambiente.
 box(root,steel,2.58,1.47,-2.18,2.02,2.94,1.22)
 box(root,white,2.58,1.49,-1.55,1.89,2.74,.08)
 cyl(root,navy,2.58,2.06,-1.44,1.25,.17).rotation.x=Math.PI/2
 const fan=group(root,2.58,2.06,-1.33)
 for(let i=0;i<3;i++)box(fan,steel,0,0,0,1.05,.15,.06).rotation.z=i*Math.PI/3
 updates.push(t=>fan.rotation.z=t*3.4)
 for(let i=0;i<5;i++)box(root,navy,2.58,.5+i*.12,-1.47,1.26,.054,.04)
 box(root,white,3.88,2.31,-2.03,.55,.86,.55)
 for(let i=0;i<4;i++)box(root,steel,3.88,2.1+i*.09,-1.74,.36,.04,.03)
 box(root,0x00ac90,3.88,2.59,-1.74,.32,.11,.03)
 for(let i=0;i<3;i++){
  box(root,wood,-3.04,.13+i*.77,-1.83,2.26,.21,1.45)
  for(const x of [-3.58,-2.5]){
   box(root,0xcf925c,x,.51+i*.77,-1.83,1.03,.54,1.32)
   box(root,0xf3ca98,x,.51+i*.77,-1.83,.16,.55,1.33)
  }
 }
 pins=[[-2.6,.14,3.05],[0,3.96,1.05],[3.98,3,-1.86]]
}

function scene(id){
 root=new T.Group();updates=[]
 if(id===3){industry();return {root,updates,pins}}
 box(root,0x875737,0,-.407,0,10,.56,7)
 box(root,0xc38a52,0,-.23,0,10.02,.23,7.02)
 box(root,0x8dbc56,0,-.07,0,10.05,.14,7.05)
 tree(-4.3,-2.35,1);tree(4.31,-2.75,.81)
 if(id===0){
  building(-1.49,-.99)
  fence(-4.84,-1,4,-Math.PI/2);fence(-4.84,3,2)
  for(let i=0;i<5;i++)box(root,0xd8cdb6,-1.49,.026,.77+i*.605,1.23,.07,.52)
  for(let i=0;i<6;i++)ball(root,i%2?0x47873d:0x689e32,-4.14,.34,.16+i*.52,.84,.85,.78)
  tank(2.6,-.77);pump(2.73,1.88)
  rod(root,steel,[2.18,.46,-.77],[2.18,.46,1.9],.17)
  rod(root,steel,[2.18,.46,1.9],[.59,.46,1.9],.17)
  rod(root,steel,[.59,.46,1.9],[.59,.04,1.9],.17)
  pins=[[2.65,2.1,.13],[-2.68,1.46,.66],[2.75,1,1.88]]
 }else if(id===1){
  building(-2.6,-2,true).scale.setScalar(.73)
  tank(3.35,-2,.63);pump(1.43,-2.25)
  rod(root,steel,[.86,.45,-2.25],[.86,.45,-.6],.13)
  rod(root,steel,[.86,.45,-.6],[.86,.07,-.6],.13)
  for(let i=0;i<7;i++){
   const x=-3.96+i*1.32
   box(root,0x975a37,x,.07,1.29,1.05,.17,3.83)
   for(let j=0;j<6;j++){
    const z=-.25+j*.604
    for(const a of [-1,1])ball(root,(j+i)%2?0x48a445:0x348547,x+a*.15,.37,z,.34,.64,.44).rotation.z=-a*.75
    ball(root,0x95d741,x,.53,z,.32,.6,.35)
   }
  }
  sprinkler(-1.98,1.35,2.05);sprinkler(1.98,1.35,2.05)
  fence(-1,-3.34,4)
  cyl(root,steel,4.57,1,.21,.1,2)
  box(root,white,4.57,1.85,.21,.52,.62,.38)
  for(let i=0;i<4;i++)box(root,dark,4.57,1.73+i*.09,.409,.34,.036,.025)
  pins=[[-1.98,1.42,1.35],[4.57,2.22,.21],[1.43,1,-2.25]]
 }else{
  building(-1.91,-1.66,true)
  fence(-4.78,-.4,3,-Math.PI/2);fence(-4.78,2.6,3);fence(4.8,-2.8,5,-Math.PI/2)
  tree(2.7,-2.5,1.09)
  cow(-1.71,1.19,.92,-.3);cow(.79,2.26,.68,.25);cow(1.6,-.56,.88,-.48)
  box(root,steel,3.36,.3,1.33,1.2,.6,2.82)
  const pool=box(root,0x19cddd,3.36,.61,1.33,1.03,.05,2.63)
  for(const side of [-1,1]){
   box(root,0xb8c7ca,3.36+side*.564,.67,1.33,.09,.27,2.85)
   box(root,0xb8c7ca,3.36,.67,1.33+side*1.37,1.2,.27,.09)
  }
  rod(root,dark,[3.36,0,-.32],[3.36,1.3,-.32],.12)
  rod(root,dark,[3.36,1.3,-.32],[3.36,1.3,.36],.12)
  const stream=cyl(root,0x42d9fd,3.36,.96,.36,.08,.69)
  updates.push(t=>{pool.position.y=.68+.059*Math.sin(t);stream.scale.x=stream.scale.z=.085+.009*Math.sin(t*12)})
  cyl(root,steel,1.13,1.12,-1.75,.1,2.24)
  box(root,white,1.13,2.15,-1.75,.52,.62,.38)
  for(let i=0;i<4;i++)box(root,dark,1.13,2.03+i*.09,-1.55,.34,.036,.025)
  pins=[[3.43,1,2.23],[-3.23,2.05,.02],[1.15,2.77,-1.7]]
 }
 // Agrupa as folhas fixas para reduzir o trabalho da GPU em celulares.
 if(id===1){
  const leaves=new Map()
  for(const obj of root.children){
   if(obj.geometry!==sphere)continue
   if(!leaves.has(obj.material))leaves.set(obj.material,[])
   leaves.get(obj.material).push(obj)
  }
  for(const [material,items] of leaves){
   const batch=new T.InstancedMesh(sphere,material,items.length)
   items.forEach((obj,i)=>{obj.updateMatrix();batch.setMatrixAt(i,obj.matrix);root.remove(obj)})
   batch.castShadow=batch.receiveShadow=true;root.add(batch)
  }
 }
 return {root,updates,pins}
}

const cache=[],markers=[...stage.querySelectorAll('.pin')]
let active,angle=.45,t=0,frame,last=0,down,visible=false
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let paused=reduced.matches
const toggle=stage.querySelector('.pausar')
function paint(){
 const ratio=canvas.clientWidth/canvas.clientHeight
 const h=Math.max(9.1,13.25/ratio)/2
 Object.assign(camera,{left:-h*ratio,right:h*ratio,top:h,bottom:-h})
 camera.position.set(17*Math.sin(angle),10.6,17*Math.cos(angle));camera.lookAt(0,.94,0)
 camera.updateProjectionMatrix()
 active.updates.forEach(fn=>fn(t))
 renderer.render(world,camera)
 active.pins.forEach((p,i)=>{
  const v=new T.Vector3(...p).applyMatrix4(active.root.matrixWorld).project(camera)
  markers[i].style.left=(50+50*v.x)+'%';markers[i].style.top=(50-50*v.y)+'%'
 })
}
function tick(now){
 if(now-last>=40){
  t+=Math.min(.08,(now-last)/1000);last=now;paint()
 }
 frame=requestAnimationFrame(tick)
}
function playback(){
 cancelAnimationFrame(frame)
 toggle.textContent=paused?'▶  Animar':'Ⅱ  Pausar'
 if(visible&&!paused&&!document.hidden){last=performance.now();frame=requestAnimationFrame(tick)}
}
function select(i){
 if(active)world.remove(active.root)
 active=cache[i]??=scene(i)
 angle=.45;t=0;world.add(active.root);paint()
}
function size(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);paint()}
stage.addEventListener('cenario',e=>select(e.detail))
select(Number(stage.dataset.id))
size()
stage.classList.add('ready')
new ResizeObserver(size).observe(canvas)
new IntersectionObserver(([e])=>{visible=e.isIntersecting;playback()}).observe(stage)
toggle.onclick=()=>{paused=!paused;playback()}
stage.querySelector('.reset').onclick=()=>{angle=.45;paint()}
document.addEventListener('visibilitychange',playback)
reduced.addEventListener('change',e=>{paused=e.matches;playback()})
canvas.onpointerdown=e=>{down={x:e.clientX,a:angle};canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(down){angle=down.a+(down.x-e.clientX)*.009;paint()}}
canvas.onlostpointercapture=()=>down=null
canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();angle+=e.key==='ArrowLeft'?-.17:.17;paint()}}
playback()
