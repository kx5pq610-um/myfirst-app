import {useEffect,useRef,useState} from 'react';
import type {Atlas} from './anatomy';
import {senses,type Sense} from './sense-data';
import {senseScene,type Sight} from './sense-scene';
import './sense-model.css';

function PathDiagram({kind,selected,select,running,quiz}:{quiz:boolean;kind:Sense;selected:number;select:(i:number)=>void;running:boolean}){
 const lesson=senses[kind];
 return <div className={'path-diagram'+(running?' tracing':'')}>
  <strong>{lesson.stimulus}{kind==='ear'?'の振動':kind==='nose'?'の物質':''}</strong>
  {lesson.labels.map((label,i)=><div key={label.name}>
   <span className={i===lesson.labels.length-1?'signal-arrow':''}>↓ {i===lesson.labels.length-1?'神経の信号':''}</span>
   <button aria-pressed={selected===i} onClick={()=>select(i)} style={{animationDelay:(i===lesson.labels.length-1?3.8:i/(lesson.labels.length-2)*2.8)+'s'}}><b>{label.name}</b>{!quiz&&<span>{label.job}</span>}</button>
  </div>)}
  <span className="signal-arrow">↓</span><strong>脳で{kind==='eye'?'見る':kind==='ear'?'聞く':'においを感じる'}</strong>
 </div>;
}

