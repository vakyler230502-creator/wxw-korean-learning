function node(tag,text,cls=''){
 const el=document.createElement(tag); el.className=cls;
 if(text!=null)el.textContent=text;
 return el;
}
const circ=['–','①','②','③','④'];
function more(title,open=false){
 const d=node('details');d.open=open;d.append(node('summary',title));return d;
}
function link(title,url){
 const a=node('a',title+' ↗','study-link');a.href=url;a.target='_blank';a.rel='noopener';return a;
}
function assess(q,text){
 const box=node('section',null,'check');
 box.append(node('b','Bài của bạn'),node('p',text||'Chưa làm','korean'));
 if(!text)return box;
 const normalized=text.normalize('NFC').trim();
 if(q.n<=52){
  const lines=normalized.split(/\n+/).map(v=>v.replace(/^[㉠㉡ㄱㄴ.)\s]+/,'').trim()).filter(Boolean);
  if(lines.length!==2)box.append(node('p','Tách hai phần ㉠ và ㉡ thành hai dòng để đối chiếu từng chỗ trống.'));
  else {
   const canon=s=>s.replace(/[^가-힣a-z0-9]/gi,'');
   const refs=q.sample.split(/[㉠㉡]/).slice(1);
   lines.forEach((line,i)=>{
    const same=refs[i]?.split(/[\/\n]/).some(x=>canon(x)===canon(line)&&canon(x));
    box.append(node('p',(i?'㉡ ':'㉠ ')+(same?'Trùng một cách viết trong mẫu.':'Khác cách ghi trong mẫu. Kiểm tra nghĩa, đuôi câu và từ đứng sau chỗ trống. Có thể có cách viết khác đúng.')));
   });
  }
 } else {
  const n=Array.from(normalized.replace(/\r?\n/g,'')).length, lo=q.n===53?200:600;
  box.append(node('p',n+' ký tự · '+(n<lo?'Còn thiếu ít nhất '+(lo-n)+' ký tự.':n>lo+100?'Cần rút gọn ít nhất '+(n-lo-100)+' ký tự.':'Đã nằm trong khoảng yêu cầu.')));
  if(!/[가-힣]/.test(text))box.append(node('p','Chưa phát hiện câu viết bằng tiếng Hàn.'));
  if(/(?:요|습니다|ㅂ니다)[.!?\s]/u.test(text+' '))box.append(node('p','Kiểm tra tính nhất quán của văn phong. Với bài luận, cân nhắc dùng đuôi văn viết 다.'));
  if(q.n===53){
   const figures=[...new Set(q.sample.match(/\d[\d,]*(?:\.\d+)?%?/g)||[])].filter(x=>x.length>1);
   const missing=figures.filter(x=>!normalized.replaceAll(',','').includes(x.replaceAll(',','')));
   if(missing.length)box.append(node('p','Số liệu trong mẫu cần so lại với bài của bạn · '+missing.slice(0,9).join(', ')+'. Có thể bạn đã viết bằng chữ hoặc đổi đơn vị.'));
  } else {
   const paragraphs=normalized.split(/\n+/).filter(Boolean).length;
   box.append(node('p',paragraphs+' đoạn. '+(paragraphs<2?'Thử tách luận điểm, ví dụ và kết luận để mạch lập luận rõ hơn.':'Đối chiếu từng đoạn với các ý hỏi bên dưới.')));
  }
 }
 return box;
}
export function review(body,bank,values,dir,setup,jump){
 const {section:s,questions:qs,groups,titles}=bank;
 const writing=s==='writing',listening=s==='listening';
 const status=q=>q.practice?'practice':q.missing?'pending':!values[q.n]?'empty':writing?'written':+values[q.n]===q.correct?'ok':'wrong';
 const count=t=>qs.filter(q=>status(q)===t).length;
 const total=qs.length-count('pending')-count('practice'),score=count('ok')*2;
 body.replaceChildren(node('p',writing?'Đã viết '+count('written')+'/4 câu · Tự đối chiếu':score+' / '+(total*2)+' điểm · Đúng '+count('ok')+' · Sai '+count('wrong')+' · Bỏ trống '+count('empty'),'score'));
 const exercises=qs.filter(q=>q.practice);
 if(exercises.length)body.append(node('p','Luyện riêng · Đúng '+exercises.filter(q=>+values[q.n]===q.correct).length+'/'+exercises.length+' câu. Đoạn đọc tự biên soạn thay cho phần bị lược trong đề. Điểm luyện không cộng vào điểm trên.','warn'));
 const links=node('nav',null,'refs');
 links.append(link(writing?'Bài mẫu và tiêu chí gốc':'Bảng đáp án',dir+setup.answer+(setup.answerPage?'#page='+setup.answerPage:'')));
 if(listening) links.append(link('Transcript gốc',dir+'t.pdf'));
 links.append(link('Đề gốc',dir+setup.pdf+'#page='+setup.start));
 body.append(links);
 if(count('pending'))body.append(node('p','Không tính điểm câu '+qs.filter(q=>status(q)==='pending').map(q=>q.n).join(', ')+' vì thiếu đoạn văn.','warn'));
 if(writing)body.append(node('p','Nhận xét tự động dựa trên độ dài và hình thức bài làm. Bạn tự đối chiếu ý và ngữ pháp với mẫu. Bài làm chỉ lưu trên máy.'));
 const recap=more(writing?'Cách tự kiểm theo dạng bài':'Quy luật và bẫy theo dạng bài');
 const shortlist=node('div',null,'shortlist');
 recap.append(shortlist);
 const byType=[...groups].sort((a,b)=>b[1].filter(i=>status(qs.find(q=>q.n===i))==='wrong').length-a[1].filter(i=>status(qs.find(q=>q.n===i))==='wrong').length);
 for(const [name,ns] of byType){
  const examples=qs.filter(q=>ns.includes(q.n)&&q.items&&!q.practice&&!q.missing);
  if(!examples.length)continue;
  const missed=examples.filter(q=>status(q)==='wrong'),ref=missed[0]||examples[0];
  const block=more(name+' · '+examples.length+' câu'+(missed.length?' · Sai '+missed.length:''));
  block.append(node('b','Câu '+ref.n+' · '+(writing?'Tự kiểm':'Cách nhận ra đáp án')),node('p',ref.items[writing?23:26]));
  if(!writing){
   const errors=missed.length?missed:examples;
   for(const q of errors){
    const chosen=+values[q.n]||0;
    const row=node('div',null,'trapRow');
    const jumpTo=node('button','Câu '+q.n);
    jumpTo.onclick=()=>{
     filter.value='all';groupFilter.value='';selected=q.n;recap.open=false;refresh();
     body.closest('dialog').scrollTop=0;
    };
    row.append(jumpTo,node('span',chosen&&chosen!==q.correct?circ[chosen]+' '+q.traps[chosen-1]+' · '+q.options[chosen-1]:q.items[15]));
    block.append(row);
   }
  }else block.append(node('p',ref.items[26]));
  shortlist.append(block);
 }
 body.append(recap);
 const filter=node('select');filter.setAttribute('aria-label','Lọc câu');
 for(const [v,k] of (writing?[['all','Tất cả'],['written','Đã viết'],['empty','Chưa viết']]:[['all','Tất cả'],['wrong','Câu sai'],['empty','Bỏ trống'],['ok','Đúng'],['practice','Luyện bổ sung'],['pending','Cần đối chiếu']])) {
  if(v!=='all'&&!count(v))continue;
  filter.add(new Option(k,v));
 }
 const groupFilter=node('select');groupFilter.setAttribute('aria-label','Lọc dạng bài');groupFilter.add(new Option('Tất cả dạng',''));
 groups.forEach(([g],i)=>groupFilter.add(new Option(g,String(i))));
 const panel=node('div',null,'filters');panel.append(filter,groupFilter);
 const nums=node('nav',null,'nums'),detail=node('article');body.append(panel,nums,detail);
 let selected;
 function show(q){
  selected=q.n;
  for(const b of nums.children)b.setAttribute('aria-pressed',String(+b.textContent===q.n));
  const group=groups.find(([g,ns])=>ns.includes(q.n));
  const title=node('div',null,'question-head');
  const btn=node('button','Về câu '+q.n);btn.onclick=()=>jump(q.n);
  title.append(node('h3','Câu '+q.n+' · '+group[0]),btn);
  detail.replaceChildren(title);
  if(q.shared?.length)detail.append(node('small','Dùng chung '+(listening?'đoạn nghe':'đoạn đọc')+' với câu '+q.shared.join(', ')));
  if(writing){
   detail.append(assess(q,values[q.n]?.trim()),node('b',q.sample.includes('…')?'Trích bài mẫu · Xem toàn văn trong PDF đáp án':'Mẫu tham khảo'),node('p',q.sample,'korean'));
  }else{
   const key=q.correct;
   detail.append(node('p','Bạn chọn '+(circ[values[q.n]]||'–')+'   ·   Bảng đáp án '+circ[key],status(q)));
   if(q.missing){detail.append(node('p','PDF được cung cấp đã lược bỏ đoạn văn của nhóm này. Chỉ có lựa chọn và đáp án, chưa đủ căn cứ để giải thích.','warn'));return;}
   if(q.verified)detail.append(node('p',q.verified,'warn'));
   if(q.practice)detail.append(node('p','Luyện bổ sung · '+(!values[q.n]?'Chưa làm':+values[q.n]===q.correct?'Đúng':'Sai')+'. Lời giải dựa trên đoạn tự biên soạn. Hai câu dùng chung đoạn này không cộng vào điểm đề thật.','warn'));
  }
  if(q.items){
   if(!writing)detail.append(node('h4','Vì sao chọn '+circ[q.correct]+'?'),node('p',q.items[11]),node('blockquote',q.evidence,'korean'));
   else detail.append(node('h4','Điểm cần đối chiếu'),node('p',q.items[27]));
  }else detail.append(node('p','Lời giải chi tiết của câu này đang được rà soát.'));
  const src=more(writing?'Ngữ cảnh và yêu cầu':listening?'Xem lời thoại':'Xem nội dung đọc');
  src.append(node('p',q.source,'korean'));if(q.focus)src.append(node('p','Phần gạch chân · '+q.focus,'korean'));if(q.insert)src.append(node('p','Câu cần chèn · '+q.insert));detail.append(src);
  if(!writing){
   q.choices.forEach((opt,i)=>{
    const row=node('div',null,'choice'+(q.correct===i+1?' right':+values[q.n]===i+1?' failed':''));
    row.append(node('b',circ[i+1]+' '+opt,'korean'));
    if(q.options)row.append(node('p',q.options[i]));
    if(q.traps?.[i])row.append(node('small','Bẫy · '+q.traps[i]));
    detail.append(row);
   });
  }
  if(!q.items)return;
  const ranges=writing?['Yêu cầu và triển khai','Ngôn ngữ và tiêu chí','Tự kiểm và sửa bài']:['Nhận dạng và mạch ý','Bằng chứng và bẫy','Cách làm và ôn tập'];
  ranges.forEach((r,i)=>{
   const box=more(r+' · '+(i*10+1)+'–'+(i*10+10));
   q.items.slice(i*10,i*10+10).forEach((x,j)=>box.append(node('h4',titles[i*10+j]),node('p',x)));
   detail.append(box);
  });
  if(q.practice)return;
  const tips=more('Quy luật và bẫy cùng dạng · '+group[0]);
  const valid=qs.filter(v=>group[1].includes(v.n)&&v.items&&!v.missing&&!v.practice);
  tips.append(node('p','Đối chiếu '+valid.length+' câu trong kỳ này. Các nhận xét chỉ áp dụng khi có cùng dấu hiệu trong đề.'));
  const fields=writing?[1,3,4,9,10,17,23,26]:[0,1,2,3,7,9,8,15,10,16,13,20,21,26,28];
  for(const i of fields){
   tips.append(node('h4',titles[i]));
   for(const v of valid)tips.append(node('p','Câu '+v.n+' · '+v.items[i]));
  }
  detail.append(tips);
 }
 function refresh(){
  const list=qs.filter(q=>(filter.value==='all'||status(q)===filter.value)&&(!groupFilter.value||groups[+groupFilter.value][1].includes(q.n)));
  nums.replaceChildren();
  for(const q of list){
   const b=node('button',q.n,status(q));b.onclick=()=>show(q);nums.append(b);
  }
  const first=list.find(q=>q.n===selected)||list.find(q=>status(q)==='wrong')||list.find(q=>values[q.n])||list[0];
  if(first)show(first);else detail.replaceChildren(node('p','Không có câu phù hợp.'));
 }
 filter.onchange=groupFilter.onchange=refresh;refresh();
}
