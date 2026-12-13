export type Sense='eye'|'ear'|'nose';
export type Position=[number,number,number];
interface Landmark {
 name:string; reading:string; job:string; detail:string;
 point:Position; side:'left'|'right'; height:number;
}
interface Lesson {
 name:string; stimulus:string; question:string; takeaway:string; result:string; source:string;
 labels:Landmark[]; quiz:[string,number,string][]; path:Position[]; signal:Position[];
}
export const senses:Record<Sense,Lesson>={
 eye:{
  name:'目',stimulus:'光',question:'光はどこで神経の信号に変わる？',takeaway:'虹彩は光の量、水晶体はピントを調節します。',result:'脳が情報を受け取って、形や色が分かります。',
  source:'https://www.nei.nih.gov/eye-health-information/healthy-vision/how-eyes-work',
  labels:[
   {name:'角膜',reading:'かくまく',job:'光を曲げる',detail:'目の前にある透明な膜です。ものから届く光は、まずここで大きく曲がります。',point:[-15.4,0,-1],side:'left',height:50},
   {name:'虹彩・瞳孔',reading:'こうさい・どうこう',job:'光の量を調節',detail:'虹彩の真ん中の穴が瞳孔（ひとみ）です。明るい所では虹彩が瞳孔を小さくし、入る光を減らします。',point:[-11.7,4.3,-1.5],side:'left',height:16},
   {name:'水晶体',reading:'すいしょうたい',job:'ピントを合わせる',detail:'透明なレンズです。近くを見るときは厚く、遠くを見るときは薄くなり、網膜に像を結びます。',point:[-9,-2,0],side:'left',height:84},
   {name:'網膜',reading:'もうまく',job:'光を受け取る',detail:'目の奥の内側をおおう膜です。ここにある感覚細胞が光を受け取り、神経の信号に変えます。',point:[5.5,-5,-2],side:'right',height:77},
   {name:'視神経',reading:'ししんけい',job:'信号を脳へ',detail:'網膜から脳へ情報を伝える感覚神経です。視神経の中を進むのは、光から変わった信号です。',point:[15,4,6],side:'right',height:25}
  ],
  quiz:[['近くを見るときに厚くなるのは？',2,'カメラのレンズに似た透明な部分です。'],['光を受けて神経の信号に変えるのは？',3,'目の奥にある薄い膜です。'],['目に入る光の量を変えるのは？',1,'明るい所では、真ん中の穴が小さくなります。']],
  path:[[-22,0,1],[-15,0,1],[-11,0,1],[-9,0,1],[8.5,0,1]],signal:[[8.5,0,1],[10,2,3],[15,4,6],[21,8,12]]
 },
 ear:{
  name:'耳',stimulus:'音',question:'音の振動はどこで信号に変わる？',takeaway:'鼓膜と耳小骨は振動を伝え、うずまき管で神経の信号に変わります。',result:'脳が情報を受け取り、音の大きさや高さを感じます。',
  source:'https://www.nidcd.nih.gov/health/how-do-we-hear',
  labels:[
   {name:'外耳道',reading:'がいじどう',job:'音の通り道',detail:'耳の入り口から鼓膜までの通り道です。空気の振動が奥にある鼓膜に届きます。',point:[-13,1,2],side:'left',height:45},
   {name:'鼓膜',reading:'こまく',job:'音でふるえる',detail:'音が届くと、薄い膜がふるえます。同じ高さの音なら、音が大きいほど振動の幅も大きくなります。',point:[-4.2,-1,3],side:'left',height:78},
   {name:'耳小骨',reading:'じしょうこつ',job:'振動を伝える',detail:'鼓膜の奥にある3つの小さな骨です。つながって動き、鼓膜の振動を内耳に伝えます。',point:[-3,5,1],side:'left',height:14},
   {name:'うずまき管',reading:'うずまきかん',job:'振動を受け取る',detail:'中の液体に振動が伝わると、感覚細胞の働きで神経の信号に変わります。上の輪は、体の回転を感じる半規管です。',point:[5,1.4,4],side:'right',height:24},
   {name:'聴神経',reading:'ちょうしんけい',job:'信号を脳へ',detail:'うずまき管から脳に情報を伝える感覚神経です。黄色い模型には平衡感覚に関わる神経も含まれます。',point:[13,-.8,1],side:'right',height:72}
  ],
  quiz:[['音が届くと最初にふるえる膜は？',1,'外耳道の奥を見よう。'],['振動を神経の信号に変える場所は？',3,'かたつむりに似た形です。'],['鼓膜から内耳に振動を伝えるのは？',2,'小さな骨が3つつながっています。']],
  path:[[-21,1,1],[-13,1,1],[-4,-1,3],[-3,4,1],[1,2,0],[5,1.4,4]],signal:[[5,1.4,4],[9,0,2],[13,-.8,1],[19,-2.5,0]]
 },
 nose:{
  name:'鼻',stimulus:'におい',question:'においを感じる細胞はどこにある？',takeaway:'鼻の上の方で、においの物質を受け取ります。',result:'脳が信号の組み合わせを読み取り、何のにおいかを判断します。',
  source:'https://www.nidcd.nih.gov/health/smell-disorders',
  labels:[
   {name:'鼻の穴',reading:'はなのあな',job:'空気の入り口',detail:'花や食べ物から出たにおいの物質が、息を吸うと空気と一緒に入ります。',point:[-38,-19,-1],side:'left',height:83},
   {name:'鼻腔',reading:'びくう',job:'空気の通り道',detail:'鼻の中に広がる空間です。内側のひだにそって空気が流れ、においの物質の一部が上の方に届きます。',point:[-7,-3,-5],side:'right',height:75},
   {name:'嗅細胞',reading:'きゅうさいぼう',job:'においを受け取る',detail:'鼻腔の上の方の粘膜にある感覚細胞です。においの物質を受け取ると、神経の信号が生じます。緑は細胞が集まる範囲の目安です。',point:[5,16,-1],side:'left',height:22},
   {name:'嗅神経',reading:'きゅうしんけい',job:'信号を脳へ',detail:'嗅細胞から伸びる神経の束が、脳の一部である嗅球に信号を伝えます。においの物質そのものが脳に届くわけではありません。',point:[14,21.5,0],side:'right',height:16}
  ],
  quiz:[['においの物質を感じ取る細胞は？',2,'鼻の奥の上の方を見よう。'],['においの情報を脳に伝えるのは？',3,'目の視神経、耳の聴神経にあたる部分です。'],['鼻の穴の奥に広がる空間は？',1,'ひだがあり、吸い込んだ空気が通ります。']],
  path:[[-43,-31,0],[-38,-19,0],[-27,-5,0],[-12,2,0],[0,10,0],[8,16,0]],signal:[[8,16,0],[11,21,0],[14,25,0],[21,27,0],[35,29,0]]
 }
};
