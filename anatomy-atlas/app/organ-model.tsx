import {useEffect,useMemo,useRef,useState} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {decodeModelResponse} from './model-download';
import {localizeAnatomyName,type Atlas,type Part} from './anatomy';
import './organ-model.css';
import {PumpDiagram} from './organ-labs';
import MiddleHeart,{heartIntro,heartChoice,guideSelection,type Guide} from './middle-heart';
import {CHAMBERS,FLOW_STEPS,createHeartFlow,type HeartLandmarks} from './heart-flow';
import {createChamberWall} from './chamber-wall';
import {BeatCaption,BeatLesson} from './beat-lesson';
import {advanceBeat,lessonPosition,heartCycle} from './heart-cycle';
import {HEART_OBSERVATION_STEPS,heartObservationState,heartFocusOpacity} from './heart-observation';
import {HEART_VESSEL_IDS,organParts} from './organ-parts';

type Kind='heart'|'eye';
const EYE_ROUTE=[
 {title:'角膜',name:'right cornea',cut:false,description:'光は、目の前面にある透明な角膜から入ります。角膜は光を曲げる働きもします。'},
 {title:'瞳孔',name:'right iris',cut:false,description:'光は虹彩の中央の穴である瞳孔を通ります。虹彩は瞳孔の大きさを変え、光の量を調節します。'},
 {title:'水晶体',name:'right lens',cut:true,description:'水晶体は角膜とともに光を曲げ、網膜にピントを合わせます。水晶体そのものは透明です。'},
 {title:'網膜',name:'optic part of right retina',cut:true,description:'網膜は目の内側にある光を受け取る膜です。光の情報を神経の信号に変えます。'},
 {title:'視神経',name:'right optic nerve',cut:false,description:'視神経は、網膜からの信号を脳へ伝えます。ここから先は光ではなく神経の信号です。'},
 {title:'脳',name:'right optic nerve',cut:false,description:'脳が視神経からの信号を処理することで、ものが見えます。この模型には脳は含まれていません。'},
] as const;
interface Settings {beatView:boolean;single:boolean;guide:Guide|null;labels:boolean;running:boolean;bpm:number;volume:number;muted:boolean;cut:boolean;spread:number;drag:boolean;near:boolean;selected:string;solo:boolean;reset:number;flowPlaying:boolean;flowStep:number;coupled:boolean;opened:string[];slow:boolean;showFlow:boolean;depth:number;scrub:number;scrubRevision:number;focusChamber:boolean;view:'front'|'oblique'|'back';viewRevision:number;flowScope:'heart'|'all';xray:boolean}
const defaults:Settings={beatView:false,single:false,guide:null,labels:false,running:false,bpm:72,volume:.5,muted:false,cut:false,spread:0,drag:false,near:false,selected:'',solo:false,reset:0,flowPlaying:false,flowStep:0,coupled:false,opened:CHAMBERS.map(c=>c.id),slow:false,showFlow:true,depth:.56,scrub:0,scrubRevision:0,focusChamber:true,view:'front',viewRevision:0,flowScope:'heart',xray:false};
function partName(p:Part){const n=p.name.toLowerCase();const names:Record<string,string>={'right choroid':'脈絡膜','right cornea':'角膜','right iris':'虹彩','right lens':'水晶体','right optic nerve':'視神経','optic part of right retina':'網膜','right sclera':'強膜','suspensory ligament of right lens':'チン小帯（水晶体を支える線維）','right vitreous body':'硝子体','wall of ventricle':'心室の筋肉の壁'};if(names[n])return names[n];if(n.includes('pulmonary vein'))return '肺静脈';if(n==='pulmonary trunk')return '肺動脈（肺動脈幹）';if(n==='ascending aorta')return '大動脈（上行大動脈）';if(n.includes('vena cava'))return n.includes('superior')?'上大静脈':'下大静脈';if(n.includes('pulmonary valve'))return '肺動脈弁の部品';if(n.includes('aortic valve'))return '大動脈弁の部品';if(n.includes('mitral valve'))return '僧帽弁（左心房と左心室の間）';if(n.includes('tricuspid valve'))return '三尖弁（右心房と右心室の間）';if(n.includes('papillary'))return '乳頭筋（弁を支える筋肉）';if(n.includes('artery'))return '心臓を養う動脈の枝';if(n.includes('vein')||n.includes('sinus'))return '心臓の血液を集める静脈';return localizeAnatomyName(p.name);}
function tint(p:Part,kind:Kind){const n=p.name.toLowerCase();if(kind==='heart')return n.includes('pulmonary vein')?'#bd4c55':n==='pulmonary trunk'||n.includes('vena cava')?'#557f9b':n==='ascending aorta'?'#b8464c':n.includes('cavity')?(n.includes('right')?'#487faa':'#bf565b'):n.includes('valve')?'#e7c0a0':p.system==='venous'?'#597893':p.system==='arterial'?'#ad484a':'#b66b64';return n.includes('lens')?'#d5e9e7':n.includes('cornea')?'#cce0e0':n.includes('iris')?'#789080':n.includes('retina')?'#dc8a77':n.includes('nerve')?'#d4c59a':n.includes('sclera')?'#ebe5dd':'#c79891';}
function describe(p:Part|undefined,kind:Kind){
 if(!p)return '模型をタップすると部品名が分かります。ドラッグで回転、ピンチやホイールで拡大できます。';
 const chamber=CHAMBERS.find(c=>c.id===p.id);if(chamber)return `${chamber.name}：${chamber.role}部屋です。前半分を開くと、内側の空間と壁の切り口が見えます。壁の厚みは学習用の補助表現です。`;
 const n=p.name.toLowerCase();
 if(n.includes('lens'))return '水晶体は透明なレンズ。近くを見ると厚くなり、網膜にピントを合わせます。取り出して横から形を確かめよう。';
 if(n.includes('iris'))return '虹彩は中央の穴（瞳孔）の大きさを変え、目に入る光の量を調節します。';
 if(n.includes('retina'))return '網膜は光を受け取り、神経の信号に変える薄い層です。';
 if(n.includes('cornea'))return '角膜は目の前にある透明な膜。光を通して曲げる働きがあります。';
 if(n.includes('optic nerve'))return '視神経は網膜からの信号を脳へ伝えます。';
 if(n.includes('sclera'))return '強膜は眼球を包む丈夫な膜です。半分ひらくと内側の部品が見えます。';
 if(n.includes('valve'))return '弁は圧力の差で開閉して逆流を防ぎます。この3D模型では元の弁の形を保ちながら、拍動に合わせた開閉の模式的な動きを観察できます。';
 if(n.includes('cavity'))return '血液が入る空間の形を色付きの立体で示しています。実際にこの色の固まりが入っているわけではありません。';
 return kind==='heart'?'心臓の筋肉や血管の部品です。拍動は動きを分かりやすくするための変形アニメーションです。':'眼球をつくる部品です。元に戻すと、他の部品との位置関係を確認できます。';
}

