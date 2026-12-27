'use strict';
(() => {
const {make,button,read,fold,state}=window.WXW;
const $=id=>document.getElementById(id);
const releases='https://github.com/vakyler230502-creator/wxw-korean-learning/releases/download/';
const study=window.study;
const seen=i=>study.position(i.id);
const icons=[
 '<path fill="white" d="M24 41h69l-4 36q-4 17-20 17H48Q30 93 28 75Z"/><path fill="none" d="M93 48q39-4 23 20-8 10-23 10M38 28q-7-6 0-11M54 28q-8-8 1-17M71 28q-7-5-1-11M14 96h90"/><ellipse fill="#ad7554" cx="59" cy="42" rx="34" ry="6"/><path fill="#8bd8bb" d="M48 63q-6-6 1-9 5-3 9 4 4-7 9-4 7 3 1 9L58 72Z"/>',
 '<path fill="#fff9ec" d="M32 81V35Q32 22 45 21Q69 18 95 21Q107 23 107 35V81Q107 88 98 88H41Q32 88 32 81Z"/><path fill="#ebb079" d="M32 65H107V80Q107 87 99 88H41Q32 88 32 80Z"/><path fill="#d0e6e8" d="M42 35H97V57H42Z"/><path fill="none" d="M69 35V57M58 28H81M48 89l-13 14M91 89l13 14M44 96H94"/><circle fill="white" cx="48" cy="75" r="5"/><circle fill="white" cx="91" cy="75" r="5"/>',
 '<path fill="#f9f9ff" d="M22 38Q52 30 69 48Q86 30 116 38V92Q86 85 69 99Q51 86 22 92Z"/><path d="M69 48V99M34 51Q48 49 57 56M34 64Q48 62 57 69M34 77Q48 75 57 82M82 55Q93 49 104 51M82 68Q93 62 104 64M82 81Q93 75 104 77" fill="none"/><path d="M69 8l4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" fill="#ffd580"/>'
];
const texts=new Map();
let lessons=[],filter='all',seq=0,view=null,lastY=0;
function path(i){return (i.demo?'sample/':'data/')+i.id}
function route(i){return '#bai/'+i.id}
function href(i){return i.demo?path(i)+'.html':releases+i.tag+'/wxw-'+i.id+'.html'}
function link(title,url,cls){const a=make('a',title,cls);a.href=url;return a}
function save(item){
  const a=link('Tải HTML',href(item));a.download=item.id+'.html';document.body.append(a);a.click();a.remove();
}
function notice(t=''){$('status').textContent=t;$('status').hidden=!t}
function tile(i,n,grouped){
  const box=make('article','','card'),idx=i.demo?['coffee','travel','routine'].indexOf(i.id):n%3;
  const cover=make('div','','cover t'+idx);
  const image=document.createElementNS('http://www.w3.org/2000/svg','svg');
  image.setAttribute('viewBox','0 0 138 114');image.setAttribute('aria-hidden','true');
  // All drawing paths are bundled constants, never lesson data.
  image.innerHTML='<g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3">'+icons[i.demo?idx:[2,1,0][idx]]+'</g>';
  const star=button(study.favorite(i.id)?'★':'☆',()=>{
    study.setFavorite(i.id,!study.favorite(i.id));render();
  },'star');
  star.setAttribute('aria-label','Yêu thích '+i.title);star.setAttribute('aria-pressed',String(study.favorite(i.id)));
  cover.append(image,make('span',i.demo?'BÀI MẪU':'BÀI '+String(n+1).padStart(2,'0'),'type'),make('span',i.demo?['카페','지하철','하루'][idx] :['한국어','문법','어휘'][idx],'ko'),star);
  const h=make('h2');h.append(link(i.title,route(i)));
  const resume=seen(i);
  const sub=[i.count.toLocaleString('vi')+' câu',i.audio?i.audio.toLocaleString('vi')+' có âm thanh':'Hàn – Việt'];
  if(resume)sub.push('Câu '+Math.min(i.count,resume.index+1));
  box.append(cover,h,make('p',sub.join('  ·  ')));
  if(resume){const bar=make('progress');bar.max=i.count;bar.value=Math.min(i.count,resume.index+1);bar.setAttribute('aria-label','Tiến độ');box.append(bar)}
  const bottom=make('div','','card-footer'),a=link('↓ Tải HTML',href(i),'download');a.download=i.id+'.html';
  bottom.append(link(resume?'Tiếp tục →':'Học ngay →',route(i),'primary'),a);
  box.append(bottom);
  if(grouped){
    const text=make('div','','group-lesson-label');
    text.append(h,box.querySelector('p'));
    if(resume)text.append(box.querySelector('progress'));
    box.className='group-row';
    box.replaceChildren(make('span',String(n+1).padStart(2,'0'),'group-order'),text,star,bottom);
  }
  return box;
}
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
  const q=fold($('search').value.trim());
  const recent=lessons.filter(seen).sort((a,b)=>seen(b).at-seen(a).at);
  const items=(filter==='recent'?recent:lessons).filter(i=>(filter!=='favorites'||study.favorite(i.id))&&fold(i.title+' '+(i.topic||'')+' '+folderName(i)).includes(q));
  const first=recent[0]||lessons[0];
  $('count-total').textContent=lessons.length;
  $('count-active').textContent=recent.length;
  $('count-audio').textContent=lessons.reduce((sum,i)=>sum+i.audio,0).toLocaleString('vi');
  $('count-stars').textContent=lessons.reduce((sum,i)=>sum+study.starred(i.id).length,0).toLocaleString('vi');
  $('subtitle').textContent=recent.length?'Đang học · '+first.title+' · Câu '+(seen(first).index+1):'Đọc song ngữ, luyện nghe và lưu lại những câu bạn thích.';
  $('resume').hidden=!first;
  if(first){$('resume').href=route(first);$('resume').textContent=recent.length?'Tiếp tục học →':'Bắt đầu học →'}
  $('shelf').replaceChildren(...groupCards(items,lessons,tile,q,filter==='recent'));
  if(!items.length)$('shelf').append(make('p',q?'Không có bài phù hợp. Thử từ khóa khác.':filter==='favorites'?'Bấm ☆ trên một bài để lưu vào đây.':'Bài đã mở sẽ xuất hiện ở đây.','empty'));
}
async function get(url){
  // The publisher keeps a single public catalogue and audio store on Pages.
  const source=location.origin==='https://wxwshaco.web.app' && (url.startsWith('data/')||url.startsWith('library.json?'))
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
   const source=base+'.json'+suffix;
   const data=texts.get(source)||await get(source);
   if(ticket!==seq)return;
   if(data.id!==item.id||data.tag!==item.tag||data.rows.length!==item.count)throw Error('stale');
   texts.set(source,data);if(texts.size>3)texts.delete(texts.keys().next().value);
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
   read(item,rows,{scope:'web/',download:()=>save(item),leave:()=>{
     view=null;$('library').hidden=false;document.title='WXW Shaco · Thư viện bài học';
     if(!active.closing){history.replaceState(null,'',location.pathname+location.search);render();window.scrollTo(0,lastY);refreshCopy()}
   }});
 }catch(err){view=null;$('reader').hidden=true;$('library').hidden=false;notice('Chưa mở được bài. Hãy thử cập nhật hoặc tải bản HTML bên dưới.')}
}
const webBuild=374;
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
 const url='https://wxwshaco.web.app/';
 try{await navigator.clipboard.writeText(url);$('share').querySelector('span').textContent='Đã sao chép';
 setTimeout(()=>$('share').querySelector('span').textContent='Chia sẻ',2200)}
 catch{prompt('Sao chép liên kết trang học',url)}
};
const reset=button('Hỏi lại trước khi gửi ChatGPT',()=>{state('chatNotice',false);reset.hidden=true});
$('ok').before(reset,' ');
$('guide').onclick=()=>{reset.hidden=!state('chatNotice');$('about').showModal()};
$('ok').onclick=()=>$('about').close();
$('refresh').onclick=load;
$('search').oninput=render;
for(const k of ['all','recent','favorites'])$(k).onclick=()=>{
  filter=k;for(const t of document.querySelectorAll('.tabs button'))t.setAttribute('aria-pressed',String(t.id===k));render()
};
document.addEventListener('wxw-study-update',()=>{if(!view&&lessons.length)render()});
window.addEventListener('hashchange',browse);
document.addEventListener('wxw-sync-status',()=>{
  const info=study.info();$('account-name').hidden=!info.signed;
});
if('scrollRestoration' in history)history.scrollRestoration='manual';
setInterval(()=>{if(!document.hidden&&!view&&!$('refresh').disabled&&!$('about').open)load()},120000);
load();
})();


if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