type Mode='parts'|'path'|'quiz';
export default function SenseModel({kind,atlas,onClose,onDetail}:{kind:Sense;atlas:Atlas;onClose:()=>void;onDetail:()=>void}){
 const lesson=senses[kind],last=lesson.labels.length-1;
 const [mode,setMode]=useState<Mode>('parts'),[selected,choose]=useState(-1),[question,setQuestion]=useState(0);
 const [diagram,setDiagram]=useState(false),[names,setNames]=useState(true),[solo,setSolo]=useState(false),[changed,setChanged]=useState(false);
 const [running,setRunning]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(false),[reset,setReset]=useState(0);
 const host=useRef<HTMLDivElement>(null),scene=useRef<ReturnType<typeof senseScene>|null>(null);
 const item=lesson.labels[selected],quiz=mode==='quiz',path=mode==='path';
 const [ask,correct,hint]=lesson.quiz[question];
 function pick(i:number){setRunning(false);choose(i);setSolo(false);}
 function switchMode(m:Mode){setMode(m);pick(m==='path'?0:-1);setQuestion(0);}
 const state=useRef<Sight>(null!),pickRef=useRef(pick);
 pickRef.current=pick;
 state.current={selected,solo,changed,visible:!diagram,running,reset};
 useEffect(()=>{
  const fail=()=>{setError(true);setDiagram(true);};
  try{scene.current=senseScene(host.current!,kind,atlas,()=>state.current,i=>pickRef.current(i),()=>setReady(true),fail);}
  catch{fail();}
  return ()=>scene.current?.dispose();
 },[kind,atlas]);
 useEffect(()=>{scene.current?.request();});
 useEffect(()=>{
  const close=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};
  window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);
 },[onClose]);
 function preview(){
  setRunning(!running);choose(-1);setSolo(false);
 }
 const help=kind==='eye'?(changed?'近くを見るときは水晶体が厚くなります。':'遠くを見るときは水晶体が薄くなります。'):kind==='ear'?changed?'大きな音では、鼓膜の振れ幅が大きくなります。音は鳴りません。':'小さな音では、鼓膜の振れ幅も小さくなります。音は鳴りません。':'緑は嗅細胞が集まる場所、黄色は神経と脳の一部です。';
 const showPins=names&&!solo&&!diagram&&ready;
 return <section className="model-workbench beginner sense" role="dialog" aria-modal="true" aria-label={lesson.name+'の3D模型'}>
  <header><div><span>中学校理科　刺激と反応　／　{kind==='ear'?'OpenEar':'BodyParts3D'}</span><h2>{lesson.name}のつくりと{lesson.stimulus}の伝わり方</h2></div><button onClick={onClose}>閉じる ×</button></header>
  <div className="model-workspace">
   <div className="model-stage">
    <div className="sense-view">
     <button aria-pressed={!diagram} disabled={error} onClick={()=>setDiagram(false)}>3D模型</button>
     <button aria-pressed={diagram} onClick={()=>{setDiagram(true);setSolo(false);}}>かんたん図</button>
     {!diagram&&<button onClick={()=>{setReset(n=>n+1);setSolo(false);}}>向きを戻す</button>}
     {!diagram&&!solo&&<button onClick={()=>setNames(!names)}>{names?'名前を隠す':'名前を表示'}</button>}
    </div>
    <div className="sense-space" hidden={diagram}>
     <div ref={host} className="model-canvas"/>
     {!ready&&<p className="model-status" role="status">模型を準備しています…</p>}
     <div className="sense-overlay" hidden={!showPins}>
      <svg className="sense-lines" aria-hidden="true">{lesson.labels.map(l=><line key={l.name}/>)}</svg>
      {lesson.labels.map((l,i)=><button className="sense-pin" key={l.name} tabIndex={-1} aria-hidden="true" aria-pressed={selected===i} onClick={()=>pick(i)}/>)}
      {lesson.labels.map((l,i)=><button key={l.name} className={'sense-label '+l.side} style={{top:l.height+'%'}} aria-pressed={selected===i} onClick={()=>pick(i)}>{l.name}</button>)}
     </div>
    </div>
    {diagram&&<PathDiagram kind={kind} selected={selected} select={pick} running={running} quiz={quiz}/>}
    {error&&<p role="alert">3Dを読み込めないため、図で学習できます。</p>}
    {!diagram&&<div className="sense-legend">{solo?item?.name+'だけを表示中':running?<><b>水色　{kind==='eye'?'光':kind==='ear'?'振動':'においの物質'}</b><b>黄　神経の信号</b></>:kind==='nose'?'鼻を内側から見た断面。粘膜・嗅細胞・神経は模式表現です。':'ドラッグで回転　／　ピンチ・ホイールで拡大'}</div>}
    <div className="sense-view">
     {!quiz&&<button className="model-primary" disabled={!diagram&&!ready} onClick={preview}>{running?'動きを止める':'▶ '+lesson.stimulus+'をたどる'}</button>}
     {!diagram&&!quiz&&kind!=='nose'&&<button aria-pressed={changed} onClick={()=>{setChanged(!changed);if(kind==='eye'){setRunning(false);choose(2);}else if(!running)preview();}}>{kind==='eye'?(changed?'遠くを見る':'近くを見る'):(changed?'小さい音にする':'大きい音にする')}</button>}
     {!diagram&&item&&!quiz&&<button aria-pressed={solo} onClick={()=>setSolo(!solo)}>{solo?'拡大をやめる':'ここだけ拡大'}</button>}
    </div>
   </div>
   <aside className="model-tools">
    <section className="middle-heart sense-lesson">
     <nav aria-label="学習の順番">{(['parts','path','quiz'] as const).map((m,i)=><button key={m} aria-pressed={mode===m} onClick={()=>switchMode(m)}>{['① つくり','② 道すじ','③ クイズ'][i]}</button>)}</nav>
     <h3>{quiz?'第'+(question+1)+'問　'+ask:path?'刺激から脳まで　'+(selected<0?'全体':(selected+1)+' / '+(last+1)):lesson.question}</h3>
     <div className="sense-picks">
      {lesson.labels.map((l,i)=><button key={l.name} aria-pressed={selected===i} onClick={()=>pick(i)}>
       <span>{l.reading}</span><strong>{l.name}</strong>{!quiz&&<span>{l.job}</span>}
      </button>)}
     </div>
     <div className="heart-instruction" aria-live="polite">
      {quiz&&selected!==correct?<><strong>{item?'もう一度考えよう':'部位を押して答えよう'}</strong><p>{item?hint:'模型や図の中からも選べます。'}</p></>
      :item?<><strong>{quiz?'正解！ ':''}{item.name}</strong><p>{item.detail}{selected===last&&lesson.result}</p></>
      :<><strong>{running?'刺激が信号に変わるところを探そう':'まず「'+lesson.labels[0].name+'」を押そう'}</strong><p>{lesson.takeaway}</p></>}
     </div>
     <div className="lesson-move">
      {quiz?<button className="model-primary" disabled={selected!==correct} onClick={()=>{if(question===lesson.quiz.length-1)switchMode('parts');else{setQuestion(question+1);pick(-1);}}}>{question===lesson.quiz.length-1?'最初に戻る':'次の問題へ'}</button>
       :path?<><button disabled={selected<1} onClick={()=>pick(selected-1)}>前へ</button><button className="model-primary" onClick={()=>selected===last?switchMode('quiz'):pick(selected+1)}>{selected===last?'クイズに挑戦':'次へ →'}</button></>
       :<>{item&&<button onClick={()=>pick(-1)}>選択を解除</button>}<button className="model-primary" onClick={()=>switchMode('path')}>脳まで順に見る →</button></>}
     </div>
    </section>
    {!quiz&&!diagram&&<p>{help}</p>}
    {kind!=='nose'&&<button onClick={onDetail}>{kind==='eye'?'目を分解して詳しく見る':'耳の奥や半規管も見る'}</button>}
    <details><summary>模型の見方と出典</summary>
     <p>{kind==='ear'?'OpenEar（ZETA標本）の形状をCogni Anatomyが加工。振動は拡大した模式表現で、音は鳴りません。':kind==='nose'?'BodyParts3Dの右側の鼻の骨・軟骨を使用。鼻の中央の壁を外し、粘膜、嗅細胞の位置、神経と嗅球を模式的に補っています。':'BodyParts3Dの右目の断面です。水晶体の厚みの変化を強調し、視神経は一部を表示しています。'}</p>
     <p>色や動き、道すじは学習用です。脳全体は表示していません。</p>
     <a href={lesson.source} target="_blank" rel="noreferrer">米国NIHの解説</a> · <a href={kind==='ear'?'https://doi.org/10.1038/sdata.2018.297':'https://lifesciencedb.jp/bp3d/'} target="_blank" rel="noreferrer">形状の出典</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
    </details>
   </aside>
  </div>
 </section>;
}