function heartLesson(guide:Guide):Partial<Settings>{
 return {guide,selected:guideSelection(guide),running:false,coupled:false,flowPlaying:false,showFlow:false};
}
function beatModel():Settings{
 return {...initialModel('heart',true),beatView:true,cut:false,running:true,coupled:true};
}
function choosePart(s:Settings,id:string):Settings{
 if(!s.guide)return {...s,selected:id};
 const room=CHAMBERS.findIndex(c=>c.id===id);
 if(s.beatView&&room>=0)return {...s,running:false,scrub:room%2===0?.12:.38,scrubRevision:s.scrubRevision+1};
 return room<0?s:{...s,...heartLesson(heartChoice(s.guide,room))};
}
function initialModel(kind:Kind,middle:boolean):Settings{
 return {...defaults,cut:kind==='heart',...(kind==='heart'&&middle?{...heartLesson(heartIntro),labels:true,slow:true,xray:true,muted:true}: {})};
}
export default function OrganModel({atlas,kind,onClose,middleHeart=false,initialRoom=-1,beatIntro=false,onCircuit}:{beatIntro?:boolean;initialRoom?:number;onCircuit?:()=>void;atlas:Atlas;kind:Kind;onClose:()=>void;middleHeart?:boolean}){
 const detail=atlas.organDetails?.[kind];
 const parts=useMemo(()=>detail?.parts??organParts(atlas,kind),[atlas,detail,kind]);
 const [settings,setSettings]=useState<Settings>(()=>{
  if(beatIntro)return beatModel();
  const model=initialModel(kind,middleHeart);
  return initialRoom<0?model:choosePart(model,CHAMBERS[initialRoom].id);
 }),[ready,setReady]=useState(false),[error,setError]=useState(''),[phase,setPhase]=useState('停止中'),[audioError,setAudioError]=useState(''),[beatPhase,setBeatPhase]=useState(0),[eyeStep,setEyeStep]=useState(-1);
 const host=useRef<HTMLDivElement>(null),latest=useRef(settings),close=useRef(onClose),cycleSlider=useRef<HTMLInputElement>(null),audio=useRef<AudioContext|null>(null),master=useRef<GainNode|null>(null);
 latest.current=settings;close.current=onClose;
 const update=(p:Partial<Settings>)=>setSettings(s=>({...s,...p}));
 const beatDiagram=useRef<HTMLDivElement>(null);
 const guide=settings.guide,beating=settings.beatView,finished=beating&&beatPhase===1;
 const [simple,setSimple]=useState(false);
 const diagram=!!guide&&simple;
 const diagramRef=useRef(false);diagramRef.current=diagram;
 const phaseIndex=finished?4:heartCycle(beatPhase).stage;
 function openBeat(){
  setSimple(false);setBeatPhase(0);
  if(!settings.muted)prepareSound();
  setSettings(s=>({...beatModel(),reset:s.reset+1,scrubRevision:s.scrubRevision+1,bpm:s.bpm,muted:s.muted}));
 }
 function playBeat(single:boolean){
  if(!settings.muted)prepareSound();
  update({running:true,single,...(single||finished?{scrub:0,scrubRevision:settings.scrubRevision+1}:{})});
 }
 const pumpOrder=[0,2,1,3];
 function changeMode(middle:boolean){
  setSimple(false);
  setSettings(s=>({...initialModel(kind,middle),reset:s.reset+1,volume:s.volume,bpm:s.bpm,muted:s.muted}));
 }
 async function start(){
  if(settings.running){update({running:false,flowPlaying:false});return;}
  update({...(guide?.mode==='rooms'?{guide:heartIntro,selected:''}:{}),running:true,coupled:true,flowPlaying:false,solo:false,drag:false,spread:0,opened:CHAMBERS.map(c=>c.id),showFlow:true});
  prepareSound();
 }
 function prepareSound(){
  try{audio.current??=new AudioContext();if(!master.current){master.current=audio.current.createGain();master.current.gain.value=settings.volume;master.current.connect(audio.current.destination);}setAudioError('音声を準備しています…');void audio.current.resume().then(()=>setAudioError('')).catch(()=>setAudioError('音を開始できませんでした。Chromeで開き直し、端末の音量・ミュートを確認してください。'));}catch{setAudioError('音を開始できませんでした。Chromeで開き直し、端末の音量・ミュートを確認してください。');}
 }
 useEffect(()=>{if(master.current)master.current.gain.value=settings.muted||!settings.running?0:settings.volume;},[settings.muted,settings.volume,settings.running]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close.current();};window.addEventListener('keydown',key);return()=>{window.removeEventListener('keydown',key);void audio.current?.close();};},[]);
 useEffect(()=>{
  const el=host.current!;let disposed=false,raf=0,loaded=false,dirty=true;const abort=new AbortController();
  let renderer:T.WebGLRenderer;
  try{renderer=new T.WebGLRenderer({antialias:true});}catch{setError('3D表示を開始できませんでした。ブラウザーを再読み込みしてください。');return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setClearColor(kind==='heart'?'#e5e9e6':'#eaf0f1');renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.outputColorSpace=T.SRGBColorSpace;renderer.localClippingEnabled=true;el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label',`${kind==='heart'?'拍動する心臓':'部品を取り出せる目'}の3D模型。ドラッグで回転、部品をタップで選択。`);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,100),controls=new OrbitControls(camera,renderer.domElement);
  controls.addEventListener('change',()=>{dirty=true;});
  controls.enableDamping=true;controls.minDistance=.6;controls.maxDistance=12;controls.enablePan=true;
  scene.add(new T.HemisphereLight('#ffffff','#708594',2));const light=new T.DirectionalLight('#fff3ea',3);light.position.set(-3,4,5);scene.add(light);const fill=new T.DirectionalLight('#c4dfff',2);fill.position.set(3,1,-3);scene.add(fill);
  scene.children.forEach(child=>{if(child instanceof T.Light)child.layers.enable(1);});
  const group=new T.Group();scene.add(group);
  const box=new T.Box3();for(const p of parts.filter(p=>kind!=='heart'||!HEART_VESSEL_IDS.includes(p.id)))box.union(new T.Box3(new T.Vector3().fromArray(p.bounds[0]),new T.Vector3().fromArray(p.bounds[1])));
  const center=box.getCenter(new T.Vector3());let extent=Math.max(...box.getSize(new T.Vector3()).toArray());
  if(kind==='eye'){const lens=parts.find(p=>p.name.toLowerCase()==='right lens');if(lens){const lensBox=new T.Box3(new T.Vector3().fromArray(lens.bounds[0]),new T.Vector3().fromArray(lens.bounds[1]));lensBox.getCenter(center);const diameter=Math.max(...lensBox.getSize(new T.Vector3()).toArray());center.z-=diameter*.7;extent=diameter*3.2;}}
  const scale=2/extent,plane=new T.Plane(kind==='eye'?new T.Vector3(-1,0,0):new T.Vector3(0,0,-1),0);
 type Piece={shell?:ReturnType<typeof createChamberWall>;section:T.Plane;cutZ:number;mesh:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;part:Part;base:T.Vector3;offset:T.Vector3;spread:T.Vector3};const pieces:Piece[]=[];
  function fit(){const overview=kind==='heart'&&latest.current.cut;controls.target.set(0,0,0);if(latest.current.guide){
   // Flush any remaining orbit inertia before restoring the teaching view.
   controls.enableDamping=false;controls.update();controls.enableDamping=true;controls.target.set(0,0,0);
   if(latest.current.beatView)controls.target.y=.13;
   const distance=Math.max(latest.current.beatView?4.4:3.55,3.65/Math.max(.35,camera.aspect));
   camera.position.set(distance*.38,distance*.27+controls.target.y,distance*.885);controls.update();return;
  }const distance=Math.max(overview?5.1:4,(overview?3.7:3)/Math.max(.35,camera.aspect));if(kind==='heart'){const view=latest.current.view;camera.position.set(view==='oblique'?-distance*.5:0,.35,view==='back'?-distance:distance*(view==='oblique'?.87:1));}else camera.position.set(2.5,.6,distance);controls.update();}
  const resize=()=>{if(!el.clientWidth||!el.clientHeight)return;renderer.setSize(el.clientWidth,el.clientHeight);camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();fit();dirty=true;};const observer=new ResizeObserver(resize);observer.observe(el);resize();
  (async()=>{try{
   for(const ci of new Set(parts.map(p=>p.chunk))){
    const chunk=(detail?.chunks??atlas.chunks)[ci],compressed=!!chunk.gzip&&typeof DecompressionStream!=='undefined';
    const response=await fetch(new URL((compressed?chunk.gzip!:chunk.url).replace(/^\/+/,''),document.baseURI),{signal:abort.signal});
    const buffer=await decodeModelResponse(response,chunk.bytes,compressed);if(disposed)return;
    for(const p of parts.filter(p=>p.chunk===ci)){
     const g=new T.BufferGeometry(),positions=new Float32Array(buffer,p.positions,p.vertexCount*3).slice();
     const base=new T.Vector3().fromArray(p.bounds[0]).add(new T.Vector3().fromArray(p.bounds[1])).multiplyScalar(.5);
     for(let i=0;i<positions.length;i+=3){positions[i]=(positions[i]-base.x)*scale;positions[i+1]=(positions[i+1]-base.y)*scale;positions[i+2]=(positions[i+2]-base.z)*scale;}
     g.setAttribute('position',new T.BufferAttribute(positions,3));g.setAttribute('normal',new T.BufferAttribute(new Int16Array(buffer,p.normals,p.vertexCount*3),3,true));g.setIndex(new T.BufferAttribute(new Uint32Array(buffer,p.indices,p.indexCount),1));g.computeBoundingSphere();g.computeBoundingBox();
     const glass=kind==='eye'&&/cornea|vitreous/i.test(p.name);const m=new T.MeshStandardMaterial({color:tint(p,kind),roughness:kind==='heart'?.54:.45,metalness:.02,side:T.DoubleSide,transparent:glass,opacity:glass?.18:1,depthWrite:!glass});const mesh=new T.Mesh(g,m);base.sub(center).multiplyScalar(scale);mesh.position.copy(base);group.add(mesh);
     const spread=base.clone();if(spread.length()<.05)spread.set(.2,0,.4);spread.normalize().multiplyScalar(.65);
     if(kind==='eye'&&/lens|cornea|iris/i.test(p.name))spread.set(/lens/i.test(p.name)?-.65:/iris/i.test(p.name)?-.25:.25,0,1);
     const chamber=CHAMBERS.find(c=>c.id===p.id);
     const shell=chamber?createChamberWall(g,p.id):undefined;if(shell){mesh.add(shell.outer,shell.rim);shell.outer.userData.chamberId=p.id;shell.rim.userData.chamberId=p.id;m.side=T.BackSide;m.color.set('#a96159');}
     pieces.push({mesh,part:p,base,offset:new T.Vector3(),spread,shell,section:new T.Plane(new T.Vector3(0,0,-1),base.z),cutZ:0});
    }
   }
   loaded=true;dirty=true;setReady(true);
  }catch(e){if(!disposed)setError(e instanceof Error?e.message:'3D模型を読み込めませんでした。');}})();
  const ray=new T.Raycaster(),pointer=new T.Vector2(),dragPlane=new T.Plane(),intersection=new T.Vector3(),dragStart=new T.Vector3(),savedOffset=new T.Vector3();let dragging:Piece|undefined,downX=0,downY=0,pointerId=-1;
  function nativePoint(match:(p:Part)=>boolean,fallback:T.Vector3){const bounds=new T.Box3();for(const p of parts.filter(match))bounds.union(new T.Box3(new T.Vector3().fromArray(p.bounds[0]),new T.Vector3().fromArray(p.bounds[1])));return bounds.isEmpty()?fallback.clone():bounds.getCenter(new T.Vector3()).sub(center).multiplyScalar(scale);}
  const chamberPoints=CHAMBERS.map(c=>nativePoint(p=>p.id===c.id,new T.Vector3(...c.position)));
  const landmarks:HeartLandmarks={chambers:chamberPoints,tricuspid:nativePoint(p=>p.name.toLowerCase().includes('tricuspid valve'),chamberPoints[1]),mitral:nativePoint(p=>p.name.toLowerCase().includes('mitral valve'),chamberPoints[3]),pulmonaryValve:nativePoint(p=>p.name.toLowerCase().includes('pulmonary valve'),chamberPoints[1]),aorticValve:nativePoint(p=>p.name.toLowerCase().includes('aortic valve'),chamberPoints[3]),pulmonaryTrunk:nativePoint(p=>p.id==='FJ2966',new T.Vector3(0,1,0)),aorta:nativePoint(p=>p.id==='FJ3413',new T.Vector3(.4,1,0)),venaCava:nativePoint(p=>p.id==='FJ3645',chamberPoints[0]),pulmonaryVein:nativePoint(p=>p.id==='FJ2933',chamberPoints[2])};
  const flow=kind==='heart'?createHeartFlow(scene,el,id=>setSettings(s=>choosePart(s,id)),landmarks):null;
  const rotationAxis=new T.Vector3(0,1,0);
  const ventricleAnchor=chamberPoints[1].clone().add(chamberPoints[3]).multiplyScalar(.5),transformScale=new T.Vector3(),transformPoint=new T.Vector3();
  const wallPlane=new T.Plane(new T.Vector3(0,0,-1),1.5);
  const peelPlane=new T.Plane(new T.Vector3(0,0,-1),1.5);
  let opening=latest.current.cut?1:0;
  const vesselFloor=new T.Plane(new T.Vector3(0,1,0),1.2);
  let currentBeat=heartCycle(0);
  function transform(point:T.Vector3,chamber:number){if(chamber<0||(!latest.current.running&&!latest.current.coupled))return transformPoint.copy(point);const atrium=chamber===0||chamber===2,amount=atrium?currentBeat.atrial:currentBeat.ventricular;const anchor=atrium?chamberPoints[chamber]:ventricleAnchor;const teaching=latest.current.beatView;
   const width=1-amount*(teaching?(atrium?.18:.22):(atrium?.085:.13));
   transformScale.set(width,1-amount*(teaching?(atrium?.14:.16):(atrium?.04:.065)),width);
   transformPoint.copy(point).sub(anchor).multiply(transformScale).applyAxisAngle(rotationAxis,atrium?0:amount*.035).add(anchor);
   if(teaching&&!atrium)transformPoint.y+=amount*.066;
   return transformPoint;}
  function cast(e:PointerEvent){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);ray.setFromCamera(pointer,camera);}
  function hit(e:PointerEvent){cast(e);const meshes=pieces.filter(p=>p.mesh.visible&&(!latest.current.guide||p.shell)).map(p=>p.mesh);return ray.intersectObjects(meshes,true).find(h=>{if(!h.object.visible)return false;const piece=pieces.find(p=>p.mesh===h.object||p.part.id===h.object.userData.chamberId);return !!piece&&(!latest.current.cut||!latest.current.opened.includes(piece.part.id)||piece.section.distanceToPoint(h.point)>=-1e-5);});}
  function down(e:PointerEvent){downX=e.clientX;downY=e.clientY;pointerId=e.pointerId;if(!latest.current.drag)return;const h=hit(e);if(!h)return;dragging=pieces.find(p=>p.mesh===h.object||p.part.id===h.object.userData.chamberId);if(!dragging)return;controls.enabled=false;renderer.domElement.setPointerCapture(e.pointerId);dragPlane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(new T.Vector3()),h.point);dragStart.copy(h.point);savedOffset.copy(dragging.offset);const selectedId=dragging.part.id;setSettings(s=>({...s,selected:selectedId,running:false}));}
  function move(e:PointerEvent){if(!dragging||e.pointerId!==pointerId)return;cast(e);if(ray.ray.intersectPlane(dragPlane,intersection)){dragging.offset.copy(savedOffset).add(intersection.clone().sub(dragStart));dirty=true;}}
  function up(e:PointerEvent){if(dragging){dragging=undefined;controls.enabled=true;return;}if(Math.hypot(e.clientX-downX,e.clientY-downY)>6)return;
   const pin=latest.current.guide&&flow?.pickPin(e.clientX,e.clientY);
   if(pin){setSettings(s=>choosePart(s,pin));return;}
   const h=hit(e),p=pieces.find(p=>p.mesh===h?.object||p.part.id===h?.object.userData.chamberId);if(p){if(kind==='eye')setEyeStep(-1);setSettings(s=>choosePart(s,p.part.id));}}
  function cancel(){dragging=undefined;controls.enabled=true;}
  renderer.domElement.addEventListener('pointerdown',down,true);renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointercancel',cancel);
  let last=performance.now(),cycle=0,lastStage=-1,lastReset=0,wasRunning=false,lastSolo='',lastCut=latest.current.cut,flowProgress=0,lastFlowStep=-1,lastDepth=-1,lastScrub=-1,lastView=-1;
  function sound(high:boolean){const ctx=audio.current,gainOut=master.current;if(!ctx||!gainOut||ctx.state!=='running')return;const now=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(high?105:78,now);osc.frequency.exponentialRampToValueAtTime(high?55:42,now+.11);gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.75,now+.012);gain.gain.exponentialRampToValueAtTime(.001,now+.16);osc.connect(gain).connect(gainOut);osc.start(now);osc.stop(now+.17);osc.onended=()=>{osc.disconnect();gain.disconnect();};}
  let lastRenderedSettings:Settings|undefined;
  function animate(now:number){if(disposed)return;raf=requestAnimationFrame(animate);const s=latest.current,dt=Math.min((now-last)/1000,.08);last=now;const beatDt=dt*(s.slow?.25:1);
   if(!loaded||document.hidden)return;
   controls.update();
   const target=s.cut?1:0;
   if(!dirty&&s===lastRenderedSettings&&!s.running&&!s.flowPlaying&&opening===target)return;
   // Peel the outer tissues from front to back without resetting the camera or clock.
   opening=s.beatView?opening+Math.sign(target-opening)*Math.min(Math.abs(target-opening),dt*1.6):target;
   peelPlane.constant=1.2-2.5*opening;
   wallPlane.constant=Math.max(-.06,peelPlane.constant);
   // Inner and outer anatomical meshes share surfaces. Give the back wall its
   // own depth buffer while open, preserving its silhouette from either side.
   const sectionLayers=s.beatView&&opening>=.5;
   const overview=kind==='heart'&&s.cut&&!s.solo;
   if((!s.beatView&&s.cut!==lastCut)||s.viewRevision!==lastView){fit();lastCut=s.cut;lastView=s.viewRevision;}
   if(s.flowStep!==lastFlowStep){flowProgress=0;lastFlowStep=s.flowStep;}
   if(overview&&s.flowPlaying&&loaded){flowProgress+=dt/1.8;if(flowProgress>=1){flowProgress=0;setSettings(v=>({...v,flowStep:(v.flowStep+1)%FLOW_STEPS.length}));}}
   if(s.reset!==lastReset){lastStage=-1;for(const p of pieces)p.offset.set(0,0,0);fit();cycle=0;lastReset=s.reset;}
   if(s.scrubRevision!==lastScrub){cycle=s.scrub;lastScrub=s.scrubRevision;lastStage=-1;}
   const previous=cycle;
   if(s.running){
    if(s.beatView){
     const next=advanceBeat(cycle,dt,s.slow,s.bpm,s.single);
     cycle=next.phase;
     if(next.done)setSettings(v=>v===s?{...v,running:false}:v);
    }else{
     if(!wasRunning)lastStage=-1;
     cycle=(cycle+beatDt*s.bpm/60)%1;
    }
   }
   wasRunning=s.running;
   currentBeat=heartCycle(cycle===1?.999999:cycle);
   if(cycleSlider.current)cycleSlider.current.value=String(s.beatView?lessonPosition(cycle):cycle);
   if(beatDiagram.current){
    beatDiagram.current.style.setProperty('--atria',String(1-.23*currentBeat.atrial));
    beatDiagram.current.style.setProperty('--ventricles',String(1-.26*currentBeat.ventricular));
   }
   const stage=currentBeat.stage;
   if(s.beatView&&s.running){
    if(previous<.14&&cycle>=.14)sound(true);
    if(previous<.48&&cycle>=.48)sound(false);
   }
   if(stage!==lastStage||cycle===1){
    if(!s.beatView&&s.running&&(stage===1||stage===3))sound(stage===1);
    setPhase(currentBeat.text);setBeatPhase(cycle);lastStage=stage;
   }
   if(diagramRef.current)return;
   if(s.depth!==lastDepth&&loaded){for(const p of pieces){if(!p.shell)continue;p.mesh.remove(p.shell.outer,p.shell.rim);p.shell.dispose();p.mesh.geometry.computeBoundingBox();p.cutZ=(.5-s.depth)*p.mesh.geometry.boundingBox!.getSize(new T.Vector3()).z;p.shell=createChamberWall(p.mesh.geometry,p.part.id,p.cutZ);p.shell.outer.userData.chamberId=p.part.id;p.shell.rim.userData.chamberId=p.part.id;p.mesh.add(p.shell.outer,p.shell.rim);}lastDepth=s.depth;}
   const eyeFocus=kind==='eye'&&!!s.selected&&!s.solo&&s.cut&&/lens|retina/i.test(parts.find(part=>part.id===s.selected)?.name??'');
   for(const p of pieces){
    const n=p.part.name.toLowerCase(),cavity=n.includes('cavity'),chamber=CHAMBERS.find(c=>c.id===p.part.id);
    const opened=s.opened.includes(p.part.id);
    const nativeWall=n.startsWith('wall of'),coronary=p.part.system==='arterial'||p.part.system==='venous';
    const isPort=HEART_VESSEL_IDS.includes(p.part.id);
    const shellView=kind==='heart'&&s.cut&&!s.solo;
    p.mesh.visible=(!s.solo||s.selected===p.part.id)&&(!cavity||s.cut||s.selected===p.part.id)&&!(shellView&&(nativeWall||coronary&&!isPort));
    p.mesh.layers.set(sectionLayers&&nativeWall?1:0);
    if(s.beatView){
     p.mesh.visible=chamber?opening>0:nativeWall||opening<1&&(coronary||isPort);
     if(!p.mesh.visible)continue;
    }else if(s.guide&&!chamber){p.mesh.visible=false;continue;}
    p.mesh.material.emissive.set(p.part.id===s.selected?(kind==='eye'?'#24665d':'#2c160f'):'#000000');
    if(kind==='heart'){
     const opacity=heartFocusOpacity(p.part.id,s.selected,s.focusChamber&&s.cut&&!s.solo);
     for(const material of [p.mesh.material,...(p.shell?[p.shell.outer.material,p.shell.rim.material]:[])]){const transparent=opacity<1;if(material.transparent!==transparent){material.transparent=transparent;material.needsUpdate=true;}material.opacity=opacity;material.depthWrite=!transparent;}
    }
    p.mesh.position.copy(p.base).addScaledVector(p.spread,s.spread).add(p.offset);p.mesh.rotation.set(0,0,0);p.mesh.scale.setScalar(1);
    if(kind==='heart'){
     const atriumIndex=n.includes('right atrium')?0:n.includes('left atrium')?2:-1;
     const chamberIndex=atriumIndex>=0?atriumIndex:isPort?-1:1;
     if(s.running||s.coupled){p.mesh.position.copy(transform(p.base,chamberIndex)).addScaledVector(p.spread,s.spread).add(p.offset);if(chamberIndex>=0){p.mesh.scale.copy(transformScale);p.mesh.rotation.y=atriumIndex>=0?0:currentBeat.ventricular*.035;}}
     if(n.includes('valve')){
      const av=n.includes('mitral')||n.includes('tricuspid'),open=av?currentBeat.avOpen:currentBeat.outletOpen;
      // Actual leaflet meshes move about their upper attachment. Angles are illustrative.
      const opening=(s.running||s.coupled)&&open?.45:0;
      const hinge=p.mesh.geometry.boundingBox!.max.y*p.mesh.scale.y;
      const sign=n.includes('posterior')?-1:1;p.mesh.rotation.x=opening*sign;p.mesh.position.y+=hinge*(1-Math.cos(opening));p.mesh.position.z-=hinge*Math.sin(opening)*sign;
     }
     if(chamber){
      p.mesh.material.side=T.BackSide;
      p.mesh.material.color.set(s.guide?chamber.color:'#a96159');
      if(p.shell)p.shell.outer.material.color.set(s.guide?chamber.color:'#ac5851');
      p.section.setFromNormalAndCoplanarPoint(new T.Vector3(0,0,-1).applyEuler(p.mesh.rotation),new T.Vector3(0,0,p.cutZ).multiply(p.mesh.scale).applyEuler(p.mesh.rotation).add(p.mesh.position));
      const section=(s.beatView||s.cut)&&opened;
      p.mesh.material.clippingPlanes=section?[p.section]:[];
      if(p.shell){p.shell.outer.visible=true;p.shell.outer.material.clippingPlanes=section?[p.section]:[];p.shell.rim.visible=section;p.shell.outer.material.emissive.copy(p.mesh.material.emissive);}
     }else if(s.beatView)p.mesh.material.clippingPlanes=nativeWall?[wallPlane]:isPort?[vesselFloor,peelPlane]:[peelPlane];
     else p.mesh.material.clippingPlanes=isPort?[vesselFloor]:kind==='heart'?[]:s.cut?[plane]:[];
    }else{const glass=/cornea|vitreous/i.test(n),glassOpacity=s.solo&&p.part.id===s.selected?.62:.18;const opacity=eyeFocus&&p.part.id!==s.selected?Math.min(glass?glassOpacity:1,/sclera|choroid/i.test(n)?.16:.4):glass?glassOpacity:1;const transparent=opacity<1;if(p.mesh.material.transparent!==transparent){p.mesh.material.transparent=transparent;p.mesh.material.needsUpdate=true;}p.mesh.material.opacity=opacity;p.mesh.material.depthWrite=!transparent;p.mesh.material.clippingPlanes=s.cut&&!(n==='right lens'&&p.part.id===s.selected)?[plane]:[];if(n==='right lens')p.mesh.scale.set(1,1,s.near?1.35:1);}
   }
   const soloKey=s.solo?s.selected:'';
   if(soloKey!==lastSolo){if(soloKey){const p=pieces.find(p=>p.part.id===soloKey);if(p){const anchor=kind==='eye'&&p.part.name.toLowerCase()==='right cornea'?pieces.find(piece=>piece.part.name.toLowerCase()==='right iris')??p:p;const sphere=anchor.mesh.geometry.boundingSphere,radius=(sphere?.radius??.3)*(anchor===p?1:1.2),target=anchor.mesh.localToWorld(sphere?.center.clone()??new T.Vector3());controls.target.copy(target);const direction=kind==='eye'&&p.part.name.toLowerCase()==='right lens'?new T.Vector3(1,.12,.35):new T.Vector3(.5,.15,1);camera.position.copy(target).add(direction.normalize().multiplyScalar(Math.max(.8,radius*5.4/Math.min(1,camera.aspect))));}}else fit();lastSolo=soloKey;}
   flow?.update(camera,overview&&(!s.beatView||opening===1),s.flowStep,flowProgress,s.coupled,s.running,currentBeat,beatDt,s.bpm,s.showFlow,transform,s.flowScope,s.xray,s.selected,s.labels,!!s.guide);
   if(sectionLayers){
    const front=camera.position.z>controls.target.z;
    camera.layers.set(front?1:0);
    renderer.render(scene,camera);
    renderer.autoClear=false;
    renderer.clearDepth();
    camera.layers.set(front?0:1);
    renderer.render(scene,camera);
    renderer.autoClear=true;
    camera.layers.set(0);
   }else renderer.render(scene,camera);
   lastRenderedSettings=s;dirty=false;
  }raf=requestAnimationFrame(animate);
  return()=>{disposed=true;abort.abort();cancelAnimationFrame(raf);observer.disconnect();controls.dispose();flow?.dispose();for(const p of pieces){p.shell?.dispose();p.mesh.geometry.dispose();p.mesh.material.dispose();}renderer.dispose();renderer.domElement.remove();};
 },[atlas,detail,kind,parts]);
 const selected=parts.find(p=>p.id===settings.selected),selectedChamber=CHAMBERS.find(c=>c.id===settings.selected),observation=heartObservationState(beatPhase);
 const chooseEyeStep=(index:number)=>{const step=EYE_ROUTE[index],part=parts.find(p=>p.name.toLowerCase()===step.name);if(!part)return;setEyeStep(index);update({selected:part.id,cut:step.cut,solo:false,spread:0,drag:false});};
 const observe=(p:number)=>{setPhase(heartCycle(p).text);setBeatPhase(p);update({scrub:p,scrubRevision:settings.scrubRevision+1,running:false,coupled:true,flowPlaying:false,cut:true,spread:0,drag:false});};
 return <section className={beating?'model-workbench beginner beating':guide?'model-workbench beginner':'model-workbench'} role="dialog" aria-modal="true" aria-label="手で動かす3D模型">
  <header><div><span>{guide?'中学校理科 · 二心房二心室':'手で動かす3D模型'} · BodyParts3D</span><h2>{beating?'心臓の1拍を見よう':kind==='heart'?'心臓の四つの部屋と血液の流れ':'目を回して、分解してみる'}</h2></div>{onCircuit&&<button onClick={onCircuit}>← 血液の一周に戻る</button>}<button onClick={onClose}>閉じる ×</button></header>
  <div className="model-workspace"><div className="model-stage">
   {beating?<div className="heart-display">
    <button className="model-primary" onClick={()=>update({cut:!settings.cut})}>{settings.cut?'前半分を戻す':'前半分を外す'}</button>
    <button onClick={()=>update({viewRevision:settings.viewRevision+1})}>正面に戻す</button>
    {settings.cut&&<button onClick={()=>update({labels:!settings.labels})}>{settings.labels?'名前を隠す':'名前を表示'}</button>}
   </div>:guide&&<div className="heart-display">
    <button aria-pressed={!simple} onClick={()=>{setSimple(false);update({viewRevision:settings.viewRevision+1});}}>3D模型</button>
    <button aria-pressed={simple} onClick={()=>setSimple(true)}>かんたん図</button>
    {!simple&&<><button onClick={()=>update({viewRevision:settings.viewRevision+1})}>最初の向きに戻す</button>
    <button aria-pressed={settings.labels} onClick={()=>update({labels:!settings.labels})}>{settings.labels?'名前を隠す':'名前を表示'}</button></>}
   </div>}
   {diagram&&<div className="pump-stage"><PumpDiagram phase={settings.coupled?[1,3,2,3,0][phaseIndex]:0} running={settings.running} selected={pumpOrder.findIndex(i=>CHAMBERS[i].id===settings.selected)} select={index=>setSettings(s=>choosePart(s,CHAMBERS[pumpOrder[index]].id))}/></div>}
   <div ref={host} className="model-canvas" hidden={diagram}/>{!ready&&!error&&<p className="model-status" role="status">器官の3Dデータを読み込み中…</p>}{error&&<p className="model-status" role="alert">{error}</p>} {beating?<><BeatCaption stage={phaseIndex} finished={finished}/>
    <div className="beat-hint">{settings.cut?'部屋を押すと、そこが縮んだ場面で止まります':'指で回転できます。心臓の先が動く様子を見よう。'}</div></>:guide?<><div className="heart-key">
    <b className="oxygen-poor">青 · 酸素が少ない</b><b className="oxygen-rich">赤 · 酸素が多い</b>
    <span>血液はどちらも赤色です。模型は部屋を色分けしています。</span>
   </div>
   <div className="pulse-note">{settings.coupled?<>{settings.running?'':'停止中　'}{['心房が縮むと、血液が心室に入る','ドッ　心房と心室の間の弁が閉じる','心室が縮み、肺と全身に送り出す','クン　心室の出口の弁が閉じる','心室がゆるみ、血液が流れ込む'][heartCycle(beatPhase).stage]}</>:diagram?'黄色の横線は閉じた弁。矢印をたどろう。':'指で回して、部屋の位置を確かめよう'}</div>
   {guide.mode==='rooms'?<div className="heart-playback">
    <button className="model-primary" disabled={!ready} onClick={()=>diagram?void start():openBeat()}>{!diagram?'▶ 外観と拍動を見る':settings.running?'拍動を止める':'▶ 拍動を見る'}</button>
    {diagram&&<><button aria-pressed={!settings.muted} onClick={()=>update({muted:!settings.muted})}>{settings.muted?'心音を入れる':'心音を消す'}</button>
    <button aria-pressed={settings.slow} onClick={()=>update({slow:!settings.slow})}>{settings.slow?'ゆっくり（¼倍）':'通常の速さ'}</button></>}
   </div>:<div className="heart-playback"><button onClick={()=>update(heartLesson(heartIntro))}>4つの部屋と拍動に戻る</button></div>}{audioError&&<p role="alert">{audioError}</p>}</>:<><div className="model-caption">{kind==='heart'&&settings.cut?'前側を開いた心臓 · ドラッグで角度を変える':settings.drag?'部品をつかんで移動 · 空いている所で回転':'ドラッグで回転 · ピンチ／ホイールで拡大'}<br/>{selected?partName(selected):'部品をタップして選択'}</div>{kind==='heart'&&<div className="model-beat" role="status">{phase}<small>{settings.bpm}回／分{settings.slow?'（観察用に4倍ゆっくり）':''} · {settings.muted?'消音':`音量 ${Math.round(settings.volume*100)}%`}</small></div>}</>}</div>
  <aside className="model-tools" key={beating?'beat':guide?'intro':'detail'}>
   {beating?<><BeatLesson stage={phaseIndex} finished={finished} running={settings.running} single={settings.single} slow={settings.slow}
    muted={settings.muted} ready={ready} bpm={settings.bpm} slider={cycleSlider} diagram={beatDiagram}
    seek={scrub=>update({scrub,scrubRevision:settings.scrubRevision+1,running:false})}
    play={playBeat} pause={()=>update({running:false})} speed={slow=>update({slow})}
    sound={()=>{if(settings.muted)prepareSound();update({muted:!settings.muted});}} rooms={()=>changeMode(true)}/>
    {audioError&&<p role="alert">{audioError}</p>}</>:guide?<><MiddleHeart guide={guide} change={next=>update(heartLesson(next))} playing={settings.coupled}/>
    <p>{settings.coupled?'「ドッ」「クン」は弁が閉じるときの心音を表した合成音です。弁は血液の逆流を防ぎます。':'図は正面から見た模式図です。模型では血管や弁を省き、部屋の内側を見せています。'}</p>
    <button onClick={()=>changeMode(false)}>血管・弁も含めて詳しく見る</button>
   </>:<>
   {kind==='heart'&&<button onClick={openBeat}>外観から1拍ずつ観察する</button>}
   {kind==='heart'&&<button onClick={()=>changeMode(true)}>中学校の4つの部屋・血液の旅へ</button>}
   {kind==='heart'&&<section className="four-chamber-tools" aria-label="二心房・二心室と血液の流れ">
    <button className="model-primary" disabled={!ready} onClick={()=>void start()}>{settings.running?'■ 拍動・心音・血流を一緒に停止':settings.cut?'▶ 拍動・心音・血流を一緒に再生':'▶ 外観の拍動と心音を再生'}</button>
    {settings.coupled&&<div className="flow-current" role="status"><strong>{phase}</strong><p>左右の心室は一緒に縮みます。血流の線と速さは学習用の表現です。</p></div>}
    <button className="model-primary" aria-pressed={settings.cut} onClick={()=>update({cut:!settings.cut,solo:false,spread:0,drag:false,selected:''})}>{settings.cut?'前側を閉じて外観を見る':'前側を開いて内部を見る'}</button>
    {settings.cut&&<div className="organ-guide"><h3>四つの部屋を見つけよう</h3><p>下の配置は正面から見た模式図です。部屋を選ぶと、3D模型の対応する部屋が強調されます。</p><div className="chamber-sides" aria-hidden="true"><span>体の右（画面左）</span><span>体の左（画面右）</span></div><div className="chamber-picks chamber-map">{[CHAMBERS[0],CHAMBERS[2],CHAMBERS[1],CHAMBERS[3]].map(c=><button key={c.id} className={c.name.startsWith('右')?'chamber-right':'chamber-left'} aria-pressed={settings.selected===c.id} onClick={()=>update({selected:c.id,solo:false})}><strong>{c.name}</strong><small>{c.name.includes('心房')?'血液を受け取る':c.name==='右心室'?'肺へ送り出す':'全身へ送り出す'}</small></button>)}</div><p className="chamber-map-note">上が心房、下が心室。実際の立体の位置や形は模式図と異なります。</p></div>}
    {selectedChamber&&<div className="heart-chamber-info" aria-live="polite"><strong>{selectedChamber.name}</strong><dl><dt>入ってくる道</dt><dd>{selectedChamber.inflow}</dd><dt>出ていく道</dt><dd>{selectedChamber.outflow}</dd></dl><p>{selectedChamber.hint}</p><button onClick={()=>update({selected:'',solo:false})}>四つの部屋に戻す</button></div>}
    <div className="heart-flow-scope" role="group" aria-label="血流を表示する範囲"><button aria-pressed={settings.flowScope==='heart'} onClick={()=>update({flowScope:'heart'})}>心臓の中を中心に</button><button aria-pressed={settings.flowScope==='all'} onClick={()=>update({flowScope:'all'})}>肺・全身まで追う</button></div>
    {settings.flowScope==='all'&&<p className="flow-legend">心臓の上は肺、下は全身への道すじです。青は酸素が少なく、赤は酸素が多い血液を表します。</p>}
    <label className="model-check"><input type="checkbox" checked={settings.labels} onChange={e=>update({labels:e.target.checked})}/>模型の上に名前を表示</label>
    <details className="model-advanced"><summary>拍動・弁・血流を詳しく調べる</summary><div className="model-advanced-content">
    <nav className="heart-views" aria-label="心臓を見る方向">{([['front','正面'],['oblique','斜め前'],['back','後ろから']] as const).map(([view,title])=><button key={view} aria-pressed={settings.view===view} onClick={()=>update({view,viewRevision:settings.viewRevision+1,solo:false})}>{title}</button>)}</nav>
    <label className="model-check"><input type="checkbox" checked={settings.slow} onChange={e=>update({slow:e.target.checked})}/>1拍を4倍ゆっくり観察</label>
    <label className="model-check"><input type="checkbox" checked={settings.showFlow} onChange={e=>update({showFlow:e.target.checked})}/>血流の道すじと赤血球を表示</label>

    <label className="model-check"><input type="checkbox" checked={settings.xray} onChange={e=>update({xray:e.target.checked})}/>壁越しに血流を見る（透視）</label>
    <label>1拍を手で進める（操作すると停止）<input ref={cycleSlider} aria-label="1拍の進み具合" type="range" min="0" max=".999" step=".005" defaultValue={settings.scrub} onChange={e=>observe(+e.target.value)}/></label>
    <div className="heart-phase-key" role="group" aria-label="一拍を止めて観察">{HEART_OBSERVATION_STEPS.map((step,i)=><button key={step.title} aria-pressed={observation.key===i} onClick={()=>observe(step.phase)}>{step.title}</button>)}</div>
    <div className="heart-valve-state" aria-live="polite"><div><span>心房と心室の間<br/><small>三尖弁・僧帽弁</small></span><b className={observation.avOpen?'open':'closed'}>{observation.avOpen?'開く':'閉じる'}</b></div><div><span>心室の出口<br/><small>肺動脈弁・大動脈弁</small></span><b className={observation.outletOpen?'open':'closed'}>{observation.outletOpen?'開く':'閉じる'}</b></div></div>
    {settings.cut&&<><label>前側を開く深さ<input aria-label="前側を開く深さ" type="range" min=".3" max=".7" step=".02" value={settings.depth} onChange={e=>update({depth:+e.target.value})}/></label>
    <label className="model-check"><input type="checkbox" checked={settings.focusChamber} onChange={e=>update({focusChamber:e.target.checked})}/>選んだ部屋の周囲を透かす</label>

    <fieldset className="chamber-open"><legend>それぞれの前半分を開く</legend>{CHAMBERS.map(c=><label key={c.id}><input type="checkbox" checked={settings.opened.includes(c.id)} onChange={e=>update({opened:e.target.checked?[...settings.opened,c.id]:settings.opened.filter(id=>id!==c.id)})}/>{c.name}の前半分を開く</label>)}</fieldset>
    <p className="flow-legend">青い経路：酸素が少ない ／ 赤い経路：酸素が多い。流れる赤血球はどちらも赤色で示しています。</p>
    <p>一周する順序をゆっくり確認する</p><div className="model-tool-row"><button disabled={!ready} onClick={()=>update({flowPlaying:!settings.flowPlaying,coupled:false,running:false,flowScope:'all'})}>{settings.flowPlaying?'経路の案内を一時停止':'▶ 経路を順番に追う'}</button><button onClick={()=>update({flowPlaying:false,coupled:false,running:false,flowStep:(settings.flowStep+1)%8,flowScope:'all'})}>次の流れ</button></div>
    {!settings.coupled&&<div className="flow-current" aria-live="polite"><strong>{settings.flowStep+1}/8　{FLOW_STEPS[settings.flowStep].text}</strong><p>{FLOW_STEPS[settings.flowStep].detail}</p></div>}
    <details><summary>血液の道すじを選ぶ</summary>{FLOW_STEPS.map((step,i)=><button key={step.text} aria-pressed={settings.flowStep===i} onClick={()=>update({flowPlaying:false,coupled:false,running:false,flowStep:i,flowScope:'all'})}>{i+1}. {step.text}</button>)}</details>
    <p className="flow-note">心房・心室の壁、弁、血管、内側の空間を含む3D部品を元の位置で表示します。断面は観察用に前側を切り取ります。線と拡大した赤血球は血流の模式表現です。</p>
    <a href="https://www.nhlbi.nih.gov/health/heart/anatomy" target="_blank" rel="noreferrer">構造の参考：米国NIH・心臓のつくり</a>
    </>}
    </div></details>
   </section>}
   {kind==='eye'&&<section className="organ-guide" aria-label="目の構造"><h3>光の道すじを見てみよう</h3><p>順番に進むと、3D模型の対応する部位が強調されます。光が網膜に届いた後は神経の信号になります。</p><div className="eye-route" aria-label="目から脳までの道すじ">角膜 → 瞳孔 → 水晶体 → 網膜 → 視神経 → 脳</div><div className="eye-step" aria-live="polite">{eyeStep<0?<p>まず「道すじを始める」を押して、目に光が入るところから見てみよう。</p>:<><small>{eyeStep+1} / {EYE_ROUTE.length}</small><strong>{EYE_ROUTE[eyeStep].title}</strong><p>{EYE_ROUTE[eyeStep].description}</p></>}</div><div className="eye-step-controls">{eyeStep>0&&<button onClick={()=>chooseEyeStep(eyeStep-1)}>前へ</button>}<button className="model-primary" disabled={!ready} onClick={()=>chooseEyeStep(eyeStep<0||eyeStep===EYE_ROUTE.length-1?0:eyeStep+1)}>{eyeStep<0?'▶ 道すじを始める':eyeStep===EYE_ROUTE.length-1?'はじめから':'次へ'}</button></div><p>気になる部位からも選べます。</p><div className="eye-picks">{([['角膜','right cornea',false],['虹彩','right iris',false],['水晶体','right lens',true],['網膜','optic part of right retina',true],['視神経','right optic nerve',false]] as const).map(([label,name,cut])=>{const part=parts.find(p=>p.name.toLowerCase()===name);return <button key={name} disabled={!part} aria-pressed={!!part&&settings.selected===part.id} onClick={()=>{if(part){setEyeStep(-1);update({selected:part.id,cut,solo:false,spread:0,drag:false});}}}>{label}</button>})}</div>{selected&&<div className="eye-current" aria-live="polite"><strong>{partName(selected)}</strong><p>{describe(selected,'eye')}</p><button aria-pressed={settings.solo} onClick={()=>update({solo:!settings.solo,cut:settings.solo&&/lens|retina/i.test(selected.name)})}>{settings.solo?'眼球全体に戻す':'この部位だけ大きく見る'}</button></div>}<small>瞳孔は虹彩の中央にある穴です。色と透明度は見分けるための表現です。</small><button aria-pressed={settings.cut} onClick={()=>update({cut:!settings.cut,solo:false})}>{settings.cut?'眼球を閉じる':'半分ひらいて内部を見る'}</button></section>}
   {kind==='heart'?<><label>心拍数：{settings.bpm}回／分<input type="range" min="40" max="140" step="1" value={settings.bpm} onChange={e=>update({bpm:+e.target.value})}/></label><label>心音の音量<input type="range" min="0" max="1" step=".05" value={settings.volume} onChange={e=>update({volume:+e.target.value})}/></label><button aria-pressed={settings.muted} onClick={()=>update({muted:!settings.muted})}>{settings.muted?'心音を入れる':'心音を消す'}</button><p>「ドッ」は心室が縮み始めるころ、「クン」はゆるみ始めるころ。弁が閉じる時の心音を合成音で表しています。</p>{audioError&&<p role="alert">{audioError}</p>}</>:<><button aria-pressed={settings.near} onClick={()=>update({near:!settings.near})}>{settings.near?'近くを見る：水晶体が厚い':'遠くを見る：水晶体が薄い'}</button><p>水晶体を選び、「選んだ部品だけ」で横から形を比べよう。</p></>}
   <details className="model-advanced"><summary>模型を分解して詳しく調べる</summary><div className="model-advanced-content">
   <div className="model-tool-row"><button aria-pressed={settings.drag} onClick={()=>update({drag:!settings.drag,cut:false,running:false})}>部品をつかむ</button></div>
   <label>模型を分解<input type="range" min="0" max="1" step=".01" value={settings.spread} onChange={e=>update({spread:+e.target.value,running:false,cut:false})}/></label>
   <label>部品を選ぶ<select aria-label="3D模型の部品" value={settings.selected} onChange={e=>update({selected:e.target.value})}><option value="">模型をタップして選べます</option>{parts.map(p=><option key={p.id} value={p.id}>{partName(p)}</option>)}</select></label>
   <button disabled={!selected} aria-pressed={settings.solo} onClick={()=>update({solo:!settings.solo,cut:kind==='heart'&&CHAMBERS.some(c=>c.id===settings.selected)?settings.cut:false})}>{settings.solo?'全部品を表示':'選んだ部品だけ'}</button></div></details>
   {kind==='heart'&&<p aria-live="polite"><strong>{selected?partName(selected):'触って確かめよう'}</strong><br/>{describe(selected,kind)}</p>}
   <button onClick={()=>{setEyeStep(-1);setSettings(s=>({...defaults,cut:kind==='heart',reset:s.reset+1}));}}>組み立て直して最初に戻す</button>
   <small>元の形状はBodyParts3Dの3Dデータです。心臓の壁の厚み・切り口・収縮・弁の開閉・拡大した赤血球と経路、水晶体の変形は学習用の表現です。目の切断面は埋めていません。</small></>}
  </aside></div>
 </section>;
}
