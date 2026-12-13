import {CHAMBERS} from './heart-flow';
import './middle-heart.css';

// The order follows one portion of blood. The two pumps work simultaneously.
const route = [
 {room:0, title:'全身 → 大静脈 → 右心房', note:'全身で酸素を渡した血液を受け取ります。次は、弁を通って右心室に入ります。'},
 {room:1, title:'右心房 → 右心室 → 肺動脈', note:'右心室が縮むと、酸素の少ない血液が肺へ。弁が閉じて、右心房への逆流を防ぎます。'},
 {room:-1, title:'肺で酸素を受け取る', note:'肺で血液は二酸化炭素を渡し、酸素を受け取ります。肺静脈を通って左心房へ戻ります。'},
 {room:2, title:'肺 → 肺静脈 → 左心房', note:'酸素の多い血液が左心房に戻り、左心室へ流れます。左心房は心臓の後ろ側にあります。'},
 {room:3, title:'左心房 → 左心室 → 大動脈', note:'左心室が縮むと、血液は全身へ。強く押し出すため、右心室より筋肉の壁が厚くなっています。'},
 {room:-1, title:'全身に酸素を渡す', note:'血液は全身の細胞に酸素を渡し、大静脈を通って右心房に戻ります。これで一周です。'},
];
const questions = [
 {ask:'肺へ血液を送り出す部屋は？', room:1, hint:'送り出すのは心室。肺で酸素を受け取る前の血液です。'},
 {ask:'肺から血液を受け取る部屋は？', room:2, hint:'受け取るのは心房。肺で酸素を受け取った後の血液です。'},
 {ask:'全身へ血液を送り出す部屋は？', room:3, hint:'全身に送るには強い力が必要です。壁の厚い心室を探そう。'},
 {ask:'全身から血液が戻る部屋は？', room:0, hint:'大静脈から、酸素が少なくなった血液を受け取る心房です。'},
];
const roles=['全身から受け取る','肺へ送り出す','肺から受け取る','全身へ送り出す'];
const readings=['うしんぼう','うしんしつ','さしんぼう','さしんしつ'];
export const heartIntro={mode:'rooms' as 'rooms'|'route'|'check',step:0,answer:-1};
export type Guide=typeof heartIntro;
export function heartChoice(guide:Guide,room:number):Guide{
 if(guide.mode==='check')return {...guide,answer:room};
 return {...guide,answer:room,step:route.findIndex(r=>r.room===room)};
}
export function guideSelection(guide:Guide){
 const room=guide.mode==='route'?route[guide.step].room:guide.answer;
 return CHAMBERS[room]?.id??'';
}

export default function MiddleHeart({guide,change,playing}:{guide:Guide;change:(g:Guide)=>void;playing:boolean}){
 const {mode,step,answer}=guide;
 const check=mode==='check',travel=mode==='route';
 const current=route[step], quiz=questions[step], active=travel?current.room:answer;
 const correct=check&&answer===quiz.room;
 const last=step===(check?questions:route).length-1;
 return <section className="middle-heart" aria-label="心臓の学習">
  <nav aria-label="学習の順番">{(['rooms','route','check'] as const).map((m,i)=>
   <button key={m} aria-pressed={mode===m} onClick={()=>change({...heartIntro,mode:m})}>{['① 4つの部屋','② 血液の旅','③ クイズ'][i]}</button>)}</nav>
  {check?<h3>第{step+1}問　{quiz.ask}</h3>:travel?<h3>血液の一部を追ってみよう　{step+1} / 6</h3>:<h3>心房は受け取る。心室は送り出す。</h3>}
  <div className="pump-map" aria-label="正面から見た模式図">
   {[0,2].map((i,side)=><div key={i} className={side?'oxygen-rich':'oxygen-poor'}>
    <b>体の{side?'左':'右'}側</b>
    {[i,i+1].map(j=><button key={j} aria-pressed={active===j} onClick={()=>change(heartChoice(guide,j))}>
     <span>{readings[j]}</span><strong>{CHAMBERS[j].name}</strong>
     {!check&&<span>{roles[j]}</span>}
    </button>)}
    {travel&&<div className="destination" data-current={step===(side?5:2)}>↓ {side?'全身':'肺'}</div>}
   </div>)}
  </div>
  <div className="heart-instruction" aria-live="polite">
   {check?<>{answer<0?<p>図か模型で、答えの部屋を押そう。</p>:correct?<><strong>正解！ {CHAMBERS[answer].name}</strong><p>{route.find(r=>r.room===answer)?.note}</p></>:<><strong>もう一度考えよう</strong><p>{quiz.hint}</p></>}</>
   :travel?<><strong>{current.title}</strong><p>{current.note}</p></>
   :playing?<><strong>左右の心室は一緒に縮む</strong><p>右心室から肺へ、左心室から全身へ、同時に血液を送り出します。</p></>
   :active>=0?<><strong>{current.title}</strong><p>{current.note}</p></>
   :<><strong>まず「右心房」を押そう</strong><p>向かい合った人の右手は、自分から見て左。正面から見る心臓も同じです。</p></>}
  </div>
  <div className="lesson-move">
   {travel&&<button onClick={()=>change({...guide,step:step-1})} disabled={!step}>前へ</button>}
   {check?<button className="model-primary" disabled={!correct} onClick={()=>change(last?heartIntro:{...guide,step:step+1,answer:-1})}>{last?'4問クリア！ 最初に戻る':'次の問題へ'}</button>
    :travel?<button className="model-primary" onClick={()=>change({...heartIntro,mode:last?'check':'route',step:last?0:step+1})}>{last?'クイズに挑戦':'次へ →'}</button>
    :<>{active>=0&&<button onClick={()=>change(heartIntro)}>全体に戻す</button>}<button className="model-primary" onClick={()=>change({...heartIntro,mode:'route'})}>血液を一周たどる →</button></>}
  </div>
  {travel&&<div className="loops">
   <p><b>肺循環</b>　右心室 → 肺 → 左心房</p>
   <p><b>体循環</b>　左心室 → 全身 → 右心房</p>
  </div>}
 </section>;
}
