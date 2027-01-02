// Only passages go to the viewer. Keys and explanations are loaded on submission.
const passages = await fetch(new URL('./data/practice.json',import.meta.url))
  .then(r=>r.json()).catch(()=>[]);
const opened = new Set();
export function addPractice(page,exam,rect) {
  const row = passages.find(x=>x.exam===exam && x.page===rect.page);
  if(!row)return;
  const id=exam+'-'+row.first;
  const pane=document.createElement('section');
  pane.className='reading-practice';
  // Original PDF notice is left intact underneath. Do not cover answer zones.
  for(const [key,x,origin,span] of [
    ['left',.184,rect.left,rect.width],['width',.67,0,rect.width],
    ['top',.145,rect.top,rect.height],['height',row.bottom-.147,0,rect.height]
  ]) pane.style[key]=((x-origin)/span*100)+'%';
  const button=document.createElement('button');
  button.type='button';
  const content=document.createElement('div');
  content.id='passage-'+id;
  content.lang='ko';
  const [begin,end]=row.source.split(row.focus);
  const focus=document.createElement('u');
  focus.textContent=row.focus;
  content.append(begin,focus,end);
  const caption=document.createElement('span');
  caption.textContent='Tự biên soạn · Tính riêng điểm luyện';
  const title=document.createElement('header');
  title.append(button,caption);
  pane.append(title,content);
  function show() {
    const visible=opened.has(id);
    button.setAttribute('aria-expanded',String(visible));
    button.setAttribute('aria-controls',content.id);
    button.textContent=visible?'Xem thông báo gốc':'Đọc đoạn luyện '+row.first+'–'+(row.first+1);
    pane.classList.toggle('open',visible);
    content.hidden=!visible;
  }
  button.onclick=()=>{if(opened.has(id))opened.delete(id);else opened.add(id);show()};
  show();
  page.append(pane);
}
