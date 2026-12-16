/* Shadow theatre. The atlas rectangles refer to the two dyed rubbing sheets.
   Every pose is a function of the timeline, so seeking never accumulates drift. */
const feast = [[10,10,102,217],[122,10,140,240],[272,10,213,236],[495,10,273,254],[778,10,276,241],[1064,10,238,231]];
const aq = [[10,10,145,183],[165,10,258,181],[433,10,147,185],[590,10,168,183],[768,10,70,55],[848,10,200,176],[1058,10,103,258],[1171,10,252,252],[1433,10,284,291],[1727,10,256,252],[1993,10,151,229]];
const {sin,cos,PI} = Math;
const ease = x => { x = Math.max(0, Math.min(1,x)); return x*x*(3-2*x); };
const mix = (a,b,f) => a+(b-a)*f;
const serif = '"Songti SC","Noto Serif CJK SC","SimSun",serif';
const floor = 373;
function circle(c,x,y,r,color) {
  c.fillStyle=color;
  c.beginPath(); c.arc(x,y,r,0,2*PI); c.fill();
}
function ink(c,color,size,path) {
  c.strokeStyle=color; c.lineWidth=size; c.stroke(new Path2D(path));
}
let scrim;
function screen() {
  if(scrim) return scrim;
  scrim=document.createElement('canvas');
  scrim.width=1920; scrim.height=880;
  const c=scrim.getContext('2d');
  c.scale(2,2);
  const g=c.createLinearGradient(0,25,0,375);
  g.addColorStop(0,'#a45325');
  g.addColorStop(.25,'#e2aa62');
  g.addColorStop(.78,'#ffdb94');
  g.addColorStop(1,'#c88746');
  c.fillStyle=g; c.fillRect(0,0,960,440);
  const v=c.createLinearGradient(0,0,960,0);
  v.addColorStop(0,'#431406aa'); v.addColorStop(.16,'#843e0d00');
  v.addColorStop(.84,'#843e0d00'); v.addColorStop(1,'#431406aa');
  c.fillStyle=v; c.fillRect(0,0,960,440);
  // A deterministic weave. No random noise is recalculated during playback.
  for(let i=0;i<175;i++) {
    c.fillStyle='#5c2f0d10'; c.fillRect(0,i*2.2,960,.5);
  }
  let seed=17;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<24000;i++){
    c.fillStyle=i%2?'#fffae321':'#5f200d14';
    c.fillRect(random()*960,random()*377,random()*3+.4,.6);
  }
  for(let i=0;i<7;i++) {
    c.save();
    c.translate(18+132*i,0);
    c.fillStyle='#421b14';
    c.fill(new Path2D('M0 0H132V32Q66 70 0 32Z'));
    ink(c,'#c79251',1.4,'M0 27Q66 65 132 27 M0 20Q66 58 132 20');
    ink(c,'#b88249',1.2,'M42 19H61L66 14L71 19H90M49 24H61L66 29L71 24H83');
    c.restore();
  }
  for(let x=150;x<925;x+=132){
    c.save(); c.translate(x,26);
    c.fillStyle='#812d1b';
    c.fill(new Path2D('M0 0L7 12L0 24L-7 12Z M-1 28L-4 46L4 46L1 28Z'));
    circle(c,0,12,2,'#e9b664'); circle(c,0,26,3,'#b87b38');
    c.restore();
  }
  for(const flip of [1,-1]){
    c.save(); c.translate(flip===1?0:960,0); c.scale(flip,1);
    c.fillStyle='#301510'; c.fillRect(0,0,19,440);
    ink(c,'#a8693e',1.4,'M6 373V6H88M14 373V12H88 M19 90V35H74L62 47H44V63H29V50H37V55');
    c.fillStyle='#461c14';
    c.fill(new Path2D('M18 31H68Q55 49 31 112Q27 160 18 204Z'));
    ink(c,'#d99f54',1.7,'M19 192Q29 104 42 75L62 34');
    for(const y of [90,143]){
      c.save(); c.translate(42,y);
      c.scale(y===90?1:.6,1);
      ink(c,'#6e240e40',1.8,'M0 28H58Q76 28 76 15A10 10 0 0 0 56 15Q56 21 62 21Q68 21 68 15M38 28Q46 0 71 0Q88 0 90 16Q103 1 117 21H203M84 31H145');
      c.restore();
    }
    c.restore();
  }
  c.fillStyle='#301612'; c.fillRect(0,0,960,7);
  c.fillStyle='#bf8642'; c.fillRect(0,7,960,1.5);
  const wood=c.createLinearGradient(0,floor,0,440);
  wood.addColorStop(0,'#542418'); wood.addColorStop(1,'#241311');
  c.fillStyle=wood; c.fillRect(0,floor,960,67);
  c.fillStyle='#d8a45e'; c.fillRect(0,floor,960,2);
  c.fillStyle='#ab7846'; c.fillRect(5,432,950,1);
  return scrim;
}
function stage(c,focus,time) {
  c.drawImage(screen(),0,0,960,440);
  c.save(); c.beginPath(); c.rect(19,52,922,321); c.clip();
  c.translate(focus,247); c.scale(1,.43);
  const light=c.createRadialGradient(0,0,4,0,0,450);
  light.addColorStop(0,'#fffce4ed');
  light.addColorStop(.56,'#ffedb765');
  light.addColorStop(1,'#ffde8a00');
  c.fillStyle=light; c.fillRect(-450,-450,900,900);
  c.restore(); c.save();
  for(let i=0;i<30;i++)
    circle(c,30+(i*197)%893+sin(time*.54+i)*9,357-(i*19+time*5)%276,i%3===0?1.8:1,'#fff7ca90');
  c.restore();
}
function plates(c,names,positions,active) {
  c.textAlign='center'; c.textBaseline='middle';
  for(const [i,label] of names.entries()){
    const lit=active.includes(i);
    c.fillStyle=lit?'#fff2bb':'#e9c99b';
    c.font=(lit?'bold ':'')+'30px '+serif;
    c.fillText(label,positions[i],406);
    if(lit){
      c.save(); c.translate(positions[i],374); c.rotate(PI/4);
      c.fillStyle='#f4ca7b'; c.fillRect(-5,-5,10,10); c.restore();
    }
  }
}

