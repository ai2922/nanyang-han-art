(() => {
'use strict';
// Rectangles in native pixels. Photos and rubbings were framed independently.
const article = 'https://www.chnmus.net/ch/collection/appraise/details.html?id=512156316788480427';
const research = 'https://www.sohu.com/a/1098422575_488387';
const annals = 'https://zh.wikisource.org/wiki/史記/卷007';
const sourceA = ['河南博物院 · 牛天伟', article];
const sourceF = ['徐潮海、季伟 · 汉画中的宴饮剑舞', research];
const works = {
  feast: {name:'鸿门宴',files:['feast.webp','feast-rubbing.webp'],by:['Windmemories · CC BY-SA 4.0','南阳市汉画馆']},
  aq:{name:'许阿瞿画像石',files:['aq-official.jpg','aq-rubbing.webp'],by:['河南博物院','河南博物院']}
};
const records = [
  {id:'sword', work:'feast', short:'剑锋', title:'剑藏在哪儿？',
    boxes:[[816,252,704,440],[621,133,547,342]],
    see:'先看舞者举起的手。顺着手往左上看，一条斜线越过头顶，和宽大的衣袖交叠。',
    kind:'人物释读',read:'研究者把这位舞者读作项庄。汉代宴席上常有剑舞，借献舞接近刘邦，才显得合乎情理。',
    source:sourceF, time:8, cue:'看舞剑',link:'feast-lab',more:'看刻线增强'},
  {id:'guard',work:'feast',short:'座次',title:'谁在护着刘邦？',
    boxes:[[546,238,1137,495],[439,119,858,374]],
    see:'舞者左边，一人拱手，身体前倾。右边的戴冠者仍然坐着。石上只刻下了这一瞬。',
    kind:'史书记载',read:'按这幅画的一种释读，左边是项伯，右边是刘邦。《史记》写项伯也拔剑起舞，用身体护住刘邦。',
    source:['《史记》卷七 · 项羽本纪',annals],time:23,cue:'看项伯护刘',link:'feast-shadow',more:'操纵影偶'},
  {id:'dance',work:'aq',short:'百戏',title:'这把剑也在舞吗？',
    boxes:[[102,150,331,169],[98,138,310,158]],
    see:'换到《许阿瞿画像石》的下层。左侧艺人仰着头，头顶分散着细长的剑和圆点。',
    kind:'图像释读',read:'河南博物院的研究把它读作“飞剑跳丸”。同样是剑，这里讲的是杂技艺人抛接两剑、四丸的本领。',
    source:sourceA,time:21,cue:'看百戏',link:'aq-shadow',more:'看皮影演出'},
  {id:'name',work:'aq',short:'名字',title:'孩子的名字刻在哪儿？',
    boxes:[[108,23,200,125],[88,15,192,120]],
    see:'找到榻上坐着的孩子。紧挨着他的脸，右边有一列小字。从上往下读，正是“许阿瞿”。',
    kind:'石上题名',read:'这三个字给人物留下了姓名。顺着孩子的视线往右，画面另一头还有三个玩伴。',source:sourceA,time:7.5,cue:'看题名',link:'aq-story',more:'自由放大'},
  {id:'cart',work:'aq',short:'鸠车',title:'绳子那头，牵着什么？',
    boxes:[[372,22,234,131],[350,13,239,134]],
    see:'左边的孩子向后伸手。沿着细绳看过去，鸟的腹下有一个圆轮。这样的玩具叫鸠车。',
    kind:'同类器物',read:'南阳宗康墓出土过一辆铜鸠车，可以帮助理解牵拉的玩法。仅凭石刻，无法判断画中玩具的材质。',source:sourceA,time:11,cue:'看铜鸠车示意',link:'aq-shadow',more:'试着牵鸠车'},
  {id:'age',work:'aq',short:'铭文',title:'热闹的背后，写着什么？',
    files:['aq-inscription-stone.jpg','aq-inscription-official.jpg'],boxes:[[51,30,121,197],[35,30,113,184]],
    see:'右起第二列，开头八个字是“年甫五岁，去离世荣”。许阿瞿离世时，才五岁。',
    kind:'铭文释读',read:'左侧六列铭文留下了家人的悼念。再看画里的玩具和百戏，那些欢声里也有家人想留住的日常。',source:sourceA,time:32,cue:'听百戏落幕',link:'aq-inscription',more:'对读“年甫五岁”'}
];
// Small guides within each independently selected crop (percent units).
const hints={
 sword:[[46,16,34,12,20],[47,24,35,12,20]],
 guard:[[18.5,53,25,75,17],[17,54,26,74,17]],
 dance:[[33,17,30,22,-15],[31,15,30,22,-15]],
 name:[[74,36,13,44,0],[76,37,13,46,0]],
 cart:[[66,77,22,22,10],[67,76,21,22,10]],
 age:[[63,47,22,89,0],[63,47,22,89,0]]
};
const root = document.createElement('dialog');
root.className = 'traces';
root.setAttribute('aria-labelledby','read-title');
root.innerHTML = `<div class="path-sheet">
 <div class="path-head">
  <span class="path-brand">石上有汉<span>循迹读画</span></span>
  <button class="path-close" type="button" aria-label="退出读画" autofocus>返回展览　×</button>
 </div>
 <nav class="path-index" aria-label="读画线索"></nav>
 <div class="path-caption" aria-live="polite" aria-atomic="true">
  <div><div class="path-meta"></div><h2 id="read-title"></h2></div>
  <div class="path-modes"><button class="show-hint" aria-pressed="true" type="button">藏起标记</button><button class="show-whole" type="button" aria-pressed="false">看全幅位置</button></div>
 </div>
 <div class="path-gallery"></div>
 <div class="path-writing">
  <div><h3>看画</h3><p class="path-see"></p></div>
  <div><h3 class="path-kind"></h3><p class="path-read"></p><a class="path-source" target="_blank" rel="noopener noreferrer"></a></div>
 </div>
 <div class="path-actions">
  <div class="path-links"><a class="path-more"></a><button type="button" class="path-play"></button></div>
  <div class="path-turn"><button type="button" class="path-prev">← 上一处</button><button type="button" class="path-next"></button></div>
 </div>
 <div class="path-evidence"><details class="path-record"><summary>图像出处与标注数据</summary><section></section></details><a class="path-twin" href="#compare-swords">两幅画里的剑 ↗</a></div>
 </div>`;
document.body.append(root);
const $=s=>root.querySelector(s);
let pos=0, wide=false, origin='', previous, fromUser=false;
let download;
const heading=$('.path-index');
records.forEach((r,i)=>{
  const a=document.createElement('a');
  a.href='#read-'+r.id;
  a.innerHTML='<span>0'+(i+1)+'</span>'+r.short;
  heading.append(a);
});
function setStep(i){
  if(!root.open) return;
  history.replaceState(history.state,'','#read-'+records[i].id);
  display(i);
}
function draw(){
  const r=records[pos],w=works[r.work];
  const dual=$('.path-gallery');
  dual.classList.toggle('wide',wide);
  $('.show-hint').disabled=wide;
  dual.classList.toggle('is-vertical', r.id==='age');
  $('.show-whole').textContent=wide?'回到局部':(r.files?'看完整铭文':'看全幅位置');
  $('.show-whole').setAttribute('aria-pressed',String(wide));
  const [,,a,b]=r.boxes[0];
  dual.style.setProperty('--ratio', a/b);
  dual.replaceChildren();
  const imgs=(r.files||w.files);
  imgs.forEach((file,n)=>{
    const box=r.boxes[n], fig=document.createElement('figure'), tag=n?'拓片':'原石照片';
    const panel=document.createElement('div');
    panel.className='path-panel';
    const img=new Image();
    img.alt=w.name+' · '+tag+' · '+(wide?'标出'+r.short+'的全图':r.short+'局部');
    const caption=document.createElement('figcaption');
    caption.textContent=tag;
    const frame=document.createElement('div');
    frame.className='path-frame';
    const rect=document.createElement('span');
    img.onload=()=>{
      const iw=img.naturalWidth,ih=img.naturalHeight;
      if(wide){
        frame.style.aspectRatio=iw+'/'+ih;
        frame.style.setProperty('--image-ratio', iw/ih);
        rect.style.cssText='left:'+box[0]*100/iw+'%;top:'+box[1]*100/ih+'%;width:'+box[2]*100/iw+'%;height:'+box[3]*100/ih+'%';
        frame.append(rect);
      }else{
        frame.style.aspectRatio=box[2]+'/'+box[3];
        frame.style.setProperty('--image-ratio',box[2]/box[3]);
        const [cx,cy,ww,hh,angle]=hints[r.id][n];
        const mark=document.createElement('i');
        mark.className='path-mark';
        mark.style.cssText='left:'+cx+'%;top:'+cy+'%;width:'+ww+'%;height:'+hh+'%;transform:translate(-50%,-50%) rotate('+angle+'deg)';
        frame.append(mark);
        img.style.cssText='left:'+(-box[0]*100/box[2])+'%;top:'+(-box[1]*100/box[3])+'%;width:'+iw*100/box[2]+'%;height:auto';
      }
    };
    img.src='./media/'+file;
    frame.append(img);
    panel.append(frame);
    fig.append(panel,caption);
    dual.append(fig);
  });
}
function display(i){
  pos=i;wide=false;
  const r=records[i],w=works[r.work], files=r.files||w.files;
  [...heading.children].forEach((a,j)=>j===i?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'));
  $('.path-meta').textContent='南阳市汉画馆藏　/　'+w.name;
  $('#read-title').textContent=r.title;
  $('.path-see').textContent=r.see;
  $('.path-kind').textContent=r.kind;
  $('.path-read').textContent=r.read;
  $('.path-source').href=r.source[1];
  $('.path-source').textContent=r.source[0]+' ↗';
  $('.path-play').textContent='▷ '+r.cue+'　0:'+String(Math.floor(r.time)).padStart(2,'0');
  $('.path-more').textContent=r.more+' ↗';
  $('.path-more').href='#'+r.link;
  $('.path-prev').disabled=i===0;
  $('.path-next').textContent=i===records.length-1?'回到展览 ↑':'下一处 · '+records[i+1].short+' →';
  $('.path-record').open=false;
  $('.path-twin').hidden=!['sword','guard','dance'].includes(r.id);
  const note=$('.path-record section');
  note.innerHTML='<p>原石照片取自 '+w.by[0]+'，拓片取自'+w.by[1]+'。两张图分别人工选区，仅作内容对照。框线表示选区范围，不能用于测量器物尺寸。</p>';
  if(i===1) note.innerHTML+='<p>人物位置采用<a href="'+research+'" target="_blank" rel="noopener noreferrer">徐潮海、季伟的释读</a>。短片和皮影戏中的动作、色彩为创作演绎。</p>';
  const code=document.createElement('a');
  code.download='nanyang-han-'+r.id+'.json';
  if(download) URL.revokeObjectURL(download);
  const data={id:r.id,work:w.name,collection:'南阳市汉画馆',title:r.title,observation:r.see,interpretation:r.read,reference:r.source[1],
    regions:files.map((name,j)=>({type:j?'拓片':'原石照片',credit:w.by[j],image:'media/'+name,xywh_px:r.boxes[j]})),
    coordinateSystem:'原图左上角为原点，水平向右、垂直向下，单位为像素。依次为左、上、宽、高。',annotation:'人工选区',
    scene:{video:r.work==='aq'?'media/aq-gallery.mp4':'media/hongmen-gallery.mp4',seconds:r.time,kind:'短片演绎'}};
  code.href=download=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  code.textContent='下载本处图像坐标与释读（JSON）';
  note.append(code);
  draw();
  if(!root.open){
    document.dispatchEvent(new CustomEvent('exhibitplay',{detail:root}));
    previous=document.activeElement;
    document.querySelectorAll('video').forEach(video=>video.pause());
    document.querySelectorAll('.shadow-play[open]').forEach(s=>{if(s.querySelector('[data-play]')?.textContent==='暂停')s.querySelector('[data-play]').click()});
    root.showModal();
    document.documentElement.classList.add('reading-trace');
  }
  root.scrollTop=0;
  if (document.activeElement===document.body || document.activeElement?.disabled) $('.path-close').focus({preventScroll:true});
}
function close(){
  if(!root.open)return;
  root.close();
  document.documentElement.classList.remove('reading-trace');
  if(previous?.isConnected) previous.focus({preventScroll:true});
}
function leave(){
  close();
  if(fromUser)history.back();
  else history.replaceState(null,'',location.pathname+location.search+origin);
  fromUser=false;
}
function navigate(){
  const idx=records.findIndex(r=>location.hash==='#read-'+r.id);
  if(idx<0){close();origin=location.hash;fromUser=false;return}
  display(idx);
}
root.addEventListener('cancel',e=>{e.preventDefault();leave()});
root.addEventListener('click',e=>{if(e.target===root)leave()});
$('.path-close').onclick=leave;
$('.show-hint').onclick=()=>{
  const hidden=root.classList.toggle('no-hint');
  $('.show-hint').textContent=hidden?'显示标记':'藏起标记';
  $('.show-hint').setAttribute('aria-pressed',String(!hidden));
};
$('.show-whole').onclick=()=>{wide=!wide;draw()};
$('.path-prev').onclick=()=>{if(pos)setStep(pos-1)};
$('.path-next').onclick=()=>{
  if(pos<records.length-1)setStep(pos+1);
  else {close();location.hash='home';window.scrollTo({top:0,behavior:'instant'})}
};
root.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  const d=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
  if(d && records[pos+d]){e.preventDefault();setStep(pos+d)}
});
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#read-"]');
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.defaultPrevented)return;
  const i=records.findIndex(r=>'#read-'+r.id===a.hash);
  if(i<0)return;
  e.preventDefault();
  if(root.open)setStep(i);
  else{
    origin=location.hash;
    fromUser=true;
    history.pushState(null,'',a.hash);
    display(i);
  }
});
function goto(id){
  close();fromUser=false;
  const el=document.getElementById(id);
  if(el.matches('details')) el.open=true;
  history.pushState(null,'','#'+id);
  origin=location.hash;
  el.scrollIntoView({behavior:'instant',block:'start'});
  return el;
}
function playAct(stage,index){
  let count=0;
  const ready=()=>{
    const b=stage.querySelector('[data-act="'+index+'"]');
    if(!stage.open || count++>140)return;
    if(stage.querySelector('input[type=range]')?.oninput && b) {
      b.click();
      const play=stage.querySelector('[data-play]');
      if(play?.getAttribute('aria-pressed')==='false'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play.click();
    }
    else setTimeout(ready,60);
  };ready();
}
$('.path-twin').onclick=e=>{
  e.preventDefault();
  const duet=goto('compare-swords');
  duet.querySelector('[data-duet="ink"]').click();
};
$('.path-more').onclick=e=>{
  e.preventDefault();
  const r=records[pos], target=goto(r.link);
  if(r.link.endsWith('-shadow')) playAct(target,r.id==='guard'?2:r.id==='dance'?1:0);
  if(r.id==='age')window.dispatchEvent(new CustomEvent('read-inscription',{detail:'age'}));
};
$('.path-play').onclick=()=>{
  const r=records[pos],film=goto(r.work+'-film');
  const btn=film.querySelector('[data-seek="'+r.time+'"],[data-time="'+r.time+'"]');
  btn?.click();
  requestAnimationFrame(()=>film.scrollIntoView({block:'start',behavior:'instant'}));
};
// Return from a film scene to the matching photo and rubbing, without seeking the movie.
for (const film of document.querySelectorAll('details.film')){
  const video=film.querySelector('video');
  const link=document.createElement('a');
  link.className='revisit';
  function match(){
    const t=video.currentTime;
    const id=film.id==='feast-film'?(t>=18&&t<29?'guard':'sword'):
      (t>=32?'age':t>=21?'dance':t>=11?'cart':'name');
    link.href='#read-'+id;
    link.textContent='回看原石与拓片 · '+records.find(r=>r.id===id).short+' ↗';
  }
  match();video.addEventListener('timeupdate',match);
  film.querySelector('.film-chapters').after(link);
}
// One exhibition question, two labelled regions, one shared clock.
// The clock connects artistic interpretations only, never the historical dates.
function setupDuet() {
  const pair=document.getElementById('compare-swords');
  const tabs=[...pair.querySelectorAll('[data-duet]')];
  const panels=[...pair.querySelectorAll('.duet-view')];
  const art=panels.map(p=>p.querySelector('canvas'));
  const scrub=pair.querySelector('.duet-scrub');
  const [toggle,range,stamp]=scrub.children;
  const note=pair.querySelector('.duet-origin');
  const clues=['sword','dance'].map(id=>records.find(r=>r.id===id));
  let mode='ink', painter=null, load=null, time=0, playing=false, raf=0, last=0, initialized=false;
  const image=async src=>{
    const img=new Image();
    img.src='./media/'+src;
    await img.decode();
    return img;
  };
  const loadScenes=()=>Promise.all([import('./scenes.js?v=curtain-1'),image('puppets-feast.webp'),image('puppets-aq.webp')])
    .then(([module,feast,aq])=>{
      const ctx=art.map(el=>el.getContext('2d'));
      return t=>{
        // Crop the stage to the gesture. The performers remain in the original coordinate system.
        const moments=[
          {key:'feast',sheet:feast,act:t<3?1:2,t:t<3?t+7:t-3,time:t+15,x:197,y:119,w:536},
          {key:'aq',sheet:aq,act:1,t,time:t+10,x:27,y:89,w:596}
        ];
        moments.forEach((m,n)=>{
          const c=ctx[n],zoom=960/m.w;
          c.setTransform(zoom,0,0,zoom,-zoom*m.x,-zoom*m.y);
          module.drawScene(c,{...m,rubbing:null,progress:m.t/10,target:null,reduced:false});
        });
      };
    });
  function paint() {
    if(!painter)return;
    painter(time);
    stamp.textContent=time.toFixed(1)+' / 6 秒';
    range.value=time;
    range.setAttribute('aria-valuetext','第 '+time.toFixed(1)+' 秒');
  }
  function stop(){
    cancelAnimationFrame(raf);
    playing=false;
    toggle.textContent=time>=6?'再看一次':time===0?'同步播放':'继续播放';
  }
  function frame(now){
    if(!playing)return;
    if(!last)last=now;
    if(now-last>=32){
      time=Math.min(6,time+Math.min(120,now-last)/1000);
      last=now;
      paint();
    }
    if(time<6)raf=requestAnimationFrame(frame);else stop();
  }
  function play(){
    if(playing||!painter||!pair.open||mode!=='act'||document.hidden)return;
    document.dispatchEvent(new CustomEvent('exhibitplay',{detail:pair}));
    if(time>=6)time=0;
    playing=true;toggle.textContent='暂停';
    last=0;raf=requestAnimationFrame(frame);
  }
  async function show(which,requested=false){
    stop();mode=which;
    const action=mode==='act', n=mode==='ink'?1:0;
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.duet===mode)));
    if(action){
      note.textContent='正在准备两场皮影…';
      try{
        load ||= loadScenes();
        painter=await load;
      }catch{
        load=null;
        if(mode===which){
          show('ink');
          note.textContent='影偶暂时未载入，正在显示拓片。点“皮影演绎”可重试。';
        }
        return;
      }
      if(mode!==which)return;
    }
    scrub.hidden=!action;
    pair.classList.toggle('duet-playing',action);
    panels.forEach((panel,i)=>{
      const [img,mark,c]=panel.children;
      c.hidden=!action;img.hidden=mark.hidden=action;
      if(action)return;
      const r=clues[i];
      const [left,top,w,h]=r.boxes[n];
      const [cx,cy,ww,hh,angle]=hints[r.id][n];
      // Fit the two native crops into a 2:1 aperture, keeping each indicator on its source.
      const width=Math.max(w,h*2), height=width/2;
      const x=Math.max(0,left-(width-w)/2),y=Math.max(0,top-(height-h)/2);
      const path=works[r.work].files[n];
      img.onload=()=>{
        if(mode!==which)return;
        img.style.cssText='width:'+img.naturalWidth*100/width+'%;height:auto;left:'+(-x*100/width)+'%;top:'+(-y*100/height)+'%';
        mark.style.cssText='left:'+((cx*w+100*(left-x))/width)+'%;top:'+((cy*h+100*(top-y))/height)+'%;width:'+ww*w/width+'%;height:'+hh*h/height+'%;transform:translate(-50%,-50%) rotate('+angle+'deg)';
      };
      img.src='./media/'+path;
      img.alt=works[r.work].name+(n?'拓片':'原石照片')+(i?'，艺人双手上方的剑和丸':'，舞者手中斜举的剑');
      if(img.complete&&img.naturalWidth)img.onload();
    });
    note.textContent=action?'拖动进度条，同时看项庄手中和艺人上方的剑。颜色、动作和节奏均为当代演绎。':
      n?'拓片出自南阳市汉画馆、河南博物院。金圈为导览标记。':'原石摄影与图像资料来自 Windmemories（CC BY-SA 4.0）及河南博物院。两图未按实物比例缩放。';
    if(action){
      paint();
      if(requested&&!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
    }
  }
  toggle.onclick=()=>playing?stop():play();
  range.oninput=()=>{time=Number(range.value);stop();paint()};
  for(const btn of tabs)btn.onclick=()=>show(btn.dataset.duet,true);
  pair.addEventListener('toggle',()=>{
    if(pair.open&&!initialized){initialized=true;show('ink')}
    if(!pair.open)stop();
  });
  if(pair.open){initialized=true;show('ink')}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  document.addEventListener('exhibitplay',e=>{if(e.detail!==pair)stop()});
  new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)stop()}).observe(pair.querySelector('.duet-plates'));
  pair.addEventListener('click',e=>{if(e.target.closest('a'))stop()});
}
setupDuet();

window.addEventListener('hashchange',navigate);
navigate();
})();
