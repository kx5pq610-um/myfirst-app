import {flushSync} from 'react-dom';
import {registerAtlasTools} from './agent-tools';
import {useEffect,useMemo,useReducer,useRef,useState} from 'react';
import {Activity,ArrowUpRight,BookOpen,ChevronRight,Focus,Info,Layers3,RotateCcw,Search,X,Undo2,MousePointer2,EyeOff,ScanLine,ZoomIn,ZoomOut,Redo2,Bookmark,Settings2,ListChecks,Network} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Switch} from '@/components/ui/switch';
import {Sheet,SheetContent,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {Combobox,ComboboxInput,ComboboxContent,ComboboxList,ComboboxItem,ComboboxEmpty} from '@/components/ui/combobox';
import AnatomyScene from './scene';
import {inspectOrgan,selectOrganPart,returnToOrgan} from './organ-inspection';
import {learningSelections,learningSystem,toggleGroup} from './learning-selection';
import {sceneHistory,hideParts,fadeSelected,partVisibility,fadeSurroundings,nearbyParts,REGIONS} from './atlas-controls';
import {DEFAULT_VISIBLE,LEARNING_LAYERS,LEARNING_VISIBLE_SYSTEMS,ORGAN_VISIBLE_SYSTEMS,SYSTEMS,EXPLANATIONS,explanation,localizeAnatomyName,anatomyNameHint,type Atlas,type Concept,type SceneState,type View} from './anatomy';
import LearningPanel,{type Lesson,type LessonId} from './learning';
import {SCHOOL_TOPICS,observationIds,type Observation} from './school-curriculum';
import OrganModel from './organ-model';
import Circulation from './circulation';
import EarModel from './ear-model';
import SenseModel from './sense-model';
import type {Sense} from './sense-data';
import AtlasWorkspace from './atlas-workspace';
import type {SavedView} from './saved-views';
import type {CameraPose} from './anatomy';
const initial:SceneState={explode:0,visible:DEFAULT_VISIBLE,selected:[],isolate:false,view:'three-quarter',rotate:false,reset:0,focus:0,hidden:[],faded:[],revealed:[],region:'all',labels:true,quality:'light',mode:'select'};
export default function Home(){
 const [schoolGuide,setSchoolGuide]=useState<{title:string;hint:string}|null>(null);
 const [moreActions,setMoreActions]=useState(false);
 const [explanationOpen,setExplanationOpen]=useState(true);
 const [direct]=useState<Sense|'heart'|null>(()=>{
  const id=new URLSearchParams(window.location.search).get('lesson');
  return id==='heart'||id==='eye'||id==='ear'||id==='nose'?id:null;
 });
 const [deferBody,setDeferBody]=useState(!!direct);
 const [middle,setMiddle]=useState(true),[advanced,setAdvanced]=useState(false);
 const [organModel,setOrganModel]=useState<'heart'|Sense|null>(direct);
 useEffect(()=>{if(!organModel)setDeferBody(false);},[organModel]);
 const detailTitle=useRef<HTMLHeadingElement>(null),cameraPose=useRef<CameraPose|undefined>(undefined),modelOrigin=useRef<'lesson'|'selection'>('lesson');
 const cameraSequence=useRef(0);
 const [history,dispatch]=useReducer(sceneHistory,{current:initial,past:[]});
 const state=history.current;
 useEffect(()=>{if(state.isolate||state.inspection||(state.focus??0)>0)setExplanationOpen(false);},[state.isolate,state.inspection?.name,state.focus]);
 const setState=(update:SceneState|((state:SceneState)=>SceneState))=>dispatch({type:'change',update});
 const [atlas,setAtlas]=useState<Atlas|null>(null),[progress,setProgress]=useState(0),[error,setError]=useState(''),[panel,setPanel]=useState<'layers'|'search'|'views'|'tools'|null>(null),[details,setDetails]=useState(false),[about,setAbout]=useState(false),[lessonOpen,setLessonOpen]=useState(false),[lessonId,setLessonId]=useState<LessonId>(direct??'heart'),[query,setQuery]=useState('');
 useEffect(()=>{const abort=new AbortController();setProgress(0);setError('');setAtlas(null);setDetails(false);setState({...initial,visible:DEFAULT_VISIBLE});const atlasUrl=new URL('models/atlas-light.json',document.baseURI);fetch(atlasUrl,{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error('人体データを読み込めませんでした。');return r.json();}).then(data=>setAtlas(data as Atlas)).catch(e=>{if(e.name!=='AbortError')setError(e.message);});return()=>abort.abort();},[]);

 const parts=useMemo(()=>new Map(atlas?.parts.map(p=>[p.id,p])),[atlas]);
 const organSelections=useMemo(()=>atlas?learningSelections(atlas):new Map<string,Concept>(),[atlas]);
 const fineSelection=state.selectionLevel==='part';
 const selectedGroups=useMemo(()=>[...new Map(state.selected.map(id=>{const p=parts.get(id);const group=fineSelection&&p?{id:p.id,name:p.name,elements:[p.id]}:organSelections.get(id);return [group?.id,group] as const;})).values()].filter((c):c is Concept=>!!c),[state.selected,fineSelection,parts,organSelections]);
 const counts=useMemo(()=>Object.fromEntries(LEARNING_LAYERS.map(layer=>[layer.id,atlas?.parts.filter(p=>layer.systems.includes(p.system)).length??0])),[atlas]);
 const activeLayers=LEARNING_LAYERS.filter(layer=>counts[layer.id]>0);
 const selectedParts=state.selected.map(id=>parts.get(id)).filter(p=>!!p),selected=selectedParts[0],selectedSystem=selected?learningSystem(state.selectionName,selected.system):undefined,system=SYSTEMS.find(s=>s.id===selectedSystem);
 const selectedHeart=state.mode!=='multi'&&/^heart$/i.test(state.inspection?.name??state.selectionName??(selected?organSelections.get(selected.id)?.name:'')??'');
 const name=(state.inspection?.name??state.selectionName??(selected?organSelections.get(selected.id)?.name:'')??'').toLowerCase();
 const selectedSense=state.mode==='multi'?null:/^(left|right) eye$/.test(name)?'eye':name==='external ear'?'ear':name==='nose'?'nose':null;
 const chosen=selected?{id:selected.conceptId,name:state.selectionName??selected.name,elements:state.selected}:null;
 const selectedTitle=state.selectionName?localizeAnatomyName(state.selectionName):state.selected.length>1?`${selectedGroups.length}つの${fineSelection?'部位':'器官・構造'}を選択`:chosen?localizeAnatomyName(chosen.name):'';
 const visibleCount=atlas?.parts.filter(p=>partVisibility(p,state)).length??0;
 const selectionFaded=state.selected.length>0&&state.selected.every(id=>state.faded?.includes(id));
 const undo=()=>{const previous=history.past.at(-1);dispatch({type:'undo'});setDetails(!!previous?.selected.length);setPanel(null);};
 const redo=()=>{const next=history.future?.[0];dispatch({type:'redo'});setDetails(!!next?.selected.length);setPanel(null);};
 const loadView=(view:SavedView)=>{setState(s=>({...view.state,reset:s.reset+1,cameraRequest:view.camera?{...view.camera,id:++cameraSequence.current}:undefined}));setDetails(!!view.state.selected.length);setPanel(null);};
 const zoom=(factor:number)=>setState(s=>({...s,zoomRequest:{id:++cameraSequence.current,factor}}));
 const restore=()=>{setState(s=>({...s,hidden:[],faded:[],revealed:[],selected:[],selectionName:undefined,isolate:!!s.inspection,focus:0,keepCamera:(s.keepCamera??0)+1}));setDetails(false);};
 const results=useMemo(()=>{if(!atlas)return[];const term=query.toLowerCase().trim();if(!term)return ['heart','brain','liver','stomach','spleen','pancreas','urinary bladder','trachea'].map(name=>atlas.concepts.find(c=>c.name.toLowerCase()===name)).filter((x):x is Concept=>!!x);return atlas.concepts.filter(c=>c.name.toLowerCase().includes(term)||localizeAnatomyName(c.name).toLowerCase().includes(term)||c.id.toLowerCase().includes(term)).sort((a,b)=>a.name.length-b.name.length).slice(0,80);},[atlas,query]);
 const choose=(source:Concept)=>{const group=[...organSelections.values()].find(group=>group.name.toLowerCase()===source.name.toLowerCase());const c=group??source;setExplanationOpen(false);setMoreActions(false);setState(s=>({...s,inspection:undefined,selectionLevel:group?'organ':'part',selected:s.mode==='multi'?[...new Set([...s.selected,...c.elements])]:c.elements,selectionName:s.mode==='multi'?undefined:c.name,hidden:s.hidden?.filter(id=>!c.elements.includes(id)),mode:s.mode==='multi'?'multi':'select',focus:s.mode==='multi'?0:(s.focus??0)+1,isolate:false,rotate:false}));setDetails(true);setPanel(null);};
 useEffect(()=>{if(!atlas)return;return registerAtlasTools(atlas,c=>flushSync(()=>choose(c)));},[atlas]);
 const choosePart=(id:string)=>{const p=parts.get(id);if(!p)return;const group=!fineSelection?organSelections.get(id):undefined;const elements=group?.elements??[id];if(state.mode==='dissect'){setState(s=>hideParts(s,elements));setDetails(false);return;}setState(s=>s.inspection?selectOrganPart(s,id,p.name):s.mode==='multi'?({...s,selected:toggleGroup(s.selected,elements),selectionName:undefined,hidden:s.hidden?.filter(id=>!elements.includes(id)),focus:0,rotate:false,keepCamera:(s.keepCamera??0)+1}):({...s,selected:elements,selectionName:group?.name??p.name,hidden:s.hidden?.filter(id=>!elements.includes(id)),focus:0,isolate:s.isolate,rotate:false,keepCamera:(s.keepCamera??0)+1}));setDetails(true);setPanel(null);};
 const toggleDetailLevel=()=>{setExplanationOpen(false);setMoreActions(false);setState(s=>{if(s.inspection)return returnToOrgan(s);const group=s.selected.length?organSelections.get(s.selected[0]):undefined;return group?inspectOrgan(s,group):s;});};
 const inspectionParts=atlas?.parts.filter(p=>state.inspection?.elements.includes(p.id))??[];
 const toggleLayer=(layer:typeof LEARNING_LAYERS[number])=>{setDetails(false);setState(s=>{const enabled=layer.systems.every(id=>s.visible.includes(id));return {...s,inspection:undefined,selectionLevel:'organ',selected:[],isolate:false,visible:enabled?s.visible.filter(id=>!layer.systems.includes(id)):[...new Set([...s.visible,...layer.systems])]};});};
 const observeLesson=(lesson:Lesson,observation?:Observation)=>{
  const names=observation?.names??lesson.focusNames??[];
  const ids=atlas?observationIds(atlas,names):[];
  if(!ids.length){setSchoolGuide({title:lesson.title,hint:'この構造は収録3Dにはありません。授業の学習図で働きを確認してください。'});return;}
  setLessonId(lesson.id);setLessonOpen(false);setDetails(false);setPanel(null);
  setSchoolGuide({title:observation?.title??lesson.title,hint:observation?.hint??SCHOOL_TOPICS[lesson.id].goal});
  setState(s=>({...s,inspection:undefined,selectionLevel:'organ',visible:lesson.systems,selected:[...new Set(ids)],selectionName:undefined,isolate:true,rotate:false,reset:s.reset+1,hidden:[],faded:[],revealed:[],region:'all',focus:(s.focus??0)+1,mode:'select',cameraRequest:undefined,zoomRequest:undefined}));
 };
 const focusLesson=(lesson:Lesson)=>observeLesson(lesson);
 const reset=()=>{setExplanationOpen(true);setSchoolGuide(null);setState(s=>({...initial,keepCamera:s.keepCamera,visible:DEFAULT_VISIBLE,reset:s.reset+1}));setDetails(false);setPanel(null);};
 const openPanel=(next:'layers'|'search'|'views'|'tools')=>{setDetails(false);setPanel(p=>p===next?null:next);};
 const viewNames:Record<View,string>={'three-quarter':'斜め前','front':'正面','side':'側面','back':'背面'};
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(organModel)return;
   const target=e.target as HTMLElement|null;if(target?.closest('input,textarea,select,[contenteditable=true]'))return;
   const key=e.key.toLowerCase();
   if((e.ctrlKey||e.metaKey)&&key==='z'){e.preventDefault();e.shiftKey?redo():undo();return;}
   if((e.ctrlKey||e.metaKey)&&key==='y'){e.preventDefault();redo();return;}
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   if(key==='/'){e.preventDefault();setPanel('search');setDetails(false);}
   else if(key==='escape'){setPanel(null);setDetails(false);setState(s=>({...s,selected:[],selectionName:undefined,isolate:!!s.inspection,focus:0,keepCamera:(s.keepCamera??0)+1}));}
   else if(state.selected.length&&key==='f'){e.preventDefault();setState(s=>({...s,focus:(s.focus??0)+1,explode:0}));}
   else if(state.selected.length&&key==='h'){e.preventDefault();setState(s=>hideParts(s));setDetails(false);}
   else if(state.selected.length&&key==='t'){e.preventDefault();setState(fadeSelected);}
  };window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
 },[state,history,organModel]);
 function closeModel(){
  if(advanced){setAdvanced(false);return;}
  setOrganModel(null);setLessonOpen(modelOrigin.current==='lesson');
  if(modelOrigin.current==='selection')setDetails(true);
 }
 return <main className="studio">
  {atlas&&!deferBody&&<AnatomyScene atlas={atlas} paused={!!organModel} state={{...state,inspectorOpen:details&&selectedParts.length>0}} onSelect={choosePart} onCamera={pose=>{cameraPose.current=pose;}} onProgress={n=>{setProgress(n);if(n===100)setError('');}} onError={setError}/>}
  <div className="vignette"/>
  <header className="identity"><div className="eyebrow"><span className="status-dot"/> 3D人体アトラス · 成人男性モデル</div><h1>人体アトラス<Badge variant="outline" className="edition">3D</Badge></h1><div className="identity-meta">{atlas?atlas.parts.length.toLocaleString():'2,234'}個の3Dパーツ <span>·</span> BodyParts3D</div></header>
  <nav className="top-actions" aria-label="アトラスの操作"><Button variant="ghost" className={panel==='layers'?'active':''} onClick={()=>openPanel('layers')} aria-label="表示する系統"><Layers3 size={18}/><span>表示する系統</span></Button><Button variant="ghost" className={lessonOpen?'active':''} onClick={()=>{setDetails(false);setPanel(null);setLessonOpen(true);}} aria-label="授業で学ぶ"><BookOpen size={18}/><span>授業で学ぶ</span></Button><Button variant="ghost" className={panel==='search'?'active':''} onClick={()=>openPanel('search')} aria-label="人体を検索"><Search size={18}/><span>構造を検索</span><kbd>/</kbd></Button><Button variant="ghost" aria-label="観察を保存・開く" onClick={()=>openPanel('views')}><Bookmark size={18}/><span>保存した観察</span></Button><Button variant="ghost" aria-label="観察の設定と操作方法" onClick={()=>openPanel('tools')}><Settings2 size={18}/><span>設定</span></Button><Button variant="ghost" className="icon-button" aria-label="このアトラスについて" onClick={()=>{setDetails(false);setPanel(null);setAbout(true);}}><Info size={18}/></Button></nav>
  <section className={`layers-panel glass ${panel==='layers'?'mobile-open atlas-layers-open':'atlas-layers-closed'}`} aria-label="人体の学習レイヤー">
   <div className="panel-heading"><span>学習する部位</span><Button variant="ghost" className="icon-button" onClick={()=>setPanel(null)} aria-label="学習レイヤーを閉じる"><X size={18}/></Button><Badge variant="secondary" className="desktop-only small-number">{activeLayers.length}</Badge></div>
   <div className="atlas-region-picker" aria-label="観察する範囲">{REGIONS.map(r=><Button variant="ghost" key={r.id} aria-pressed={(state.region??'all')===r.id} onClick={()=>{setDetails(false);setState(s=>({...s,inspection:undefined,selectionLevel:'organ',region:r.id,selected:[],selectionName:undefined,isolate:false,focus:0,reset:s.reset+1}));}}>{r.name}</Button>)}</div><div className="layer-presets"><Button variant="ghost" aria-pressed={LEARNING_VISIBLE_SYSTEMS.every(id=>state.visible.includes(id))} onClick={()=>setState(s=>({...s,inspection:undefined,selectionLevel:'organ',selected:[],isolate:false,visible:LEARNING_VISIBLE_SYSTEMS}))}>学習用</Button><Button variant="ghost" aria-pressed={state.visible.length===1&&state.visible[0]==='skeletal'} onClick={()=>setState(s=>({...s,inspection:undefined,selectionLevel:'organ',selected:[],isolate:false,visible:['skeletal']}))}>骨格</Button><Button variant="ghost" aria-pressed={ORGAN_VISIBLE_SYSTEMS.every(id=>state.visible.includes(id))&&state.visible.length===ORGAN_VISIBLE_SYSTEMS.length} onClick={()=>setState(s=>({...s,inspection:undefined,selectionLevel:'organ',selected:[],isolate:false,visible:ORGAN_VISIBLE_SYSTEMS}))}>内臓</Button></div>
   <div className="system-list">{activeLayers.map(layer=>{const enabled=layer.systems.some(id=>state.visible.includes(id));const checked=layer.systems.every(id=>state.visible.includes(id));return <div className={`system-row ${enabled?'enabled':''}`} key={layer.id}><Button variant="ghost" className="system-name" title={`${layer.name}だけを表示`} onClick={()=>setState(v=>({...v,inspection:undefined,selectionLevel:'organ',visible:layer.systems,isolate:false,selected:[]}))}><span className="system-dot" style={{background:layer.color}}/>{layer.name}<span className="system-count">{counts[layer.id]}</span></Button><Switch checked={checked} onCheckedChange={()=>toggleLayer(layer)} aria-label={`${layer.name}を表示`} /></div>})}</div>
   <div className="panel-foot"><span>{visibleCount.toLocaleString()}個のパーツを表示</span><Button variant="ghost" onClick={()=>setState(s=>({...s,visible:[],selected:[],isolate:false}))}>すべて隠す</Button></div>
  </section>
  {panel==='search'&&<section className="search-panel glass" aria-label="人体を検索"><div className="panel-heading"><span>構造を検索</span><Button variant="ghost" className="icon-button" onClick={()=>setPanel(null)} aria-label="検索を閉じる"><X size={18}/></Button></div><Combobox<Concept> items={results} value={null} onValueChange={value=>{if(value)choose(value);}} inputValue={query} onInputValueChange={setQuery} itemToStringLabel={c=>localizeAnatomyName(c.name)} filter={null} open onOpenChange={open=>{if(!open)setPanel(null);}}><ComboboxInput autoFocus placeholder="心臓、太ももの骨、視神経…" aria-label="名前から人体の構造を検索" showTrigger={false}/><ComboboxContent className="anatomy-search-results"><ComboboxEmpty>一致する構造がありません。</ComboboxEmpty><ComboboxList>{(c:Concept)=><ComboboxItem key={c.id} value={c}><span className="search-result-name">{localizeAnatomyName(c.name)}</span><span className="small-number">{c.elements.length}個</span></ComboboxItem>}</ComboboxList></ComboboxContent></Combobox><p className="search-note">{query?'最大80件を表示しています。より細かい構造は検索語を追加してください。':'主な器官名や、体の構造名を入力してください。日本語・英語のどちらでも検索できます。'}</p></section>}
  {(panel==='views'||panel==='tools')&&<AtlasWorkspace key={panel} kind={panel} atlas={atlas} state={state} camera={()=>cameraPose.current} onChange={setState} onLoad={loadView} onClose={()=>setPanel(null)}/>}
  {state.inspection&&explanationOpen&&<aside className="organ-inspection-guide glass" aria-label="器官の細部を観察"><strong>{localizeAnatomyName(state.inspection.name)}の細部を観察中</strong><p>部位を選んでも、器官全体と視点を保ちます。</p><Button variant="ghost" onClick={()=>{setState(returnToOrgan);setDetails(true);}}>器官全体を選ぶに戻す</Button><Button variant="ghost" onClick={()=>{setState(s=>({...s,inspection:undefined,selectionLevel:'organ',isolate:false,focus:0,keepCamera:(s.keepCamera??0)+1}));}}>周囲も表示</Button></aside>}
  <LearningPanel open={lessonOpen} lessonId={lessonId} onClose={()=>setLessonOpen(false)} onLessonChange={setLessonId} onFocus={focusLesson} onObserve={observeLesson} onModel={(kind,level)=>{setMiddle(level==='middle');modelOrigin.current='lesson';setLessonId(kind);setLessonOpen(false);setOrganModel(kind);}}/>
  {schoolGuide&&!state.inspection&&!lessonOpen&&!organModel&&<aside className="school-observation-guide glass" aria-label="授業の観察ポイント"><button className="school-guide-close" aria-label="観察ポイントを閉じる" onClick={()=>setSchoolGuide(null)}>×</button><strong>{schoolGuide.title}</strong><p>{schoolGuide.hint}</p><button onClick={()=>{setDetails(false);setPanel(null);setLessonOpen(true);}}>学習図・説明へ戻る</button><p><small>ドラッグで回転し、位置と形を確かめよう。</small></p></aside>}
  {atlas&&organModel&&(organModel==='nose'||(middle&&!advanced&&organModel!=='heart')?
   <SenseModel key={organModel} atlas={atlas} kind={organModel} onClose={closeModel} onDetail={()=>setAdvanced(true)}/>:
   organModel==='heart'&&middle?<Circulation atlas={atlas} onClose={closeModel}/>:
   organModel==='ear'?<EarModel onClose={closeModel} backToIntro={advanced}/>:
   <OrganModel middleHeart={middle} key={organModel} atlas={atlas} kind={organModel} onClose={closeModel}/>)}
  <nav className="view-controls glass" aria-label="視点コントロール">{(['three-quarter','front','side','back'] as View[]).map((v,i)=><Button variant="ghost" key={v} className={state.view===v?'active':''} aria-pressed={state.view===v} onClick={()=>setState(s=>({...s,view:v,reset:s.reset+1}))} title={`${viewNames[v]}から見る`} aria-label={`${viewNames[v]}から見る`}><span>{['斜め','正面','側面','背面'][i]}</span></Button>)}<i/><Button variant="ghost" aria-label="拡大" title="拡大" onClick={()=>zoom(.82)}><ZoomIn size={17}/></Button><Button variant="ghost" aria-label="縮小" title="縮小" onClick={()=>zoom(1.22)}><ZoomOut size={17}/></Button><Button variant="ghost" aria-label="視点と表示をリセット" title="リセット" onClick={reset}><RotateCcw size={17}/></Button></nav>
  <div className="bottom-dock glass atlas-dock" aria-label="人体の観察ツール">
   <Button variant="ghost" aria-pressed={state.mode==='select'} className={state.mode==='select'?'active':''} onClick={()=>setState(s=>({...s,mode:'select'}))}><MousePointer2 size={18}/><span>選ぶ</span></Button>
   <Button variant="ghost" aria-pressed={state.mode==='dissect'} className={state.mode==='dissect'?'active':''} onClick={()=>{setState(s=>({...s,mode:'dissect',isolate:!!s.inspection,focus:0,selected:[]}));setDetails(false);}}><EyeOff size={18}/><span>順に隠す</span></Button>
   <Button variant="ghost" aria-pressed={state.mode==='multi'} className={state.mode==='multi'?'active':''} onClick={()=>setState(s=>({...s,mode:'multi'}))}><ListChecks size={18}/><span>まとめて選ぶ</span></Button>
   <i/><Button variant="ghost" disabled={!history.past.length} onClick={undo}><Undo2 size={18}/><span>一つ戻す</span></Button>
   <Button variant="ghost" disabled={!history.future?.length} onClick={redo}><Redo2 size={18}/><span>やり直す</span></Button>
   <Button variant="ghost" disabled={!state.hidden?.length&&!state.faded?.length&&!state.isolate&&!state.focus&&!state.revealed?.length} onClick={restore}><RotateCcw size={18}/><span>表示を戻す</span></Button>
   <Button variant="ghost" onClick={reset}><Focus size={18}/><span>全身に戻す</span></Button>
  </div>
  <div className="atlas-mode-tip" role="status">{state.mode==='dissect'?`手前の${fineSelection?'部位':'器官'}をタップして隠します。`:state.mode==='multi'?`${fineSelection?'部位':'器官'}ごとに選択を追加・解除します。`:fineSelection?'細部を選ぶ：タップで内部の部位を選択':'器官をタップして全体を選択 · 視点はそのまま'}{(state.hidden?.length??0)>0&&<span>隠した部位：{state.hidden!.length}個</span>}</div>
  <footer className="studio-footer"><span>ドラッグで回転 <b>·</b> ピンチで拡大縮小 <b>·</b> タップで詳しく見る</span><Button variant="ghost" onClick={()=>{setDetails(false);setPanel(null);setAbout(true);}}>出典・クレジット <ArrowUpRight size={12}/></Button></footer>
  {!deferBody&&progress<100&&!error&&<div className="loading atlas-loading glass" role="status"><Activity size={18}/><div><strong>全身の模型を読み込み中 · {progress}%</strong><span>「授業で学ぶ」は先に開けます</span><div className="loading-track"><i style={{width:`${progress}%`}}/></div></div></div>}
  {error&&<div className="loading glass error" role="alert"><p>{error}</p><Button variant="ghost" onClick={()=>location.reload()}>再読み込み</Button></div>}
  <Sheet open={details&&selectedParts.length>0} modal={false} disablePointerDismissal onOpenChange={setDetails}><SheetContent initialFocus={detailTitle} className={`detail-sheet glass ${state.isolate?'is-isolated':''} ${explanationOpen?'':'compact-detail'}`} showCloseButton={true}><div className="detail-header"><div className="detail-accent" style={{background:system?.color}}/><div className="eyebrow">{system?.name??'人体'}</div><SheetTitle ref={detailTitle} tabIndex={-1} className="structure-title">{selectedTitle}</SheetTitle><Button variant="ghost" className="explanation-toggle" aria-expanded={explanationOpen} aria-controls="atlas-selection-description" onClick={()=>setExplanationOpen(v=>!v)}><BookOpen size={16}/>{explanationOpen?'説明を隠す':'説明を見る'}</Button></div><div id="atlas-selection-description" hidden={!explanationOpen} className="detail-scroll" key={`${state.inspection?.name??chosen?.id}-${state.isolate}`}><SheetDescription className="structure-description">{chosen&&selected?explanation(chosen.name,selectedSystem??selected.system):''}</SheetDescription>{chosen&&!EXPLANATIONS[chosen.name.toLowerCase()]&&<span className="context-note">この器官が属する系統の説明です。</span>}{chosen&&anatomyNameHint(chosen.name)&&<p className="context-note">{anatomyNameHint(chosen.name)}</p>}{state.mode==='multi'&&selectedGroups.length>1&&<div className="atlas-selected-list">{selectedGroups.slice(0,20).map(c=><button key={c.id} onClick={()=>setState(s=>({...s,selected:s.selected.filter(id=>!c.elements.includes(id))}))} aria-label={`${localizeAnatomyName(c.name)}の選択を解除`}>{localizeAnatomyName(c.name)}<X size={13}/></button>)}{selectedGroups.length>20&&<small>ほか{selectedGroups.length-20}個</small>}</div>}<p className="context-note">{fineSelection?'器官全体を残したまま、タッチした部位の名前と位置を確認できます。':'器官全体を選んでいます。回転させて形や位置を確かめましょう。'}</p>{state.inspection&&<details className="organ-parts-list"><summary>名前から部位の位置を確認</summary><p className="context-note">選んだ部位が強調されます。内部は表面を隠すか、半透明にして見てください。</p>{inspectionParts.map(p=><button key={p.id} aria-pressed={state.selected.length===1&&state.selected.includes(p.id)} onClick={()=>choosePart(p.id)}>{localizeAnatomyName(p.name)}{state.hidden?.includes(p.id)&&'（非表示）'}</button>)}</details>}</div><div className="detail-actions atlas-selection-actions">
   {selectedHeart&&<Button variant="ghost" className="eye-model-link" onClick={()=>{modelOrigin.current='selection';setMiddle(true);setLessonId('heart');setDetails(false);setOrganModel('heart');}}><BookOpen size={18}/>心臓の4つの部屋を3Dで見る</Button>}
   {selectedSense&&<Button variant="ghost" className="eye-model-link" onClick={()=>{modelOrigin.current='selection';setMiddle(true);setLessonId(selectedSense);setDetails(false);setOrganModel(selectedSense);}}><BookOpen size={18}/>{selectedSense==='eye'?'目の3D模型を見る（右目）':selectedSense==='ear'?'耳の3D模型を見る':'鼻の3D模型を見る'}</Button>}
   <Button variant="ghost" aria-pressed={fineSelection} onClick={toggleDetailLevel}><MousePointer2 size={18}/>{state.inspection?'器官全体を選ぶに戻す':'この器官の細部を観察'}</Button>
   <Button variant="ghost" onClick={()=>{setExplanationOpen(false);setMoreActions(false);setState(s=>({...s,focus:(s.focus??0)+1,explode:0,rotate:false}));}}><ZoomIn size={18}/>大きく見る</Button>
   <Button variant="ghost" aria-pressed={state.isolate} onClick={()=>{setExplanationOpen(false);setMoreActions(false);setState(s=>({...s,inspection:undefined,selectionLevel:'organ',isolate:!s.isolate,focus:0,explode:0,rotate:false,keepCamera:s.isolate?(s.keepCamera??0)+1:s.keepCamera}));}}><Focus size={18}/>{state.isolate?'周囲の人体に戻す':'取り出して観察'}</Button>
   <Button variant="ghost" aria-expanded={moreActions} onClick={()=>setMoreActions(v=>!v)}><Settings2 size={18}/>{moreActions?'ほかの操作を閉じる':'ほかの操作'}</Button>
   {moreActions&&<>
   <Button variant="ghost" aria-pressed={selectionFaded} onClick={()=>setState(fadeSelected)}><ScanLine size={18}/>{selectionFaded?'不透明に戻す':'半透明にする'}</Button>
   <Button variant="ghost" onClick={()=>{setState(s=>hideParts(s));setDetails(false);}}><EyeOff size={18}/>選択部位を隠す</Button>
   <Button variant="ghost" onClick={()=>atlas&&setState(s=>fadeSurroundings(atlas.parts,s))}><ScanLine size={18}/>周囲を半透明</Button>
   <Button variant="ghost" onClick={()=>atlas&&setState(s=>nearbyParts(atlas.parts,s))}><Network size={18}/>近くの構造も表示</Button>
   </>}
   <Button variant="ghost" className="atlas-clear-selection" onClick={()=>{setState(s=>({...s,selected:[],selectionName:undefined,isolate:!!s.inspection,focus:0,keepCamera:(s.keepCamera??0)+1}));setDetails(false);}}>選択を解除</Button>
  </div></SheetContent></Sheet>
  <Sheet open={about} onOpenChange={setAbout}><SheetContent className="about-sheet glass"><div className="eyebrow">出典と収録範囲</div><SheetTitle className="structure-title">人体をひらく。</SheetTitle><SheetDescription>BodyParts3Dの成人男性モデルを、3Dで観察できます。</SheetDescription><div className="about-copy"><p><strong>成人男性 · BodyParts3D</strong><br/>2,234個の選択できる3Dメッシュと、3,432個の構造名を収録しています。</p><p>このモデルはすべての人の体や個人差を表すものではありません。1つの構造名が複数の3Dパーツをまとめている場合があります。</p><p>色と系統分けは観察しやすくするためのものです。Webで動かすために形状は簡略化されており、説明は学習用の一般的な情報です。診断や手術のための資料ではありません。</p><h3>出典</h3><p>耳の3D模型はOpenEar（Sieberら、ZETA標本）のデータを、Cogni Anatomyによる簡略化・座標調整を経て使用しています。色と表示は学習用に調整しています。CC BY 4.0。 <a href="models/openear-source.txt" target="_blank" rel="noreferrer">耳の模型と画像の出典</a></p><p>BodyParts3D（ライフサイエンス統合データベースセンター）を、クリエイティブ・コモンズ「表示4.0 国際」の条件で使用しています。</p><a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">データセットのライセンス <ArrowUpRight size={14}/></a><a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html" target="_blank" rel="noreferrer">元の形状とメタデータ <ArrowUpRight size={14}/></a><a href="https://academic.oup.com/nar/article/37/suppl_1/D782/1000752" target="_blank" rel="noreferrer">元の研究論文 <ArrowUpRight size={14}/></a></div></SheetContent></Sheet>
 </main>;
}