// Articulate at the waist with a continuous horizontal joint. Both halves
// meet along exactly the same line, avoiding the gap of a rotating rectangle.
function puppet(c,img,part,x,y,h,bend=0,tilt=0,flip=1,rods=true) {
  const [sx,sy,sw,sh]=part;
  const object=part===aq[4];
  c.save(); c.translate(x,y); c.scale(flip,1);
  if(!object && rods){
    ink(c,'#4c25186b',2,'M0 '+(-h*.57)+' L'+(-12+tilt*90)+' 90');
  }
  c.rotate(tilt);
  c.scale(h/sh,h/sh); c.translate(-sw/2,-sh);
  if(part===aq[7] || part===aq[8] || part===feast[2]) {
    // Isolate the dancer from the floor props, which stay put when she rises.
    const path=part===aq[7]?'M0 0H252V193L199 228L193 252H0Z':
      part===aq[8]?'M0 0H284V253L265 253L195 235L94 233L57 239H0Z':'M0 0H213V189L173 208V236H0Z';
    c.clip(new Path2D(path));
  }
  if(object) c.drawImage(img,sx,sy,sw,sh,0,0,sw,sh);
  else {
    const joint=Math.round(sh*.51);
    c.drawImage(img,sx,sy+joint,sw,sh-joint,0,joint,sw,sh-joint);
    c.transform(1,0,-bend,1,bend*joint,0);
    c.drawImage(img,sx,sy,sw,joint+1,0,0,sw,joint+1);
    if(rods) circle(c,sw/2,joint,2.6,'#ffdc9bce');
  }
  c.restore();
}
function clipStage(c){
  c.save(); c.beginPath(); c.rect(18,24,924,floor-24); c.clip();
}
function verse(c,text,x=480,y=108){
  c.save();
  c.fillStyle='#6e2816'; c.font='bold 32px '+serif;
  c.textAlign='center'; c.textBaseline='middle';
  c.fillText(text,x,y);
  const edge=c.measureText(text).width/2+23;
  for(const d of [-1,1]){
    c.save(); c.translate(x+d*edge,y); c.scale(d,1);
    ink(c,'#7a2716ad',1.55,'M0 0L5 -5L10 0L5 5Z M10 0H42');
    c.restore();
  }
  c.restore();
}
function banquet(c,s,p) {
  const {act:a,t,time,target}=p, drag=target!=null;
  const bow=sin(PI*ease((t-.65)/2.4))+.6*sin(PI*ease((t-3.6)/2.6));
  const gait=sin(t*2.35);
  const press=a===1 ? .48+.38*sin(t*1.62-.8)+.14*ease((t-5)/2) : 0;
  const protect=a===2 ? ease(t/1.45):0;
  const retreat=a===3 ? ease(t/1.32):0;
  const defended=a===2?protect:a===3?1-retreat:0;
  const attack=(a===1 || a===2) ? sin(t*3.3)*(.6+.4*sin(t*1.4)):0;
  // During the crossing Xiang Bo briefly comes forward, while Xiang Zhuang
  // steps back to make the new order clearly legible.
  const front=4*defended*(1-defended);
  const xb=mix(279,495,defended);
  let xz=a===1?431+press*76:440;
  if(a===2 || a===3) xz=mix(458,328+attack*15,defended);
  if(drag && a<3) xz=mix(401+target*105,274+target*80,defended);
  const lb=mix(a===1?677:655,665,defended);
  const splay=1-.15*defended;
  const xy=849;
  stage(c,a===0?693:a===1?xz:470,time);
  clipStage(c);
  if(a<3) verse(c,['「项王即日因留沛公与饮」','「军中无以为乐，请以剑舞」','「常以身翼蔽沛公」'][a],480,98);
  const breathe=sin(time*1.9)*.025;
  puppet(c,s,feast[0],70,374,154,breathe);
  puppet(c,s,feast[1],153,374,166,-breathe);
  puppet(c,s,feast[5],xy,375,174,breathe);
  puppet(c,s,feast[4],lb,375,161,a===0?.23*bow:press*.08+breathe);
  if(a===1 || a===2 || drag){
    c.save();
    c.translate(xz,281); c.rotate(attack*.37);
    c.strokeStyle='#fff5beaa'; c.lineWidth=3;
    c.beginPath(); c.arc(0,0,133,-2.12,-.53); c.stroke();
    c.lineWidth=1.5;
    c.beginPath(); c.arc(0,0,140,-1.83,-.2); c.stroke();
    c.restore();
  }
  const climb=376-35*front-6*Math.abs(attack);
  const body=178*splay;
  const turn=attack*.29+press*.11+breathe;
  puppet(c,s,feast[3],xz,climb,body,turn,attack*.11);
  if(a===1 || a===2 || drag){
    // A narrow glint carried by the sleeve keeps the dance visible on a phone.
    c.save(); c.translate(xz,climb); c.rotate(attack*.11);
    c.translate(body*(.35+.17*turn),-body*.66); c.rotate(-1.3+attack*.8);
    c.fillStyle='#67361a'; c.fill(new Path2D('M-5 -3L87 -2L97 0L87 2L-5 3Z'));
    c.fillStyle='#ffe7a7'; c.fill(new Path2D('M0 -1L93 0L0 2Z'));
    c.restore();
  }
  puppet(c,s,feast[2],xb,374-front*17,164+front*28,
    defended*(.07-.10*gait)+breathe,front*.13,defended>.5?-1:1);
  c.restore();
  const moved=defended>.5;
  plates(c,['侍从','侍从',moved?'项庄':'项伯',moved?'项伯':'项庄','刘邦','项羽'],
    [70,154,moved?333:277,moved?495:455,lb,xy],a===0?[4,5]:a===1?[3,4]:a===2?[moved?3:2,4]:[]);
}

