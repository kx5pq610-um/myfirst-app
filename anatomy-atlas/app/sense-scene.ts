import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {PointerTap} from './pointer-tap';
import {decodeModelResponse} from './model-download';
import ear from './openear-parts.json';
import {senses,type Sense,type Position} from './sense-data';
import type {Atlas,ModelGeometry} from './anatomy';

type Surface=[number,string,number?];
// A negative group is context, retained to show the position of a sensory organ.
const surfaces:Record<Sense,Record<string,Surface>>={
 eye:{FJ1340:[0,'#77cfe8',.48],FJ1348:[1,'#347569'],FJ1356:[2,'#81d3e4',.9],FJ1367:[3,'#d87558'],FJ1364:[4,'#e5b04f'],FJ1368:[-1,'#f8f3da'],FJ1371:[-1,'#c49977']},
 ear:{OE009:[0,'#cd8f76',.35],OE008:[1,'#94c9c7'],OE002:[2,'#eed1a3'],OE003:[2,'#eacc9e'],OE004:[2,'#e7be8f'],OE000:[3,'#ce765e'],OE001:[-1,'#c38d75'],OE007:[4,'#e4ac42']},
 nose:{FJ2554:[0,'#dea98a'],FJ2558:[0,'#e6b39e'],FJ3378:[-1,'#ebd5b4'],FJ3199:[-1,'#e5c9a4'],FJ3369:[1,'#ce715d'],FJ3375:[-1,'#ebcda9'],FJ3379:[-1,'#edcfb2']}
};
type Mesh=T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
export interface Sight {selected:number;running:boolean;changed:boolean;solo:boolean;visible:boolean;reset:number}
const V=(p:Position)=>new T.Vector3(...p);
const spans={eye:35,ear:27,nose:85};
async function metadata(kind:Sense,atlas:Atlas,signal:AbortSignal){
 if(kind==='ear')return {parts:ear.parts,chunks:[{url:'models/openear-0.bin',gzip:'models/openear-0.bin.gz',bytes:2896552}]};
 if(kind==='eye'&&atlas.organDetails?.eye)return atlas.organDetails.eye;
 if(kind==='nose'){
  const response=await fetch(new URL('models/detail-nose.json',document.baseURI),{signal});
  if(response.ok)return await response.json() as ModelGeometry;
 }
 throw Error('模型の情報を読み込めませんでした。');
}

