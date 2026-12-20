import {useEffect,useRef,useState} from 'react';
import {Pause,Play,RotateCcw,ChevronLeft,ChevronRight,Box,ZoomIn,ArrowLeft,X} from 'lucide-react';
import OrganModel from './organ-model';
import type {Atlas} from './anatomy';
import './circulation.css';

const stops=[
 {name:'右心房',reading:'うしんぼう',role:'全身から受け取る',note:'全身で酸素を渡した血液が、大静脈を通って戻ってきます。次は下の右心室へ進みます。',room:0},
 {name:'右心室',reading:'うしんしつ',role:'肺へ送り出す',note:'右心室が縮むと、血液は肺動脈を通って肺へ向かいます。肺で酸素を受け取る前なので、まだ青の道です。',room:1},
 {name:'肺',reading:'はい',role:'酸素を受け取る',note:'血液は肺で二酸化炭素を渡し、酸素を受け取ります。ここで青から赤の道に変わり、肺静脈を通って左心房に戻ります。',room:-1},
 {name:'左心房',reading:'さしんぼう',role:'肺から受け取る',note:'肺から戻った、酸素を多く含む血液を受け取ります。次は下の左心室へ進みます。',room:2},
 {name:'左心室',reading:'さしんしつ',role:'全身へ送り出す',note:'左心室が縮むと、血液は大動脈を通って全身へ向かいます。強く押し出せるように、壁の筋肉が厚くなっています。',room:3},
 {name:'全身',reading:'ぜんしん',role:'細胞に酸素を渡す',note:'血液は全身の細胞に酸素を渡し、二酸化炭素を受け取ります。赤から青の道に変わり、大静脈を通って右心房へ戻ります。',room:-1}
];
const blue='#186799',red='#be394a';
const ink=(i:number)=>i<2||i===5?blue:red;
// Each leg begins at the edge of the active organ and ends at the next one.
const legs=[
 'M249 241V302',
 'M216 324H160Q124 324 124 288V105Q124 65 164 65H239',
 'M421 65H496Q536 65 536 105V177Q536 216 497 216H468',
 'M411 241V302',
 'M444 324H560Q612 324 612 378V456Q612 502 566 502H420',
 'M240 502H94Q48 502 48 456V262Q48 216 94 216H192'
];
function Lungs(){
 return <g strokeLinecap="round" strokeLinejoin="round">
  <path fill="#efafa3" stroke="#c7736c" strokeWidth="2" d="M-10-36C-22-52-50-29-59-7Q-77 46-55 40L-21 29Q-5 27-6 4Z M10-36C22-52 50-29 59-7Q77 46 55 40L33 33Q28 15 10 12Q4-3 10-36"/>
  <path d="M0-50V-16L-28 6 M0-16L28 6" fill="none" stroke="#f8f5e8" strokeWidth="9"/>
  <path d="M-28 6L-37 24M-28 6L-47 5M-23 2L-30-13 M28 6L37 24M28 6L47 5M23 2L30-13" fill="none" stroke="#fff3dd" strokeWidth="4"/>
 </g>;
}
function Chest({large=false}:{large?:boolean}){
 return <svg viewBox="0 0 240 208" role="img" aria-label="正面から見た胸。左右の肺の間に心臓があり、先端は本人の左側を向く。">
  <path d="M94 4Q96 30 86 32L38 47Q16 51 12 82L3 184L38 187L45 129L52 201H188L195 129L202 187L237 184L228 82Q224 51 202 47L154 32Q144 30 146 4" fill="#dce8e7" stroke="#99b5b5" strokeWidth="2"/>
  <path d="M43 61Q76 52 114 64M197 61Q164 52 126 64M120 37V188" stroke="#95aeaf" strokeDasharray="5 4" fill="none" strokeWidth="2"/>
  <g transform="translate(120,112) scale(1,1.18)"><Lungs/></g>
  <path d="M123 111Q118 84 135 88Q147 90 142 108" stroke="#af3740" strokeWidth="9" fill="none"/>
  <path d="M114 92V117L141 99" stroke="#3c7ca4" strokeWidth="8" fill="none"/>
  <path fill="#c63142" stroke="white" strokeWidth="2.5" d="M106 109C88 130 126 150 153 155C163 132 151 106 137 104Q124 103 117 115Q117 104 106 109Z"/>
  <path d="M117 114Q137 116 144 145M131 121L129 135" stroke="#f4a892" strokeWidth="2.4" fill="none"/>
  {[0,1,2,3,4].map(i=><path key={i} d={`M49 ${86+i*16}Q68 ${69+i*16} 113 ${83+i*16} M191 ${86+i*16}Q172 ${69+i*16} 127 ${83+i*16}`} stroke="white" opacity=".34" strokeWidth="4" fill="none"/>)}
  <g fontSize="20" fontWeight="bold" fill="#204854" textAnchor="middle"><text x="43" y="28">右</text><text x="197" y="28">左</text></g>
  {large&&<g fontSize="10" textAnchor="middle" fontWeight="700">
   <text x="77" y="135" fill="#642d29">肺</text>
   <text x="169" y="134" fill="#642d29">肺</text>
   <path d="M135 138L138 167H156" stroke="#902935" fill="none" strokeWidth="1.3"/>
   <circle cx="135" cy="138" r="2" fill="white"/>
   <text x="169" y="171" fill="#902935">心臓</text>
  </g>}
 </svg>;
}
function Body(){
 return <g>
  <circle cy="-34" r="12" fill="#557a81"/>
  <path d="M-9-19Q-20-19-24-7L-31 12Q-31 18-24 16L-14-6L-13 11L-16 39Q-13 46-6 42L0 12L6 42Q13 46 16 39L13 11L14-6L24 16Q31 18 31 12L24-7Q20-19 9-19Z" fill="#557a81"/>
  <path d="M3-11L7 4L11 30M6-3L17-7" stroke="#ff9d90" strokeWidth="4" fill="none"/>
  <path d="M-3-11L-7 4L-11 30M-6-3L-17-7" stroke="#89dafa" strokeWidth="4" fill="none"/>
 </g>;
}

