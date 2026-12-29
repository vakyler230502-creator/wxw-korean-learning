'use strict';
(() => {
const {make,button,read,fold,state}=window.WXW;
const $=id=>document.getElementById(id);
const study=window.study;
const seen=i=>study.position(i.id);
const texts=new Map();
let lessons=[],filter='all',seq=0,view=null,lastY=0;
function path(i){return (i.demo?'sample/':'data/')+i.id}
function route(i){return '#bai/'+i.id}
function link(title,url,cls){const a=make('a',title,cls);a.href=url;return a}
function notice(t=''){$('status').textContent=t;$('status').hidden=!t}
// Keep the document in fullscreen when switching between the shelf and a lesson.
const screenToggle=(()=>{
 const page=document.documentElement;
 const enter=page.requestFullscreen||page.webkitRequestFullscreen;
 const exit=document.exitFullscreen||document.webkitExitFullscreen;
 if(!(document.fullscreenEnabled??document.webkitFullscreenEnabled)||!enter||!exit)return null;
 const control=button('',toggle);
 control.id='screen-toggle';
 control.innerHTML='<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/><path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/></svg>';
 const active=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
 let busy=false;
 function update(){
   const full=active();
   control.title=full?'Thoát toàn màn hình':'Toàn màn hình';
   control.setAttribute('aria-label',control.title);
   control.classList.toggle('expanded',full);
 }
 async function toggle(){
   if(busy)return;
   busy=true;
   try{
     if(active())await exit.call(document);
     else await enter.call(page);
   }catch{
     const msg=make('div','Trình duyệt chưa cho phép đổi chế độ toàn màn hình.','screen-note');
     msg.setAttribute('role','status');document.body.append(msg);
     setTimeout(()=>msg.remove(),3200);
   }finally{busy=false;update()}
 }
 document.addEventListener('fullscreenchange',update);
 document.addEventListener('webkitfullscreenchange',update);
 update();$('share').after(control);
 return control;
})();
const glyphs=Array.from('가나다라마바사아자차카타파하');
const fmt=n=>n.toLocaleString('vi');
let preview=null,jump=null,savedVersion=0;
const fetching=new Map();
async function lessonText(item){
 const key=path(item)+'.json'+(item.demo?'':'?v='+item.tag);
 if(texts.has(key))return texts.get(key);
 if(!fetching.has(key)){
   fetching.set(key,get(key).then(data=>{
     if(data.id!==item.id||data.tag!==item.tag||data.rows?.length!==item.count)throw Error('stale');
     texts.set(key,data);
     if(texts.size>3)texts.delete(texts.keys().next().value);
     return data;
   }).finally(()=>fetching.delete(key)));
 }
 return fetching.get(key);
}
function stopPreview(){
 if(!preview)return;
 const {audio,btn}=preview;preview=null;
 audio.pause();audio.removeAttribute('src');audio.load();
 btn.setAttribute('aria-pressed','false');btn.querySelector('span').textContent='Nghe thử';
}
async function sample(item,btn){
 const same=preview?.btn===btn;
 stopPreview();notice();if(same)return;
 const audio=new Audio();
 preview={audio,btn};
 const label=btn.querySelector('span');
 btn.setAttribute('aria-pressed','true');label.textContent='Đang tải';
 audio.onended=()=>{if(preview?.audio===audio)stopPreview()};
 try{
  const data=await lessonText(item);
  if(preview?.audio!==audio)return;
  const n=data.rows.findIndex(r=>Number.isSafeInteger(r[2]));
  if(n<0)throw Error('empty');
  const source=path(item)+'-'+data.rows[n][2]+'.json'+(item.demo?'':'?v='+item.tag);
  const clip=(await get(source))[n];
  if(preview?.audio!==audio)return;
  if(typeof clip!=='string'||!/^data:audio\/(wav|x-wav|mpeg|mp3|ogg|mp4|webm);base64,/.test(clip))throw Error('audio');
  audio.src=clip;label.textContent='Dừng';await audio.play();
 }catch{
  if(preview?.audio===audio){stopPreview();notice('Chưa nghe thử được. Kiểm tra kết nối hoặc mở bài để nghe từng câu.')}
 }
}
function tile(item,number){
 const box=$('tile').content.firstElementChild.cloneNode(true),sel=s=>box.querySelector(s);
 const index=lessons.indexOf(item),pos=seen(item);
 box.dataset.tone=String(index%4);
 sel('.number').textContent=item.demo?'Bài mẫu':'Bài '+String(number+1).padStart(2,'0');
 sel('.emblem span').textContent=glyphs[index%glyphs.length];
 const title=sel('.lesson-title'),learn=sel('.learn'),download=sel('.download');
 title.textContent=item.title;
 title.href=learn.href=route(item);
 download.hidden=true;download.removeAttribute('href');download.tabIndex=-1;
 sel('.figures b').textContent=fmt(item.count)+' câu';
 sel('.figures span:last-child b').textContent=fmt(item.audio)+' bản ghi';
 const like=sel('.like');
 function liked(){
   const on=study.favorite(item.id);
   like.setAttribute('aria-pressed',String(on));
   like.title=on?'Bỏ yêu thích':'Thêm vào yêu thích';
   like.setAttribute('aria-label',like.title+' · '+item.title);
 }
 liked();
 like.onclick=()=>{
   study.setFavorite(item.id,!study.favorite(item.id));liked();
   if(filter==='favorites')render();
 };
 if(pos){
   const current=Math.min(item.count,pos.index+1),bar=sel('progress');
   bar.max=item.count;bar.value=current;bar.setAttribute('aria-label','Vị trí đang học');
   sel('.progress span').textContent='Câu '+fmt(current)+' / '+fmt(item.count);
   sel('.progress').hidden=false;sel('.learn span').textContent='Học tiếp';
 }
 const listen=sel('.listen-button');
 listen.hidden=!item.audio;listen.onclick=()=>sample(item,listen);
 listen.setAttribute('aria-pressed','false');listen.title='Nghe thử · '+item.title;
 return box;
}
function filterSaved(){
 const q=fold($('findSave').value.trim());
 let any=false;
 for(const block of $('savedList').querySelectorAll('section')){
  let visible=false;
  for(const b of block.querySelectorAll('button')){
    b.hidden=!!q&&!fold(b.textContent).includes(q);
    if(!b.hidden)visible=true;
  }
  block.hidden=!visible;if(visible)any=true;
 }
 $('saveEmpty').hidden=any;
 $('saveEmpty').textContent=q?'Không tìm thấy câu phù hợp.':'Nhấn ☆ bên cạnh một câu trong bài để lưu vào đây.';
}
async function saved(){
 stopPreview();
 const version=++savedVersion,list=$('savedList');
 $('findSave').value='';list.replaceChildren();
 $('saveEmpty').hidden=true;$('saveInfo').textContent='Đang mở câu đã lưu…';
 $('saved').showModal();
 let failed=0;
 for(const item of lessons){
  const indices=study.starred(item.id).filter(n=>Number.isInteger(n)&&n>=0&&n<item.count).sort((a,b)=>a-b);
  if(!indices.length)continue;
  if(savedVersion!==version||!$('saved').open)return;
  let data;
  try{data=await lessonText(item)}catch{failed++;continue}
  if(savedVersion!==version||!$('saved').open)return;
  const block=make('section');block.append(make('h3',item.title));
  for(const n of indices){
   const row=data.rows[n],k=make('strong',row[0]);k.lang='ko';
   const b=button('',()=>{
     $('saved').close();jump={id:item.id,n};
     location.hash=route(item);
   },'saved-line');
   b.append(make('small',fmt(n+1)),k,make('span',row[1]));block.append(b);
  }
  list.append(block);filterSaved();
 }
 if(version!==savedVersion)return;
 filterSaved();
 $('saveInfo').textContent=failed?'Chưa tải được '+failed+' bài. Kiểm tra kết nối rồi mở lại.':'';
 if(failed)$('saveEmpty').hidden=true;
}
$('review').onclick=saved;
$('findSave').oninput=filterSaved;
$('saved').querySelector('.close').onclick=()=>$('saved').close();
$('saved').onclose=()=>{savedVersion++;$('savedList').replaceChildren()};
$('toLibrary').onclick=()=>{$('search').value='';$('all').click();$('books').scrollIntoView()};
window.addEventListener('pagehide',stopPreview);

const openedGroups=new Map(),byTitle=new Intl.Collator('vi',{numeric:true,sensitivity:'base'});
const folderName=i=>typeof i.group==='string'?i.group.trim().normalize('NFC').slice(0,80):'';
function ordered(list){
 const groups=new Map(),plain=[];
 for(const i of list){
   const name=folderName(i);
   if(!name){plain.push(i);continue}
   if(!groups.has(name))groups.set(name,[]);
   groups.get(name).push(i);
 }
 return [...Array.from(groups.values(),part=>part.sort((a,b)=>byTitle.compare(a.title,b.title))).flat(),...plain];
}
function groupCards(matches,all,draw,q,recent){
 if(recent)return matches.map(i=>draw(i,all.indexOf(i),false));
 const result=[],groups=new Map(),plain=[];
 for(const i of matches){
   const name=folderName(i);
   if(!name){plain.push(i);continue}
   if(!groups.has(name))groups.set(name,[]);
   groups.get(name).push(i);
 }
 for(const [name,rows] of groups){
   const section=make('details','','lesson-group'),head=make('summary'),text=make('span','','folder-copy');
   const art=make('span','','folder-icon');
   art.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm0 4h18"/></svg>';
   const count=rows.reduce((n,i)=>n+i.count,0).toLocaleString('vi-VN');
   text.append(make('strong',name),make('small',rows.length+' bài học · '+count+' câu'));
   const toggle=make('span','','folder-toggle');
   toggle.append(make('span','Mở nhóm','expand'),make('span','Thu gọn','collapse'));
   head.append(art,text,toggle);
   const inner=make('div','','group-lessons'),members=all.filter(i=>folderName(i)===name);
   section.open=!!q||(openedGroups.get(name)??(groups.size===1&&plain.length===0));
   section.append(head,inner);
   function fill(){
     if(section.open&&!inner.childElementCount)inner.replaceChildren(...rows.map(i=>draw(i,members.indexOf(i),true)));
   }
   fill();
   head.addEventListener('click',()=>{if(!q)openedGroups.set(name,!section.open)});
   section.ontoggle=fill;
   result.push(section);
 }
 return result.concat(plain.map(i=>draw(i,all.indexOf(i),false)));
}

function render(){
  if(!view)stopPreview();
  const q=fold($('search').value.trim());
  const recent=lessons.filter(seen).sort((a,b)=>seen(b).at-seen(a).at);
  const items=(filter==='recent'?recent:lessons).filter(i=>(filter!=='favorites'||study.favorite(i.id))&&(filter!=='hasAudio'||i.audio)&&fold(i.title+' '+(i.topic||'')+' '+folderName(i)).includes(q));
  const first=recent[0]||lessons[0];
  $('count-total').textContent=lessons.length;
  $('count-active').textContent=recent.length;
  $('count-audio').textContent=lessons.reduce((sum,i)=>sum+i.audio,0).toLocaleString('vi');
  $('count-stars').textContent=lessons.reduce((sum,i)=>sum+study.starred(i.id).length,0).toLocaleString('vi');
  $('subtitle').textContent=recent.length?'Đang học · '+first.title+' · Câu '+(seen(first).index+1):'Luyện nghe, đọc và ôn tập với '+lessons.reduce((sum,i)=>sum+i.count,0).toLocaleString('vi')+' câu Hàn – Việt.';
  $('resume').hidden=!first;
  if(first){$('resume').href=route(first);$('resume').querySelector('span').textContent=recent.length?'Tiếp tục học':'Bắt đầu học'}
  $('shelf').replaceChildren(...groupCards(items,lessons,tile,q,filter==='recent'));
  if(!items.length)$('shelf').append(make('p',q?'Không có bài phù hợp. Thử từ khóa khác.':filter==='favorites'?'Bấm trái tim trên bài học để lưu vào đây.':filter==='hasAudio'?'Chưa có bài nào có âm thanh.':'Bài đã mở sẽ xuất hiện ở đây.','empty'));
}
async function get(url){
  // The publisher keeps a single public catalogue and audio store on Pages.
  const source=['https://ys20phgg.web.app','https://wxwshaco.web.app'].includes(location.origin) && (url.startsWith('data/')||url.startsWith('library.json?'))
      ? 'https://vakyler230502-creator.github.io/wxw-korean-learning/'+url : url;
  const r=await fetch(source,{cache:url.startsWith('data/')?'default':'no-store',credentials:'omit'});
  if(!r.ok)throw Error('HTTP '+r.status);
  return r.json();
}
function valid(i){
 return typeof i?.title==='string' && typeof i.id==='string' && Number.isSafeInteger(i.count) && i.count>0 &&
  (i.demo?['coffee','travel','routine'].includes(i.id):/^[a-f0-9]{24}$/.test(i.id)&&/^wxw-\d{8}-\d{6}-[0-9a-f]{8}$/.test(i.tag));
}
async function browse(){
 stopPreview();if($("saved").open)$("saved").close();
 const id=location.hash.slice(5);
 if(view && view.id===id)return;
 const ticket=++seq;
 if(view){const old=view;view=null;old.closing=true;document.querySelector('.readtools button')?.click()}
 if(!location.hash){render();window.scrollTo(0,lastY);return}
 const item=lessons.find(i=>route(i)===location.hash);
 if(!item){notice('Chưa có bài này trong thư viện. Hãy bấm Cập nhật để thử lại.');return}
 notice('Đang mở bài…');
 try{
   const base=path(item),suffix=item.demo?'':'?v='+item.tag;

   const data=await lessonText(item);
   if(ticket!==seq)return;
   if(data.id!==item.id||data.tag!==item.tag||data.rows.length!==item.count)throw Error('stale');
   if(jump?.id===id){study.mark(id,jump.n);jump=null}
   let block,pending;
   async function sound(part,index){
     if(block!==part||!pending){
       block=part;pending=get(base+'-'+part+'.json'+suffix);
     }
     const request=pending;
     try{return (await request)[index]}catch(e){if(pending===request)pending=null;throw e}
   }
   const rows=data.rows.map(([ko,vi,part,heading,who],i)=>[ko,vi,Number.isSafeInteger(part)?()=>sound(part,i):'',heading,who]);
   lastY=window.scrollY;
   const active={id};view=active;
   notice();$('library').hidden=true;window.scrollTo(0,0);
   document.title=item.title+' · WXW';
   read(item,rows,{scope:'web/',leave:()=>{
     if(screenToggle)$('share').after(screenToggle);
     view=null;$('library').hidden=false;document.title='WXW Yasuo · Thư viện bài học';
     if(!active.closing){history.replaceState(null,'',location.pathname+location.search);render();window.scrollTo(0,lastY);refreshCopy()}
   }});
   if(screenToggle)$('wxw-lesson-tools').append(screenToggle);
 }catch(err){view=null;$('reader').hidden=true;$('library').hidden=false;notice('Chưa mở được bài. Hãy thử cập nhật rồi mở lại.')}
}
const webBuild=396;
async function refreshCopy(){
  const data=await window.WXW.loadCopy();
  if(!data || data.webBuild<=webBuild || document.hidden || location.search || location.hash ||
     view || $('search').value || filter!=='all' || document.querySelector('dialog[open]') ||
     $('library').hidden || document.activeElement?.matches('input,textarea'))return;
  // Never interrupt a lesson, a sign-in or an account pairing. At most
  // one refresh per build if Pages is still propagating the new files.
  try{
    const key='wxw-auto-refresh';
    if(sessionStorage.getItem(key)===String(data.webBuild))return;
    sessionStorage.setItem(key,String(data.webBuild));
    location.reload();
  }catch{}
}
window.addEventListener('focus',()=>{if(!view)refreshCopy()});

async function load(){
  refreshCopy();
  $('refresh').disabled=true;
  try{
    const data=await get('library.json?m='+Math.floor(Date.now()/30000));
    const listed=data.lessons.filter(valid);
    if(!listed.length)listed.push(...(await get('sample/list.json')).filter(valid));
    if(!listed.length)throw Error('empty');
    await study.start(listed);
    lessons=ordered(listed);
    $('collection').textContent=data.name||'Tiếng Hàn cùng WXW';
    notice();render();if(!view && location.hash)await browse();
  }catch{notice('Chưa kết nối được thư viện. Kiểm tra mạng rồi bấm Cập nhật.')}
  finally{$('refresh').disabled=false}
}
$('share').onclick=async()=>{
 const url='https://ys20phgg.web.app/';
 try{await navigator.clipboard.writeText(url);$('share').classList.add('copied');$('share').setAttribute('aria-label','Đã sao chép');$('share').querySelector('span').textContent='Đã sao chép';
 setTimeout(()=>{$('share').classList.remove('copied');$('share').setAttribute('aria-label','Chia sẻ thư viện');$('share').querySelector('span').textContent='Chia sẻ'},2200)}
 catch{prompt('Sao chép liên kết trang học',url)}
};
const reset=button('Hỏi lại trước khi gửi ChatGPT',()=>{state('chatNotice',false);reset.hidden=true});
$('ok').before(reset,' ');
$('privacy').onclick=$('guide').onclick=()=>{stopPreview();reset.hidden=!state('chatNotice');$('about').showModal()};
$('ok').onclick=()=>$('about').close();
$('refresh').onclick=load;
$('search').oninput=render;
for(const k of ['all','recent','favorites','hasAudio'])$(k).onclick=()=>{
  filter=k;for(const t of document.querySelectorAll('.tabs button'))t.setAttribute('aria-pressed',String(t.id===k));render()
};
document.addEventListener('wxw-study-update',e=>{if(e.detail?.account&&$('saved').open)$('saved').close();if(!view&&lessons.length)render()});
window.addEventListener('hashchange',browse);
let loginIntroShown=false;
function maybePromptLogin(){
  const info=study.info();
  if(loginIntroShown||!info.ready||info.signed||document.hidden||location.hash)return;
  loginIntroShown=true;
  setTimeout(()=>{
    const now=study.info();
    if(!now.signed&&!document.querySelector('dialog[open]'))$('account').click();
  },80);
}
document.addEventListener('wxw-sync-status',()=>{
  const info=study.info();$('account-name').hidden=!info.signed;
  maybePromptLogin();
});
if('scrollRestoration' in history)history.scrollRestoration='manual';
setInterval(()=>{if(!document.hidden&&!view&&!$('refresh').disabled&&!document.querySelector('dialog[open]')&&!preview)load()},120000);
load();
})();


if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