// Supplemental soft tissues in millimetres, fitted to the right nasal bones.
// The sensory patch, olfactory bulb and strands depict function schematically.
function nasalTissue(add:(geometry:T.BufferGeometry,surface:Surface)=>Mesh){
 // Round each anatomical contour across its depth. Vary thickness along
 // the ridges and soften the edges as the folds reach the lateral wall.
 function sheet(shape:T.Shape,z:number,depth:number,surface:Surface){
  const ring=shape.getSpacedPoints(96);ring.pop();
  const center=ring.reduce((sum,p)=>sum.add(p),new T.Vector2()).divideScalar(ring.length);
  const vertices:number[]=[],indices:number[]=[];
  for(let row=0;row<=32;row++){
   const theta=Math.PI*row/32;
   const radius=Math.sin(theta)**.64;
   ring.forEach((v,j)=>{
    const x=center.x+(v.x-center.x)*radius,y=center.y+(v.y-center.y)*radius;
    const ripple=.085*Math.sin(x*.29+y*.16)+.065*Math.sin(y*.52-x*.11);
    vertices.push(x,y,z+depth*Math.cos(theta)*(1+ripple));
    if(row>0){
     const a=(row-1)*ring.length+j,b=(row-1)*ring.length+(j+1)%ring.length;
     indices.push(a,b,b+ring.length,a,b+ring.length,a+ring.length);
    }
   });
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();add(geometry,surface);
 }
 const wall=new T.Shape();
 wall.moveTo(-43,-15);wall.bezierCurveTo(-36,-2,-25,6,-19,16);wall.bezierCurveTo(-6,20,9,20,27,16);
 wall.bezierCurveTo(34,14,34,4,38,-6);wall.bezierCurveTo(40,-11,35,-23,23,-23);wall.quadraticCurveTo(6,-26,-24,-22);
 wall.bezierCurveTo(-35,-23,-41,-29,-45,-21);wall.quadraticCurveTo(-46,-18,-43,-15);wall.closePath();
 sheet(wall,-14,6.8,[1,'#ad554f']);
 const lower=new T.Shape();
 lower.moveTo(-20,-12);lower.bezierCurveTo(-15,-5,2,-3,20,-5);
 lower.bezierCurveTo(31,-5,33,-15,23,-16);lower.bezierCurveTo(12,-18,-12,-12,-17,-16);
 lower.quadraticCurveTo(-24,-16,-20,-12);
 sheet(lower,-8,5.7,[1,'#ce7769']);
 const upper=new T.Shape();
 upper.moveTo(-17,5);upper.bezierCurveTo(-11,13,8,15,22,11);upper.bezierCurveTo(28,9,30,2,18,2);
 upper.bezierCurveTo(5,3,-5,-3,-16,-2);upper.quadraticCurveTo(-21,0,-17,5);
 sheet(upper,-8,5,[1,'#d6816e']);
 // Edge of the nasal vestibule, inside the curved alar cartilage.
 const rim=new T.CatmullRomCurve3([[-45,-20,-2],[-42,-16,-2],[-37,-15,-2],[-32,-17,-2],[-30,-20,-2],[-33,-22,-2],[-39,-23,-2],[-43,-22,-2]].map(p=>new T.Vector3(...p)),true);
 add(new T.TubeGeometry(rim,52,1.6,12,true),[0,'#ce856f']);
 const vestibule=new T.Shape();
 vestibule.moveTo(-45,-20);vestibule.bezierCurveTo(-44,-13,-30,-14,-30,-20);
 vestibule.bezierCurveTo(-32,-24,-44,-24,-45,-20);
 sheet(vestibule,-2.3,1.8,[0,'#70352f']);
 const receptor=new T.Shape();
 receptor.moveTo(-4,18);receptor.bezierCurveTo(3,20,14,21,22,18);receptor.quadraticCurveTo(21,11,12,13);
 receptor.bezierCurveTo(3,15,-5,9,-4,18);
 sheet(receptor,-4,3.4,[2,'#439d83']);
 const strand=(points:Position[],radius:number)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(V)),24,radius,9,false),[3,'#df9c32']);
 for(let i=0;i<10;i++){
  const x=i*2.45-2,tip=x*.57+5;
  strand([[x,16+Math.sin(i),.2],[x+1,19,0],[tip,23,0],[tip,26,0]],.38);
 }
 strand([[12,26,0],[21,27,0],[30,28,-1],[39,30,-1]],1.6);
 const bulb=add(new T.SphereGeometry(1,32,18).scale(9,3.4,3.8),[3,'#e7b655']);
 bulb.position.set(11,26,0);
}