function childhood(c,s,p){
  const {t,time,target}=p;
  const offset=target!=null ? 92*(target-.5) : 43*cos(t*1.15);
  const step=sin(5*t+offset*.044);
  const child=601+offset, cart=721+offset;
  const pullY=373-Math.abs(step)*5;
  stage(c,mix(220,cart,ease((t-1)/5)),time);
  clipStage(c);
  // The upper register shows a bird taking flight from the child's hand.
  const flight=ease((t-.6)/6);
  if(flight>0){
    c.save(); c.translate(379+flight*284,279-152*sin(PI*flight*.8));
    c.globalAlpha=ease(flight*9)*(1-ease((flight-.84)*6.25));
    c.fillStyle='#542b19';
    c.fill(new Path2D('M-19 7L-4 -2Q5 -7 13 -2L20 0L12 2Q6 7 -6 4Z'));
    c.scale(1,sin(t*10));
    c.fill(new Path2D('M3 0Q-4 -18 -20 -19Q-16 -6 -6 1Z'));
    c.restore();
  }
  puppet(c,s,aq[0],92,374,138,sin(t*3.6)*.16);
  puppet(c,s,aq[1],250,374,144,sin(t*1.8)*.06);
  puppet(c,s,aq[2],420,374,147,sin(t*2.2)*.14);
  // The tether follows the same coordinates as the child and the bird.
  c.beginPath();
  c.moveTo(child+56,pullY-49);
  c.quadraticCurveTo(child+82,pullY-40+step*3,cart-29,321);
  c.lineWidth=2.4; c.strokeStyle='#632b17'; c.stroke();
  puppet(c,s,aq[3],child,pullY,144,-step*.11);
  puppet(c,s,aq[4],cart,371,59);
  c.save(); c.translate(cart+4,359); c.rotate(offset/13);
  circle(c,0,0,12,'#633220');
  c.strokeStyle='#f8d78d'; c.lineWidth=2; c.beginPath(); c.arc(0,0,11,0,PI*2); c.stroke();
  ink(c,'#f8d78d',1.6,'M-10 0H10M0 -10V10M-7 -7L7 7M-7 7L7 -7');
  c.restore();
  puppet(c,s,aq[5],836+offset*.73,374-3*Math.abs(cos(t*5)),124,step*.15);
  c.restore();
  plates(c,['执扇','许阿瞿','逗鸟','牵鸠车','举鞭'],[96,248,420,649,838],t<3&&target==null?[1]:[3]);
}
function acrobat(c,t){
  c.save();
  // Two short swords and four balls, per the Henan Museum description.
  const phase=(t*.72)%1;
  for(let i=0;i<6;i++){
    const q=(phase+i/6)%1;
    const x=226+q*115;
    const y=209-4*q*(1-q)*95;
    if(i%3){
      circle(c,x,y,6.8,'#6a2818');
      circle(c,x-1,y-1,3,'#dd8d38');
    } else {
      c.save(); c.translate(x,y); c.rotate(q*PI*2);
      c.fillStyle='#23413f';
      c.fill(new Path2D('M-12 -3H12L19 0L12 3H-12ZM-13 -7H-9V7H-13ZM-20 -2H-13V2H-20Z'));
      c.restore();
    }
  }
  c.restore();
}
function musicians(c,s,p){
  const {t,time,target}=p;
  const beat=sin(t*4.8);
  const sway=target==null ? sin(t*2.4) : (target-.5)*2;
  const danceX=494+30*sway;
  stage(c,mix(246,651,ease(t/8)),time);
  clipStage(c);
  puppet(c,s,aq[6],99,374,194,.04+beat*.14);
  puppet(c,s,aq[7],254,375,164,sin(t*4.53)*.1);
  acrobat(c,t);
  // Floor props belong to the stage, not to the moving figure.
  for(const [x,y,drum] of [[385,367,0],[424,364,1],[471,367,0],[511,362,0],[558,364,1],[602,367,0]]){
    c.save(); c.translate(x,y);
    c.fillStyle=drum?'#79301b':'#542310'; c.beginPath(); c.ellipse(0,0,drum?19:16,drum?9:4,0,0,2*PI); c.fill();
    ink(c,'#d8a553',1.7,'M-12 -1Q0 3 12 -1'); c.restore();
  }
  puppet(c,s,aq[8],danceX,385-32*Math.abs(beat),197,sway*.23,-sway*.074);
  puppet(c,s,aq[9],711,374,173,sin(t*4.8)*.08);
  puppet(c,s,aq[10],866,374,164,-.03+sin(t*2.4)*.06);
  c.restore();
  plates(c,['击节','飞剑跳丸','盘鼓舞','鼓瑟','排箫'],[101,262,489,708,865],t<4&&target==null?[1]:[2]);
}
function reunion(c,s,p) {
  stage(c,510,p.time);
  const settle=ease(p.t/1.65), k=1-ease(p.t/3.2);
  // Pull back from the lower register, revealing the children above it.
  const row1=[[144,90],[268,91],[462,94],[601,94],[729,33],[825,90]];
  const row2=[[125,119],[263,115],[444,127],[634,118],[811,113]];
  const from=[[99,194],[254,164],[494,197],[711,173],[866,164]];
  clipStage(c);
  c.save(); c.translate(0,-26-20*(1-settle)); c.globalAlpha=settle;
  for(const [i,[x,h]] of row1.entries()) puppet(c,s,aq[i],x,187,h,.08*sin(i+p.t*3)*k,0,1,false);
  ink(c,'#632b17',1.6,'M642 153Q660 172 714 159');
  c.fillStyle='#71361b'; c.fillRect(64,186,832,4);
  c.restore();
  for(const [i,[x,h]] of row2.entries()) {
    const xx=mix(from[i][0],x,settle),hh=mix(from[i][1],h,settle);
    const yy=mix(i===2?385:374,i===2?373:361,settle);
    puppet(c,s,aq[i+6],xx,yy,hh,.08*sin(i+p.t*3)*k,0,1,false);
    if(i===1){
      c.save(); c.translate(xx,yy); c.scale(hh/164,hh/164*(1-.08*settle)); c.translate(-254,-375);
      acrobat(c,11+Math.min(p.t,2.5)); c.restore();
    }
    if(i===2){
      c.save(); c.translate(xx,yy-18);
      for(let j=0;j<6;j++){
        c.fillStyle='#773719'; c.beginPath();
        c.ellipse((j-2.5)*hh*.235,0,hh*.088,j===1||j===4?5:2.8,0,0,2*PI); c.fill();
      }
      c.restore();
    }
  }
  c.restore();
  plates(c,['年 甫 五 岁'],[480],[0]);
}
function original(c,key,rubbing,alpha){
  if(alpha<=0 || !rubbing) return;
  c.save();
  c.globalAlpha=alpha;
  c.fillStyle='#211b18'; c.fillRect(0,0,960,440);
  if(key==='feast'){
    // Exclude the blank margins of the scanned paper, keep the entire stone.
    c.drawImage(rubbing,0,130,1700,450,12,60,936,248);
    c.fillStyle='#e7c89c'; c.font='29px '+serif;
    c.textAlign='center'; c.fillText('《鸿门宴》拓片',480,380);
  } else {
    c.drawImage(rubbing,118,9,724,422);
    c.fillStyle='#e7c89c'; c.font='29px '+serif;
    c.textAlign='center';
    [...'许阿瞿画像石拓片'].forEach((ch,i)=>c.fillText(ch,900,88+i*40));
  }
  c.restore();
}
export function drawScene(ctx,{key,sheet,rubbing,act,t,progress,target,time,reduced}) {
  const last=act===(key==='feast'?3:2);
  const alpha=last ? ease((progress-.21)/.52) : 0;
  const pose={act,t:reduced ? (last || key==='feast'&&act===2 ? 2 : 0) : t,
    time:reduced?0:time,target:last?null:target};
  ctx.save();
  if(alpha<1 || !rubbing){
    if(key==='feast') banquet(ctx,sheet,pose);
    else if(act===0) childhood(ctx,sheet,pose);
    else if(act===1) musicians(ctx,sheet,pose);
    else reunion(ctx,sheet,pose);
  }
  original(ctx,key,rubbing,alpha);
  ctx.restore();
}