function Circuit({index,select,progress,playing,restart}:{restart:number;playing:boolean;index:number;select:(i:number)=>void;progress:React.RefObject<number>}){
 const paths=useRef<(SVGPathElement|null)[]>([]);
 const marker=useRef<SVGGElement>(null);
 useEffect(()=>{
  const path=paths.current[index];if(!path)return;
  const length=path.getTotalLength();let raf=0,previous=-1;
  function move(){
   if(previous!==progress.current){
    previous=progress.current;
    const p=path!.getPointAtLength(length*Math.max(0,(previous-.37)/.63));
    marker.current?.setAttribute('transform',`translate(${p.x} ${p.y})`);
    marker.current?.setAttribute('visibility',previous>.37?'visible':'hidden');
   }
   if(playing)raf=requestAnimationFrame(move);
  }
  move();return()=>cancelAnimationFrame(raf);
 },[index,progress,playing,restart]);
 function target(i:number){
  return {role:'button',tabIndex:0,'aria-label':stops[i].name,'aria-pressed':i===index,onClick:()=>select(i),
   onKeyDown:(e:React.KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i);}}};
 }
 return <svg className="circuit-art" viewBox="0 0 660 565" role="group" aria-label="血液の一周。番号の順に押すと説明が出ます">
  <defs>
   <linearGradient id="oxygen-change"><stop stopColor={blue}/><stop offset="1" stopColor={red}/></linearGradient>
  </defs>
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
   {[1,2,4,5].map(i=><g key={i}>
    <path d={legs[i]} stroke="#f5faf9" strokeWidth="32"/>
    <path d={legs[i]} stroke={ink(i)} strokeWidth="19"/>
    <path d={legs[i]} stroke="white" strokeOpacity=".18" strokeWidth="7"/>
    {i===index&&<path d={legs[i]} stroke="#ffe18b" strokeWidth="5" strokeDasharray="6 10"/>}
   </g>)}
  </g>
  <g textAnchor="middle" fontWeight="700" fontSize="19">
   <text x="124" y="33" fill={blue}>肺動脈</text><text x="536" y="33" fill={red}>肺静脈</text>
   <text x="48" y="548" fill={blue}>大静脈</text><text x="612" y="548" fill={red}>大動脈</text>
   <text x="250" y="153" fill={blue}>体の右</text><text x="410" y="153" fill={red}>体の左</text>
  </g>
  <path d="M330 184C265 139 177 160 170 238C151 359 249 404 347 438C446 395 515 321 489 226C475 164 397 144 330 184Z" fill="#edb7a3" stroke="#c98170" strokeWidth="3"/>

  <path d="M171 216H206M176 324H220" strokeWidth="19" stroke={blue}/>
  <path d="M439 324H488M457 216H489" strokeWidth="19" stroke={red}/>
  {legs.map((d,i)=><g key={i} fill="none" strokeLinecap="round">
   <path ref={el=>{paths.current[i]=el;}} d={d} stroke={ink(i)} strokeWidth={i===0||i===3?23:0}/>
   {i===index&&(i===0||i===3)&&<path d={d} stroke="#ffe18b" strokeWidth="5" strokeDasharray="6 10"/>}
  </g>)}
  {[[162,324,180],[517,324,0],[249,276,90],[124,145,-90],[536,145,90],[411,276,90],[612,418,90],[48,392,-90],[192,65,0],[470,65,0],[501,502,180],[159,502,180],[157,216,0],[497,216,180]].map(([x,y,r],i)=>
   <path key={i} d="M-9-6L0 0L-9 6" transform={`translate(${x},${y}) rotate(${r})`} stroke="white" strokeWidth="4.5" strokeLinecap="round" fill="none"/>)}
  {[
   'M195 249Q172 175 247 175Q317 171 319 208V248Z',
   'M191 293H319V404Q207 366 191 293Z',
   '',
   'M341 248V207Q346 171 407 175Q481 174 466 249Z',
   'M341 293H466Q452 365 342 405Z'
  ].map((d,i)=>{
   if(!d)return null;
   const x=i===1?274:i===4?386:i===0?253:405,y=i===0||i===3?214:319;
   return <g key={i} {...target(i)}>
    <path className="target-edge" d={d} fill={ink(i)}/>
    <text x={x} y={y-5} fontSize="16" fontWeight="500" fill="white" textAnchor="middle">{stops[i].reading}</text>
    <text x={x} y={y+21} fontSize="25" fontWeight="700" fill="white" textAnchor="middle">{stops[i].name}</text>
   </g>;
  })}
  {[2,5].map(i=>{
   const y=i===2?65:502;
   return <g key={i} {...target(i)} transform={`translate(330 ${y})`}>
    <rect className="target-edge" x="-98" y="-51" width="196" height="102" rx="33" fill="#fff" stroke="url(#oxygen-change)" strokeWidth="4"/>
    <g transform={i===2?'translate(-35 3) scale(.73)':'translate(-43 0) scale(.88)'}>{i===2?<Lungs/>:<Body/>}</g>
    <text x="42" y="10" textAnchor="middle" fontWeight="700" fontSize="28" fill="#203c46">{stops[i].name}</text>
   </g>;
  })}
  {[[194,181],[183,290],[240,32],[466,181],[477,290],[240,471]].map(([x,y],i)=>
   <g key={i} style={{cursor:'pointer'}} onClick={()=>select(i)} transform={`translate(${x},${y})`}>
    <circle r="18" fill={index===i?'#ffda70':'white'} stroke={index===i?'#875400':'#31505a'} strokeWidth="2"/>
    <text y="7" fontSize="21" fontWeight="bold" textAnchor="middle" fill="#233f48">{i+1}</text>
   </g>)}
  <g ref={marker} visibility="hidden" pointerEvents="none"><circle r="15" fill="#ffce4b" stroke="#573700" strokeWidth="3"/><circle r="6" fill="white"/></g>
 </svg>;
}

