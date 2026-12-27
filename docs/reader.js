'use strict';
(()=>{
  const get=id=>document.getElementById(id);
  const make=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt||'';if(cls)e.className=cls;return e};
  const button=(txt,fn,cls)=>{const el=make('button',txt,cls);el.type='button';el.onclick=fn;return el};
  const fold=s=>s.normalize('NFC').toLowerCase().replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g,'a').replace(/[èéẹẻẽêềếệểễ]/g,'e').replace(/[ìíịỉĩ]/g,'i').replace(/[òóọỏõôồốộổỗơờớợởỡ]/g,'o').replace(/[ùúụủũưừứựửữ]/g,'u').replace(/[ỳýỵỷỹ]/g,'y').replace(/đ/g,'d');
  const mem={};
  function state(k,value){
    const key='wxw-KR2-'+k;
    try{if(value===undefined)return JSON.parse(localStorage.getItem(key)||'null');localStorage.setItem(key,JSON.stringify(value))}
    catch {if(value===undefined)return mem[k];mem[k]=value}
    return value;
  }
  function studyPrompt(source,meaning=''){
    const ko=source.trim(),vi=meaning?.trim()||'';
    const korean=/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(ko);
    if(korean&&!vi)return [
      '아래 한국어를 속으로만 검토하고 베트남어로 답하세요. 의미 전달의 정확성이 9.5/10 미만이고 뜻이 크게 달라지거나 심각한 오해를 부르는 명백한 오류가 있을 때만 고치세요. 조금 어색하거나 문체가 다르거나 문맥이 부족하면 고치지 마세요.',
      '중대한 오류가 있으면 고친 부분과 이유 한 줄만 쓰세요. 그 외에는 원문에 실제로 나온 주요 어휘와 표현만 한 줄에 하나씩 “한국어 원형 — 베트남어 뜻” 형식으로 쓰세요. 단어와 문법 항목은 그 자체로 풀이하세요. 제목, 점수, 평가, 문장 전체 번역, 예문은 생략하세요.',
      '',ko
    ].join('\n');
    return [
      'Trả lời bằng tiếng Việt. Kiểm tra thầm ý nghĩa, ngữ pháp, cách dùng thực tế'+(vi?' và bản dịch':'')+'. Chỉ sửa khi điểm dưới 9,5/10 VÀ có lỗi rõ ràng làm lệch hẳn ý hoặc gây hiểu sai nghiêm trọng, như đảo chủ thể, sai phủ định hay nhầm thời gian. Đừng sửa chỉ vì hơi gượng, khác văn phong hoặc thiếu ngữ cảnh.',
      'Nếu sai nghiêm trọng, chỉ ghi phần cần sửa → bản đúng và một dòng nêu lý do.'+(vi?' Nếu chỉ bản dịch sai, chỉ sửa tiếng Việt.':''),
      'Còn lại chỉ liệt kê từ và cụm từ đáng học thực sự có trong nguyên văn. Mỗi dòng một mục theo mẫu “'+(korean?'từ Hàn dạng gốc':'từ gốc')+' — nghĩa tiếng Việt trong câu”. Từ đơn hoặc mẫu ngữ pháp thì ghi chính mục đó và nghĩa. Không tiêu đề, điểm số, nhận xét, ví dụ hay dịch lại cả câu.',
      '',(korean?'Tiếng Hàn: ':'Nguyên văn: ')+ko,...(vi?['Tiếng Việt: '+vi]:[])
    ].join('\n');
  }
  // Only plain learning text is read from the published WXW site.
  // Row selection, language choice and the send gesture stay in this code.
  let lessonCopy=null,readingCopy=null,lastCopy=0;
  function loadCopy(){
    if(location.origin!=='https://vakyler230502-creator.github.io' ||
        !['/wxw-korean-learning/','/wxw-korean-learning/index.html'].includes(location.pathname) ||
        new URLSearchParams(location.search).has('link'))return Promise.resolve(null);
    if(readingCopy)return readingCopy;
    if(lessonCopy&&Date.now()-lastCopy<30000)return Promise.resolve(lessonCopy);
    readingCopy=(async()=>{
      try{
        const response=await fetch('https://vakyler230502-creator.github.io/wxw-korean-learning/prompts.json?m='+Math.floor(Date.now()/60000),
          {cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(5000)});
        if(!response.ok||Number(response.headers.get('content-length'))>32000)return lessonCopy;
        const raw=await response.text();
        if(raw.length>16000)return lessonCopy;
        const data=JSON.parse(raw);
        if(data?.schema!==1||!Number.isSafeInteger(data.webBuild)||data.webBuild<1||
            !['ko','koVi','other','otherVi','tip'].every(k=>{
              const s=data[k];
              return typeof s==='string'&&s.trim().length>0&&s.length<=(k==='tip'?260:2800)&&
                !/[\x00-\x09\x0b-\x1f<>]|https?:\/\/|www\.|[\u202a-\u202e\u2066-\u2069]/i.test(s);
            }))return lessonCopy;
        if(!lessonCopy||data.webBuild>=lessonCopy.webBuild)lessonCopy=data;
        lastCopy=Date.now();
      }catch{}
      return lessonCopy;
    })().finally(()=>{readingCopy=null});
    return readingCopy;
  }
  function onlineQuestion(source,meaning=''){
    const ko=source.trim(),vi=meaning?.trim()||'';
    if(!lessonCopy)return studyPrompt(ko,vi);
    const kr=/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(ko);
    const key=(kr?'ko':'other')+(vi?'Vi':'');
    const label=kr?(vi?'Tiếng Hàn: ':''):'Nguyên văn: ';
    return lessonCopy[key]+'\n\n'+label+ko+(vi?'\nTiếng Việt: '+vi:'');
  }

  function question([ko,vi]){return onlineQuestion(ko,vi)}
  // Fixed and sticky bars normally follow the layout viewport. On pinch
  // zoom the part the learner sees can move independently of that viewport.
  function pinLessonBar(bar){
    const view=window.visualViewport;
    if(!view)return ()=>{};
    let previous='',frame=0;
    const original=bar.style.cssText;
    const initialDpr=window.devicePixelRatio||1;
    function align(){
      frame=0;
      const scale=view.scale||1;
      const left=view.offsetLeft,top=view.offsetTop;
      if(!view.width)return;
      const pageZoom=Math.max(1,(window.devicePixelRatio||1)/initialDpr);
      const key=[left,top,view.width,scale,pageZoom].join('/');
      if(previous===key)return;
      previous=key;
      if(scale===1&&!left&&!top&&pageZoom===1){
        bar.style.cssText=original;
        return;
      }
      // Use CSS zoom for desktop zoom so the bar never adds horizontal
      // overflow. Pinch pan offsets are measured in layout CSS pixels.
      const ratio=CSS.supports('zoom','1')?pageZoom:1;
      bar.style.zoom=String(1/ratio);
      bar.style.transformOrigin='0 0';
      bar.style.width=(view.width*scale*ratio)+'px';
      bar.style.transform='translate3d('+(left*ratio)+'px,'+(top*ratio)+'px,0) scale('+(1/scale)+')';
    }
    function schedule(){
      if(!frame)frame=requestAnimationFrame(align);
    }
    align();
    view.addEventListener('resize',schedule,{passive:true});
    view.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('pageshow',schedule);
    return ()=>{
      view.removeEventListener('resize',schedule);
      view.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
      window.removeEventListener('pageshow',schedule);
      cancelAnimationFrame(frame);
    };
  }

  let popup=null;
  function read(meta,rows,{leave,download,scope=''}={}){
    const root=get('reader'), key=scope+meta.id;
    root.hidden=false;
    const head=make('header','','readhead'), tools=make('div','','readtools'),title=make('h2',meta.title);
    tools.id='wxw-lesson-tools';
    const pager=make('div','','pager'), list=make('section','','sentences'), msg=make('div','','reader-note');
    msg.hidden=true;msg.setAttribute('role','status');
    const player=make('audio'), stop=button('Tạm dừng',()=>player.paused?resume():player.pause()),all=button('Ẩn bản dịch',()=>{hidden=!hidden;all.textContent=hidden?'Hiện bản dịch':'Ẩn bản dịch';paint()});
    const speed=make('select');speed.setAttribute('aria-label','Tốc độ nghe');
    for(const x of [0.5,0.75,1,1.25,1.5,2])speed.add(new Option(x+'×',x,false,x===1));
    speed.value=state('speed')||'1';speed.onchange=()=>{player.playbackRate=+speed.value;state('speed',speed.value)};
    const search=make('input');search.type='search';search.placeholder='Tìm từ hoặc câu Hàn – Việt';search.setAttribute('aria-label',search.placeholder);
    const sync=window.study;
    const pageSize=40, progress=sync.position(meta.id);
    let current=Math.min(rows.length-1,Math.max(0,Number(progress?.index)||0)), start=Math.floor(current/pageSize)*pageSize;
    let hidden=false, onlyStars=false, active=-1, playing=-1, dead=false, playID=0;
    let stars=new Set(sync.starred(meta.id));
    const account=button('Đăng nhập',()=>{},'account');
    account.setAttribute('aria-haspopup','dialog');
    let index,searchFrame;
    const starred=button('★ Đã lưu',()=>{onlyStars=!onlyStars;starred.setAttribute('aria-pressed',String(onlyStars));start=0;paint()});
    const hint=t=>{msg.textContent=t;msg.hidden=false};
    let chat;
    function mark(i){
      if(dead||!Number.isInteger(i))return;
      clearTimeout(timer);dirty=false;current=i;
      sync.mark(meta.id,i);
    }
    function openChat(text='',direct=false){
      msg.hidden=true;
      if(text && !state('chatNotice')){
        if(!confirm('Gửi câu và bản dịch nếu có (kể cả khi đang ẩn) tới ChatGPT của OpenAI? Liên kết có thể lưu trong lịch sử. Tiện ích WXW điền câu hỏi và bấm Gửi khi nội dung khớp. Nếu còn bản nháp, bạn có thể bấm Gửi. Bạn có thể đặt lại trong Cách học & quyền riêng tư.'))return;
        state('chatNotice',true);
      }
      const rootData=document.documentElement.dataset;
      if(text&&!direct&&(chat.dataset.wxwConnected||rootData.wxwWebKeys)&&rootData.wxwRubric!=='95'){
        if(!confirm('WXW đang chạy bản cũ. Để tự gửi với ngưỡng 9,5, hãy tải lại tiện ích WXW trong edge://extensions hoặc chrome://extensions rồi nhấn F5 ở bài học. Mở câu hỏi 9,5 trong ChatGPT để tự bấm Gửi ngay bây giờ?'))return;
        direct=true;
      }
      if(!direct&&!chat.dispatchEvent(new CustomEvent('wxw-open-chat',{detail:text,cancelable:true})))return;
      if(!text&&popup&&!popup.closed){try{popup.close()}catch{}popup=null;return}
      const url=new URL('https://chatgpt.com/');if(text)url.searchParams.set('q',text);
      try{
        if(popup&&!popup.closed){if(text)popup.location.href=url.href;popup.focus();return}
      }catch{popup=null}
      popup=window.open('about:blank','_blank','popup,width=840,height=700,resizable=yes,scrollbars=yes');
      if(popup){popup.opener=null;popup.location.replace(url.href);return}
      hint('Cửa sổ bị chặn. ');
      const a=make('a','Mở ChatGPT ↗');a.target='_blank';a.rel='noreferrer noopener';a.href=url.href;msg.append(a);
    }
    function keys(e){
      if(!meta.chat||!e.altKey||e.ctrlKey||e.shiftKey||e.metaKey||e.repeat)return;
      if(e.code==='Digit1'||e.code==='Numpad1'||e.key==='1'){e.preventDefault();openChat()}
    }
    window.addEventListener('keydown',keys,true);
    function exit(){
      saveIfNeeded();sync.flush();
      unpin();dead=true;playID++;player.pause();player.removeAttribute('src');player.load();
      window.removeEventListener('keydown',keys,true);window.removeEventListener('scroll',scroll);
      window.removeEventListener('pagehide',onHide);document.removeEventListener('visibilitychange',onHide);
      document.removeEventListener('wxw-study-update',update);clearTimeout(timer);
      root.replaceChildren();root.hidden=true;leave();
    }
    if(leave)tools.append(button('← Thư viện',exit));
    tools.append(title);
    if(download)tools.append(button('↓ Tải HTML',download));
    if(meta.chat){
      chat=button('ChatGPT',()=>openChat(),'primary');chat.id='wxw-chat-open';chat.dataset.wxwChat='1';chat.dataset.wxwPrompt='95';chat.append(make('kbd','Alt + 1'));
      chat.title='Alt + 1 để hiện hoặc ẩn ChatGPT.';
      chat.addEventListener('wxw-chat-unavailable',e=>{
        if(!dead&&typeof e.detail==='string'&&navigator.userActivation.isActive)openChat(e.detail,true);
      });
      tools.append(chat);
    }
    const filters=make('div','','filterbar');filters.append(search,all,starred);
    const control=make('div','','listen-tools');control.hidden=true;
    if(meta.audio){
      const toggle=button('Điều khiển nghe',()=>{control.hidden=!control.hidden;toggle.setAttribute('aria-expanded',String(!control.hidden))});
      filters.append(toggle);
    }
    stop.disabled=true;
    control.append(stop,button('Nghe lại',()=>{if(playing>=0)play(playing);else hint('Chọn câu có nút Nghe trước.')}),'Tốc độ ',speed);
    head.append(tools,filters,control,msg,pager);root.replaceChildren(head,list,player);
    const unpin=pinLessonBar(head);
    function resume(){player.playbackRate=+speed.value;player.play().catch(()=>{if(!dead)hint('Chưa phát được âm thanh của câu này.')})}
    async function play(i){
      const ticket=++playID;
      player.pause();playing=i;mark(i);msg.hidden=true;
      for(const r of list.querySelectorAll('.playing'))r.classList.remove('playing');
      get('line-'+i)?.classList.add('playing');
      const sound=rows[i][2];
      let url;
      try{url=typeof sound==='function'?await sound():sound}
      catch{if(ticket===playID&&!dead)hint('Chưa tải được âm thanh. Thử lại hoặc tải bài HTML để nghe.');return}
      if(dead||ticket!==playID)return;
      if(typeof url!=='string'||!/^data:audio\/(wav|x-wav|mpeg|mp3|ogg|mp4|webm);base64,/.test(url))return hint('Âm thanh không hợp lệ.');
      player.src=url;stop.disabled=false;resume();
    }
    player.onpause=()=>stop.textContent='Tiếp tục';
    player.onplay=()=>stop.textContent='Tạm dừng';
    player.onended=()=>stop.textContent='Nghe lại';
    function article(i){
      const [ko,vi,audio,h,who]=rows[i];
      const a=make('article','','sentence'), body=make('div','','words'),side=make('div','','listen-wrap');
      a.id='line-'+i;a.dataset.index=i;
      if(playing===i)a.classList.add('playing');
      if(i===active)a.classList.add('asked');
      if(h)body.append(make('h3',h));
      const star=button(stars.has(i)?'★':'☆',()=>{
        if(stars.has(i))stars.delete(i);else stars.add(i);
        sync.star(meta.id,i,stars.has(i));star.textContent=stars.has(i)?'★':'☆';
        star.setAttribute('aria-pressed',String(stars.has(i)));if(onlyStars)paint();
      },'star');
      star.setAttribute('aria-label','Lưu câu '+(i+1));star.setAttribute('aria-pressed',String(stars.has(i)));
      const count=make('div','','line-index');count.append(make('small',String(i+1).padStart(2,'0')),star);
      if(who)body.append(make('small',who));
      const korean=make('p',ko,'korean');korean.lang='ko';body.append(korean);
      if(vi){
        const line=make('div','','vi'),meaning=make('span',vi);meaning.hidden=hidden;
        const toggle=button(hidden?'Hiện':'Ẩn',()=>{meaning.hidden=!meaning.hidden;toggle.textContent=meaning.hidden?'Hiện':'Ẩn'});
        line.append(toggle,meaning);body.append(line);
      }
      const listen=button(audio?'▶  Nghe':'Chưa có âm thanh',()=>play(i),'listen-button');
      if(audio)side.append(listen);
      if(meta.chat){
        const ask=button('Hỏi ChatGPT ↗',()=>{
          mark(i);get('line-'+active)?.classList.remove('asked');active=i;a.classList.add('asked');
          openChat(question(rows[i]));
        },'ask');
        ask.title=lessonCopy?.tip||'Chỉ sửa khi dưới 9,5/10 và sai lệch hẳn ý. Các trường hợp khác chỉ liệt kê từ vựng. Kèm bản dịch nếu có, kể cả khi đang ẩn.';side.append(ask);
      }
      a.append(count,body,side);return a;
    }
    function paint(reset=false){
      const q=fold(search.value.trim()), matches=[];
      if(q&&!index)index=rows.map(r=>fold([r[0],r[1],r[3],r[4]].join(' ')));
      for(let i=0;i<rows.length;i++)if((!q||index[i].includes(q))&&(!onlyStars||stars.has(i)))matches.push(i);
      if(start>=matches.length)start=0;
      const prev=button('←',()=>{start-=pageSize;paint(true)}),next=button('→',()=>{start+=pageSize;paint(true)});
      prev.title='Trang trước';next.title='Trang sau';prev.disabled=!start;next.disabled=start+pageSize>=matches.length;
      if(reset&&!q&&!onlyStars&&matches.length)mark(matches[start]);
      pager.replaceChildren(make('span',matches.length?(start+1)+'–'+Math.min(matches.length,start+pageSize)+' / '+matches.length.toLocaleString('vi')+' câu':'Không có câu phù hợp'),prev,next);
      pager.insertBefore(account,prev);sync.draw();
      list.replaceChildren(...matches.slice(start,start+pageSize).map(article));
      if(!matches.length)list.append(make('p',onlyStars?'Bấm ☆ để lưu một câu vào danh sách.':'Thử tìm bằng từ khác.','empty'));
      if(reset){ignoreScroll=true;window.scrollTo(0,0);requestAnimationFrame(()=>{ignoreScroll=false})}
    }
    search.oninput=()=>{
      cancelAnimationFrame(searchFrame);
      searchFrame=requestAnimationFrame(()=>{if(!dead){start=0;paint(true)}});
    };
    let timer,dirty=false,ignoreScroll=false;
    function savePosition(){
      dirty=false;
      if(dead||search.value||onlyStars)return;
      const top=head.getBoundingClientRect().bottom;
      let lo=0,hi=list.children.length;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(list.children[mid].getBoundingClientRect().bottom>top+8)hi=mid;
        else lo=mid+1;
      }
      if(lo<list.children.length)mark(Number(list.children[lo].dataset.index));
    }
    function saveIfNeeded(){clearTimeout(timer);if(dirty)savePosition()}
    function onHide(e){if(e.type==='pagehide'||document.hidden){saveIfNeeded();sync.flush()}}
    function scroll(){
      if(ignoreScroll||document.hidden||dead||search.value||onlyStars)return;
      dirty=true;clearTimeout(timer);timer=setTimeout(savePosition,180);
    }
    function restore(){
      clearTimeout(timer);dirty=false;ignoreScroll=true;
      start=Math.floor(current/pageSize)*pageSize;paint();
      requestAnimationFrame(()=>{
        if(dead)return;
        const item=get('line-'+current);
        if(item)window.scrollBy(0,item.getBoundingClientRect().top-head.getBoundingClientRect().bottom-12);
        requestAnimationFrame(()=>{ignoreScroll=false});
      });
    }
    function update({detail}){
      if(dead||detail.id&&detail.id!==meta.id)return;
      const latest=sync.starred(meta.id);
      const changed=latest.length!==stars.size||latest.some(i=>!stars.has(i));
      if(changed)stars=new Set(latest);
      const next=sync.position(meta.id)?.index??0;
      if(detail.account){search.value='';onlyStars=false;starred.setAttribute('aria-pressed','false');current=next;restore();return}
      if(detail.move&&!dirty&&next!==current&&!onlyStars&&!search.value&&player.paused){
        current=next;restore();return;
      }
      if(!changed)return;
      if(onlyStars){paint();return}
      for(const a of list.querySelectorAll('.sentence')){
        const star=a.querySelector('.star'),on=stars.has(+a.dataset.index);
        if(star.getAttribute('aria-pressed')===String(on))continue;
        star.textContent=on?'★':'☆';star.setAttribute('aria-pressed',String(on));
      }
    }
    document.addEventListener('wxw-study-update',update);
    document.addEventListener('visibilitychange',onHide);
    window.addEventListener('scroll',scroll,{passive:true});window.addEventListener('pagehide',onHide);
    sync.opened(meta.id);restore();
  }
  window.WXW={read,fold,state,make,button,loadCopy};
})();

