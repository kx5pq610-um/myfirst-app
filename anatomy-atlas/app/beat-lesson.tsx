import {Pause,Play,Repeat,RotateCcw,Volume2,VolumeX} from 'lucide-react';
import type {RefObject} from 'react';
import {lessonPhase} from './heart-cycle';
import './beat-lesson.css';

const steps=[
 {title:'心房が縮む',note:'上の2つの心房が一緒に縮み、下の心室へ血液を押し込みます。',phase:.12},
 {title:'心室が縮む',note:'下の2つの心室が一緒に縮みます。右心室から肺へ、左心室から全身へ血液を送ります。',phase:.38},
 {title:'心室がゆるむ',note:'心室がゆるみます。心房と心室の間の弁が開くと、また血液が流れ込みます。',phase:.85}
];
export const beatStep=(stage:number)=>stage===0?0:stage<=2?1:2;
export function BeatCaption({stage,finished}:{stage:number;finished:boolean}){
 const index=beatStep(stage);
 return <div className="beat-caption"><b>{finished?'1拍 おわり':(index+1)+' / 3'}</b>
  {finished?'もう一度、心房から見てみよう':steps[index].title}
  {!finished&&(stage===1||stage===3)&&<span>{index===1?'ドッ':'クン'}</span>}
 </div>;
}
type BeatProps={
 stage:number;finished:boolean;running:boolean;single:boolean;slow:boolean;muted:boolean;ready:boolean;bpm:number;
 slider:RefObject<HTMLInputElement|null>;diagram:RefObject<HTMLDivElement|null>;
 seek:(phase:number)=>void;play:(single:boolean)=>void;pause:()=>void;speed:(slow:boolean)=>void;sound:()=>void;rooms:()=>void;
};
export function BeatLesson({stage,finished,running,single,slow,muted,ready,bpm,slider,diagram,seek,play,pause,speed,sound,rooms}:BeatProps){
 const index=beatStep(stage);
 return <div className="beat-lesson">
  <div className="beat-controls">
   <button className="model-primary" disabled={!ready} onClick={()=>running?pause():play(false)}>{running?<><Pause/>一時停止</>:<><Repeat/>くり返し再生</>}</button>
   <button disabled={!ready} onClick={()=>play(true)}>{running&&single?<RotateCcw/>:<Play/>}1拍だけ見る</button>
  </div>
  <div className="beat-controls">
   <button aria-pressed={slow} onClick={()=>speed(true)}>ゆっくり</button>
   <button aria-pressed={!slow} onClick={()=>speed(false)}>{bpm}回／分</button>
   <button aria-pressed={!muted} onClick={sound}>{muted?<><VolumeX/>心音を入れる</>:<><Volume2/>心音を消す</>}</button>
  </div>
  <div className="beat-timeline">
   <label htmlFor="beat-time">{slow?'1拍 約6秒':'1拍 約'+(60/bpm).toFixed(2)+'秒'}　つまみを動かすと止まります</label>
   <input id="beat-time" ref={slider} type="range" min="0" max="1" step=".001" defaultValue="0" onInput={e=>seek(lessonPhase(+e.currentTarget.value))}/>
   <div>{steps.map((step,i)=><button key={i} aria-pressed={!finished&&index===i} onClick={()=>seek(step.phase)}><b>{i+1}</b>{step.title}</button>)}</div>
  </div>
  <div className="beat-compare" ref={diagram} data-stage={finished?2:index} data-eject={stage===2}>
   {['右','左'].map((side,i)=><div key={side} className={i?'oxygen-rich':'oxygen-poor'}>
    <div className="beat-atrium"><b>{side}心房</b></div>
    <span>{stage===0||stage===4?'↓':'─'}</span>
    <div className="beat-ventricle"><b>{side}心室</b></div>
    <strong>{i?'全身へ':'肺へ'}</strong>
   </div>)}
  </div>
  <p>{finished?'これで1拍です。下の心室がいちばん小さくなるのはどの場面かな？':steps[index].note}</p>
  <small>点線はゆるんだときの大きさです。青は酸素が少なく、赤は多い血液を示します。動きは観察用に強調し、弁が閉じるときの心音は合成音で表しています。</small>
  <button onClick={rooms}>4つの部屋を調べる・クイズへ</button>
 </div>;
}