export default function Circulation({atlas,onClose}:{atlas:Atlas;onClose:()=>void}){
 const [index,setIndex]=useState(0),[playing,play]=useState(false),[location,showLocation]=useState(false);
 const [detail,setDetail]=useState<false|'rooms'|'beat'>(()=>new URLSearchParams(window.location.search).get('view')==='beat'?'beat':false),[complete,finish]=useState(false);
 const [restart,setRestart]=useState(0);
 const progress=useRef(0),remaining=useRef(6);
 const stop=stops[index];
 function pick(i:number){
  play(false);finish(false);showLocation(false);setRestart(n=>n+1);progress.current=0;remaining.current=6;setIndex((i+6)%6);
 }
 useEffect(()=>{
  if(detail)return;
  function key(e:KeyboardEvent){
   if(e.key==='Escape'){if(location)showLocation(false);else onClose();}
   if(!location&&e.key==='ArrowRight')pick(index+1);
   if(!location&&e.key==='ArrowLeft')pick(index-1);
  }
  window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[onClose,index,location,detail]);
 useEffect(()=>{
  if(!playing)return;
  let last=performance.now(),raf=0;
  function tick(now:number){
   progress.current+=Math.min(100,now-last)/4200;last=now;
   if(progress.current>=1){
    progress.current=0;setIndex(i=>(i+1)%6);
    if(--remaining.current===0){play(false);finish(true);remaining.current=6;return;}
   }
   raf=requestAnimationFrame(tick);
  }
  raf=requestAnimationFrame(tick);return()=>cancelAnimationFrame(raf);
 },[playing]);
 if(detail)return <OrganModel kind="heart" atlas={atlas} middleHeart beatIntro={detail==='beat'} initialRoom={detail==='rooms'?stop.room:-1} onClose={onClose} onCircuit={()=>setDetail(false)}/>;
 return <section className="circulation" role="dialog" aria-modal="true" aria-label="心臓と血液の流れ">
  <header>
   <h2>心臓と血液の流れ</h2>
   <button className="beat-open" onClick={()=>{play(false);setDetail('beat');}}><Box/>拍動を3Dで見る</button>
   <button onClick={()=>{play(false);setDetail('rooms');}}>4つの部屋・クイズ</button>
   <button onClick={onClose} aria-label="閉じる"><X/></button>
  </header>
  <div className="circulation-layout">
   <div className="circuit-stage">
    {location?<div className="chest-view"><Chest large/><button onClick={()=>showLocation(false)}><ArrowLeft/>血液の流れに戻る</button></div>:
    <Circuit restart={restart} playing={playing} index={index} progress={progress} select={pick}/>}
    {location?<p>心臓の先は、本人の左下を向いています。</p>:<div className="flow-key"><b>青　酸素が少ない</b><b>赤　酸素が多い</b><span>実際の血液はどちらも赤色です。</span></div>}
   </div>
   <aside>
    <button className="locate" aria-pressed={location} onClick={()=>{play(false);showLocation(!location);}}>
     <Chest/>
     <span><strong>心臓はどこ？</strong>左右の肺の間、胸の中央から少し左にあります。正面から見ると、本人の左は画面の右です。<small>{location?<ArrowLeft/>:<ZoomIn/>}{location?'流れに戻る':'位置を大きく見る'}</small></span>
    </button>
    <div className="trip">
     <div className="trip-title"><h3>血液の一周</h3><button onClick={()=>pick(0)}><RotateCcw/>最初に戻す</button></div>
     <div className="trip-steps">{stops.map((s,i)=><button key={s.name} aria-pressed={!location&&index===i} onClick={()=>pick(i)}><span>{i+1}</span>{s.name}</button>)}</div>
     <div className="trip-note" aria-live="polite">
      <strong>{complete?'一周して、'+stop.name+'に戻りました':stop.name+' · '+stop.role}</strong>
      <p>{stop.note}</p>
     </div>
     <div className="trip-controls">
      <button onClick={()=>pick(index-1)}><ChevronLeft/>前へ</button>
      <button className="trip-play" onClick={()=>{finish(false);showLocation(false);play(!playing);}}>{playing?<><Pause/>一時停止</>:<><Play/>{progress.current>0?'続きから':'一周を見る'}</>}</button>
      <button onClick={()=>pick(index+1)}>次へ<ChevronRight/></button>
     </div>
    </div>
    <div className="trip-summary">
     <p><b>肺循環</b>右心室 → 肺 → 左心房</p>
     <p><b>体循環</b>左心室 → 全身 → 右心房</p>
     <small>血管の位置は模式的に示しています。左右の心室は一緒に縮みます。</small>
    </div>
   </aside>
  </div>
 </section>;
}
