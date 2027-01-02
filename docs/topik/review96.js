import {reviewWriting} from './writing-review.js?v=96.10';
const sym='①②③④';
const text=(tag,content='',cls='')=>{
  const e=document.createElement(tag);
  if(cls)e.className=cls;
  if(content)e.textContent=content;
  return e;
};
function action(label,callback,cls=''){
  const b=text('button',label,cls);
  b.type='button';
  b.addEventListener('click',callback);
  return b;
}
function fold(title,cls=''){
  const d=text('details','',cls);
  d.append(text('summary',title));
  return d;
}
function lines(box,names,items,start=0,end=items.length){
  for(let i=start;i<end;i++){
    const info=text('div','','criterion');
    info.append(text('b',(i+1)+'. '+names[i]),text('p',items[i]));
    box.append(info);
  }
}
function ko(str){
  const p=text('p',str,'excerpt');
  p.lang='ko';
  return p;
}
function sourceBox(q){
  const s=fold(q.missing?'Xem câu hỏi còn lại trong PDF':'Đọc lại đề · Trang '+q.page+(q.shared?.length?' · Chung câu '+q.shared.join(', '):''),'source-box');
  if(q.insert)s.append(ko(q.insert));
  if(q.question!==q.task && q.n>50)s.append(ko(q.question));
  if(q.source)s.append(ko(q.source.replace(/\n/g,q.n<=50&&!(q.n>=13&&q.n<=15)?' ':'\n')));
  if(q.question!==q.task && q.n<=50)s.append(ko(q.question));
  if(q.focus)s.append(ko('→ '+q.focus));
  return s;
}
function detailsFor(q,bank,chosen,switchGroup){
  const block=fold(q.missing?'Nghĩa 4 lựa chọn và giới hạn lời giải':q.n>50?'Bài mẫu và phân tích 30 mục':'So sánh 4 đáp án và phân tích 30 mục','deep');
  block.addEventListener('toggle',()=>{
    if(!block.open||block.childElementCount>1)return;
    block.append(sourceBox(q));
    if(q.n>50)block.append(text('h4','Đáp án tham khảo theo tài liệu kỳ 96'),ko(q.sample));
    else q.options.forEach((op,i)=>{
      const mark=i+1===q.correct, pick=i+1===chosen;
      const div=text('div','','option '+(mark?'yes':pick?'miss':''));
      div.append(text('b',sym[i]+' '+q.choices[i]+(pick?' · Bạn chọn':'')+(mark?' · Đáp án đúng':'')),text('p',op));
      if(q.traps[i])div.append(text('span',q.traps[i],'trap'));
      block.append(div);
    });
    if(q.missing){
      block.append(text('h4','Cách đọc yêu cầu'),text('p',q.items[8]),text('p',q.items[23]),text('p',q.items[27]));
    }else{
      const topics=q.n<=50?['Nhận diện dạng bài','Phân tích câu và dẫn chứng','Đối chiếu đáp án','Bẫy và cách loại trừ','Quy trình giải','Quy tắc và ngoại lệ']:
        ['Đọc yêu cầu','Phân tích đề và bài mẫu','Đối chiếu cách viết','Chỗ dễ mất ý','Cách tự sửa','Ghi nhớ và ngoại lệ'];
      topics.forEach((name,i)=>{
        const d=fold(name+' · '+(5*i+1)+'–'+(5*i+5),'level');
        lines(d,q.n>50?bank.writingTitles:bank.titles,q.items,i*5,i*5+5);
        block.append(d);
      });
    }
    block.append(action('So sánh các câu cùng dạng',()=>switchGroup(q.group),'inline-action'));
  });
  return block;
}
const percent=(n,total)=>(100*n/total).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
const readingStatus=(q,v)=>q.practice?'practice':q.missing?'missing':!v?'blank':v===q.correct?'right':'wrong';
function feedback(q,value){
  const div=text('div','','checks');
  for(const {title,status,detail} of reviewWriting(q,value)){
    const card=text('div','','check '+status);
    const label={ok:'Khớp',seen:'Đã tìm thấy dấu hiệu',warn:'Xem lại',need:'Cần kiểm tra'}[status];
    card.append(text('b',title),text('small',label),text('p',detail));
    div.append(card);
  }
  return div;
}
export function showReview(body,bank,section,values){
  const writing=section==='writing';
  const qs=section==='listening' ? bank.questions : bank.questions.filter(q=>(q.n>50)===writing);
  const profiles=bank.profiles.filter(p=>section==='listening' || (p.ns[0]>50)===writing);
  const val=q=>writing?String(values[q.n]||'').trim():Number(values[q.n]||0);
  const score=body.querySelector('.score');
  const example=body.querySelector('.study-link');
  const tabs=text('nav','','review-tabs');
  tabs.setAttribute('aria-label','Chế độ xem kết quả');
  const view=text('section','','learning');
  const dialog=body.closest('dialog');
  const switchTab=(i,which)=>{
    Array.from(tabs.children).forEach((b,index)=>b.setAttribute('aria-pressed',String(index===i)));
    view.replaceChildren();
    dialog.scrollTop=0;
    if(i===0)showItems(which);
    else if(i===1)showGroups(which);
    else showGeneral();
  };
  const goto=n=>switchTab(0,n);
  const group=id=>switchTab(1,id);
  function linkList(box,ns){
    const list=text('div','','question-links');
    for(const n of ns)list.append(action('Câu '+n,()=>goto(n)));
    box.append(list);
  }
  function showItems(number){
    const tools=text('div','','review-tools');
    const jump=text('select');
    jump.setAttribute('aria-label','Đến câu');
    jump.add(new Option('Đến câu…',''));
    for(const q of qs)jump.add(new Option('Câu '+q.n,q.n));
    jump.onchange=()=>{if(jump.value)goto(Number(jump.value))};
    tools.append(jump);
    const rows=[];
    if(!writing){
      const counts={wrong:0,right:0,blank:0,missing:0,practice:0};
      qs.forEach(q=>counts[readingStatus(q,val(q))]++);
      const filter=text('select');
      filter.setAttribute('aria-label','Lọc kết quả');
      for(const [id,title] of Object.entries({all:'Tất cả · 50',wrong:'Sai · '+counts.wrong,blank:'Chưa làm · '+counts.blank,right:'Đúng · '+counts.right,...(counts.practice?{practice:'Luyện bổ sung · '+counts.practice}:{})})){
        const o=new Option(title,id);
        o.disabled=counts[id]===0;
        filter.add(o);
      }
      filter.onchange=()=>rows.forEach(row=>{row.hidden=filter.value!=='all'&&row.dataset.status!==filter.value});
      tools.append(filter);
      if(example)tools.append(example);
    }
    view.append(tools);
    if(writing)view.append(text('p','Đối chiếu trên máy theo mẫu và dấu hiệu trong bài bạn viết. Các nhận xét có thể bỏ sót cách diễn đạt khác. Điểm ghi ở mỗi câu là điểm tối đa.','scope'));
    else if(section==='listening')view.append(text('p','Lời giải dựa trên transcript, đề gốc, hình hoặc biểu đồ và đáp án kỳ 96. Các câu dùng chung transcript được tách theo đúng yêu cầu từng câu.','scope'));
    else view.append(text('p','Luyện riêng · Đúng '+qs.filter(q=>q.practice&&val(q)===q.correct).length+'/2 câu. Câu 42–43 dùng đoạn tự biên soạn vì đề gốc lược đoạn đọc. Điểm luyện không cộng vào điểm trên.','scope'));
    let target;
    for(const q of qs){
      const row=text('article','','dialog-item');
      row.dataset.n=q.n;
      const value=val(q);
      const status=writing?(value?'written':'blank'):readingStatus(q,value);
      row.dataset.status=status;
      const heading=text('div','','review-heading');
      heading.append(text('strong','Câu '+q.n+' · '+q.task));
      heading.append(text('span',writing?q.points+' điểm':{blank:'Chưa làm',right:'Đúng',practice:'Luyện riêng · '+(!value?'Chưa làm':value===q.correct?'Đúng':'Sai'),missing:'Không tính điểm',wrong:'Sai'}[status],'verdict'));
      row.append(heading);
      if(!writing){
        const key=q.correct;
        const answer=text('p','','choice');
        answer.append(text('b','Đáp án '+sym[key-1]+'  '+q.choices[key-1]));
        if(value)answer.prepend(text('span','Bạn chọn '+sym[value-1]+'   ·   '));
        row.append(answer);
        if(q.practice)row.append(text('p','Lời giải dựa trên đoạn luyện tự biên soạn.','scope'));
        if(value&&value!==key&&!q.missing){
          const miss=text('div','','your-miss');
          miss.append(text('b',q.traps[value-1]+' · '+sym[value-1]),text('p',q.options[value-1]));
          row.append(miss);
        }
        row.append(text('p',q.items[10],'reason'));
        if(!q.missing)row.append(text('p',q.items[11],'why'));
      }else{
        if(value){
          const original=fold('Xem lại bài bạn viết','original');
          original.append(ko(value));
          row.append(original);
        }
        row.append(feedback(q,value),text('p',q.items[10],'reason'));
      }
      const deep=detailsFor(q,bank,value,group);
      row.append(deep);
      if(q.n===38 && example)row.append(example.cloneNode(true));
      view.append(row);
      rows.push(row);
      if(q.n===number){target=row;deep.open=true}
    }
    if(target){
      jump.value=String(number);
      target.scrollIntoView({block:'start'});
    }
  }
  function showGroups(active){
    view.append(text('p',writing?'Các lỗi nêu dưới đây là rủi ro khi viết. Chỉ tab Bài làm đối chiếu trực tiếp nội dung bạn nhập.':
      'Mỗi dạng có 15 mục. Tỷ lệ tính theo số câu có bẫy trong nhóm đủ ngữ liệu. Một câu có thể có nhiều bẫy.','scope'));
    let target;
    for(const p of profiles){
      const groupQs=qs.filter(q=>p.ns.includes(q.n)&&!q.practice);
      const hits=groupQs.filter(q=>writing?val(q):val(q)===q.correct).length;
      const box=fold(p.name+' · '+hits+'/'+groupQs.length+(writing?' đã viết':' đúng'),'type-card');
      box.dataset.group=p.id;
      linkList(box,p.ns);
      if(section==='reading' && (p.ns.includes(42)||p.ns.includes(43)))box.append(text('p','Hai câu 42–43 là bài luyện bổ sung, nằm ngoài thống kê đề gốc.','scope'));
      lines(box,bank.fields,p.items);
      box.open=active===p.id;
      if(box.open)target=box;
      view.append(box);
    }
    if(target)target.scrollIntoView({block:'start'});
  }
  function showGeneral(){
    if(!writing){
      const counts=bank.summary.stats.map(entry=>({...entry,wrong:entry.refs.filter(([n,s])=>sym[Number(values[n])-1]===s).map(([n])=>n)}));
      const mine=counts.filter(s=>s.wrong.length).sort((a,b)=>b.wrong.length-a.wrong.length);
      view.append(text('h3','Bẫy trong bài bạn vừa làm'));
      if(!mine.length)view.append(text('p',section==='listening'?'Chưa có lựa chọn sai trong 50 câu. Câu bỏ trống không được tính là mắc bẫy.':'Chưa có lựa chọn sai trong 48 câu đủ ngữ liệu. Câu bỏ trống không được tính là mắc bẫy.'));
      for(const s of mine){
        const div=text('div','','personal');
        div.append(text('b',s.title+' · '+s.wrong.length+' câu'));
        linkList(div,s.wrong);
        view.append(div);
      }
      view.append(text('h3','Bẫy theo dữ liệu kỳ 96'),text('p',section==='listening'?'Mỗi phương án nhiễu được gắn một nhãn chính trong 50 câu Nghe. Một câu có thể xuất hiện ở nhiều dòng. Đây là phân loại phục vụ học tập, không dự đoán kỳ khác.':'Mỗi phương án nhiễu được gắn một nhãn chính. Tỷ lệ tính trên 48 câu đủ văn bản, gồm 144 phương án nhiễu. Một câu có thể xuất hiện ở nhiều dòng. Đây là phân loại phục vụ học tập, không dự đoán kỳ khác.','scope'));
      for(const s of counts){
        const denominator=section==='listening'?50:48;
        const d=fold(s.title+' · '+s.ns.length+'/'+denominator+' câu ('+percent(s.ns.length,denominator)+')','type-card');
        d.append(text('p',s.refs.length+' lựa chọn thuộc '+s.groups.length+' dạng bài. '+s.refs.map(([n,c])=>n+c).join(', ')+'.'));
        linkList(d,s.ns);
        view.append(d);
      }
      const pair=fold('Các cặp bẫy trong cùng một câu','type-card');
      for(const item of bank.summary.paired)pair.append(text('p',item.pair.join(' + ')+' · Câu '+item.ns.join(', ')));
      view.append(pair);
    }
    view.append(text('h3',writing?'Tự sửa bài theo từng nhiệm vụ':'Cách giải dùng chung và ngoại lệ'));
    for(const [title,desc] of (bank.summary[section]||[]))view.append(text('b',title),text('p',desc));
  }
  [writing?'Bài làm':'Từng câu','Theo dạng',writing?'Cách tự sửa':'Quy luật và bẫy'].forEach((label,i)=>tabs.append(action(label,()=>switchTab(i))));
  body.replaceChildren(score,tabs,view);
  switchTab(0);
}