export function senseScene(host:HTMLElement,kind:Sense,atlas:Atlas,state:()=>Sight,
 select:(index:number)=>void,ready:()=>void,fail:()=>void){
 const controller=new AbortController(),{signal}=controller;
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
 renderer.localClippingEnabled=true;renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));
 const canvas=renderer.domElement;host.appendChild(canvas);
 canvas.setAttribute('aria-label',senses[kind].name+'の3D模型。ドラッグで回転、ピンチで拡大。');
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-30,30,25,-25,.1,600);
 const controls=new OrbitControls(camera,canvas);
 controls.enablePan=false;controls.minZoom=.7;controls.maxZoom=5;
 const span=spans[kind],intro=senses[kind];
 const meshes:Mesh[]=[];
 function add(geometry:T.BufferGeometry,[group,color,opacity=1]:Surface){
  const material=new T.MeshStandardMaterial({color,opacity,transparent:opacity<1,depthWrite:opacity===1,side:T.DoubleSide,roughness:.54});
  const mesh=new T.Mesh(geometry,material);
  mesh.userData={group,opacity};scene.add(mesh);meshes.push(mesh);return mesh;
 }
 scene.add(new T.HemisphereLight('#fffdfa','#a07a77',1.65));
 for(const [x,y,z,power] of [[-2,4,5,2.05],[3,1,-3,1.45],[3,-2,4,.5]]){
  const light=new T.DirectionalLight(0xffffff,power);light.position.set(x,y,z);scene.add(light);
 }
 const targets=intro.labels.map(l=>V(l.point));
 const pins=Array.from(host.parentElement!.querySelectorAll<HTMLElement>('.sense-pin'));
 const leaders=Array.from(host.parentElement!.querySelectorAll<SVGLineElement>('.sense-lines line'));
 const projected=new T.Vector3();
 function project(){
  const w=host.clientWidth,h=host.clientHeight;
  targets.forEach((point,i)=>{
   const label=intro.labels[i],pin=pins[i],line=leaders[i];
   projected.copy(point).project(camera);
   const x=(projected.x+1)*w/2,y=(1-projected.y)*h/2;
   pin.style.left=x+'px';pin.style.top=y+'px';
   line.setAttribute('x2',String(x));line.setAttribute('y2',String(y));
   line.setAttribute('x1',String(label.side==='left'?w*.07:w*.93));line.setAttribute('y1',String(h*label.height/100));
   const off=Math.max(Math.abs(projected.x),Math.abs(projected.y))>1;
   line.style.visibility=pin.style.visibility=off?'hidden':'visible';
  });
 }
 const ray=new T.Raycaster(),tap=new PointerTap();
 canvas.addEventListener('pointerdown',e=>tap.down(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch'?10:5));
 canvas.addEventListener('pointermove',e=>tap.move(e.pointerId,e.clientX,e.clientY));
 canvas.addEventListener('pointercancel',e=>tap.cancel(e.pointerId));
 canvas.addEventListener('pointerup',e=>{
  if(!tap.up(e.pointerId,e.clientX,e.clientY))return;
  const r=canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera);
  const hits=ray.intersectObjects(meshes.filter(m=>m.visible&&m.userData.group>=0),false)
   .filter(h=>!((h.object as Mesh).material.clippingPlanes??[]).some(p=>p.distanceToPoint(h.point)<0));
  const hit=hits.find(h=>h.object.userData.opacity>.6)??hits[0];if(hit)select(hit.object.userData.group);
 });
 let boxSpan=span;
 function fit(){
  const {solo,selected}=state();
  const target=new T.Vector3();boxSpan=span;
  if(solo&&selected>=0){
   const box=new T.Box3();
   meshes.filter(m=>m.userData.group===selected).forEach(m=>box.expandByObject(m));
   if(kind==='eye'&&selected===4)box.max.set(22,9,12);
   if(!box.isEmpty()){box.getCenter(target);boxSpan=Math.max(...box.getSize(new T.Vector3()).toArray())*1.35;}
  }
  controls.target.copy(target);
  if(solo&&kind==='eye'&&selected===1)camera.position.set(-200,15,32).add(target);
  else camera.position.set(kind==='ear'?-58:kind==='eye'?18:12,kind==='ear'?45:12,200).add(target);
  camera.zoom=1;controls.update();resize();
 }
 let animation=0,lastTime=0;
 function resize(){
  const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
  const height=Math.max(boxSpan,boxSpan*(kind==='ear'?2.02:1.63)*h/w);
  camera.top=height/2;camera.bottom=-height/2;camera.left=-height*w/h/2;camera.right=-camera.left;
  camera.updateProjectionMatrix();renderer.setSize(w,h);request();
 }
 const observer=new ResizeObserver(resize);observer.observe(host);
 const routes=[intro.path,intro.signal].map((points,i)=>{
  const curve=new T.CatmullRomCurve3(points.map(V));
  const color=i?'#ffbd31':'#09abc5';
  const line=new T.Mesh(new T.TubeGeometry(curve,50,span*.0035,6,false),new T.MeshBasicMaterial({color,depthTest:false,transparent:true,opacity:.65}));
  line.renderOrder=15;scene.add(line);
  const dot=new T.Mesh(new T.SphereGeometry(span*.017,16,12),new T.MeshBasicMaterial({color,depthTest:false,transparent:true}));
  dot.renderOrder=16;scene.add(dot);
  return {line,dot,curve};
 });
 let last:Sight|undefined,progress=0,loaded=false;
 function draw(time:number){
  animation=0;
  const next=state();
  if(!loaded||!next.visible||signal.aborted)return;
  const {solo,selected,running,changed}=next;
  if(!last||last.solo!==solo||last.reset!==next.reset||(solo&&selected!==last.selected))fit();
  if(!last?.running||!running)progress=0;
  if(running)progress=(progress+Math.min(70,time-lastTime)/5200)%1;
  lastTime=time;
  const vibration=running&&progress>.21&&progress<.55?Math.sin(time*.021)*(changed?.67:.21):0;
  for(const mesh of meshes){
   const {group,opacity,origin,id}=mesh.userData;
   const active=selected===group&&selected>=0;
   mesh.visible=!solo||active;
   if(last!==next){
    const m=mesh.material;
    if(kind==='eye'&&(group===0||group===1)){
     m.clippingPlanes=solo?[]:mesh.userData.section;
    }
    m.opacity=active?Math.max(opacity,.8):selected>=0?opacity*.18:opacity;
    if(m.transparent!==(m.opacity<1)){m.transparent=!m.transparent;m.needsUpdate=true;}
    m.depthWrite=!m.transparent;
    m.emissive.set(active?'#09372c':'#000000');
   }
   if(id==='FJ1356')mesh.scale.x=changed?1.14:.87;
   if(id==='OE008'||group===2&&kind==='ear')mesh.position.x=origin.x+vibration*(group===2?.65:1);
  }
  routes.forEach(({line,dot,curve},i)=>{
   const t=i?(progress-.65)/.35:progress/.65;
   line.visible=dot.visible=running&&t>=0&&t<1;
   if(dot.visible)curve.getPoint(t,dot.position);
  });
  renderer.render(scene,camera);project();last=next;
  if(running)request();
 }
 function request(){if(!animation&&!signal.aborted)animation=requestAnimationFrame(draw);}
 controls.addEventListener('change',request);
 async function load(){
  const model=await metadata(kind,atlas,signal),chunk=model.chunks[0];
  const compressed=!!chunk.gzip&&typeof DecompressionStream!=='undefined';
  const response=await fetch(new URL(compressed?chunk.gzip!:chunk.url,document.baseURI),{signal});
  const buffer=await decodeModelResponse(response,chunk.bytes,compressed);
  if(signal.aborted)return;
  for(const part of model.parts){
   const surface=surfaces[kind][part.id];if(!surface)continue;
   const positions=new Float32Array(buffer,part.positions,part.vertexCount*3).slice();
   // Convert metres to mm. Side view of the eye and nose, frontal view of the ear.
   for(let i=0;i<positions.length;i+=3){
    const x=positions[i]*1000,y=positions[i+1]*1000,z=positions[i+2]*1000;
    const point=kind==='eye'?[50-z,y-1596,x+31]:kind==='nose'?[58-z,y-1580,x]:[x+49,y-1586,z+5];
    positions.set(point,i);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(positions,3));
   const indices=new Uint32Array(buffer,part.indices,part.indexCount);
   // A few unrelated vertices occur across the midline in the original eye data.
   if(kind==='eye'&&part.id!=='FJ1364'){
    const valid:number[]=[];
    for(let i=0;i<indices.length;i+=3){
     const a=indices[i],b=indices[i+1],c=indices[i+2];
     if(Math.max(positions[3*a+2],positions[3*b+2],positions[3*c+2])<16)valid.push(a,b,c);
    }
    // Exclude dropped vertices from bounds when zooming in on a single part.
    const used=new Set(valid);
    for(let i=0;i<part.vertexCount;i++)if(!used.has(i))positions.copyWithin(i*3,valid[0]*3,valid[0]*3+3);
    g.setIndex(valid);
   }else g.setIndex(new T.BufferAttribute(indices,1));
   g.computeVertexNormals();g.computeBoundingBox();
   const center=g.boundingBox!.getCenter(new T.Vector3());g.translate(-center.x,-center.y,-center.z);
   const mesh=add(g,surface);
   if(kind==='eye'&&surface[0]===2)mesh.material.roughness=.2;
   if(kind==='eye'&&surface[0]===4)mesh.renderOrder=1;
   mesh.position.copy(center);mesh.userData.origin=center;mesh.userData.id=part.id;
   const cut=(z:number)=>new T.Plane(new T.Vector3(0,0,-1),z);
   if(kind==='eye')mesh.material.clippingPlanes=surface[0]===4?[new T.Plane(new T.Vector3(-1,0,0),22)]:surface[0]===2?[]:[cut(0)];
   if(kind==='eye')mesh.userData.section=mesh.material.clippingPlanes;
   if(kind==='nose')mesh.material.clippingPlanes=[cut(part.id==='FJ3199'?-8:-2)];
  }
  if(kind==='nose')nasalTissue(add);
  loaded=true;ready();request();
 }
 void load().catch(()=>{if(!signal.aborted)fail();});
 return {request,dispose(){
  controller.abort();observer.disconnect();cancelAnimationFrame(animation);controls.dispose();
  scene.traverse(object=>{if(object instanceof T.Mesh){object.geometry.dispose();object.material.dispose();}});
  renderer.dispose();canvas.remove();
 }};
}
