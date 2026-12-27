'use strict';
// Pair a single downloaded document, or the extension's default public catalogue.
// Account credentials and identity never leave this page.
(()=>{
  const params=new URLSearchParams(location.search),mode=params.get('link'),nonce=params.get('channel');
  if(!['file','addon'].includes(mode)||!/^[a-f0-9]{32}$/.test(nonce)||self!==top)return;
  const $=id=>document.getElementById(id);
  const box=$('pair'), description=$('pair-description'), status=$('pair-status');
  const allow=$('pair-allow'),login=$('pair-login'),stop=$('pair-stop'),back=$('pair-back'),merge=$('pair-merge');
  box.hidden=false;
  $('pair-title').textContent='Đã tắt đồng bộ';
  description.textContent='Trang web chỉ dùng để đăng nhập. Tiến độ, câu đã lưu và format không truyền giữa tệp HTML, tiện ích hoặc thiết bị.';
  status.textContent='Hãy học trực tiếp trên trang này.';
  allow.hidden=login.hidden=back.hidden=true;
  $('merge-line').hidden=true;
  stop.textContent='Đóng';
  stop.onclick=()=>{box.hidden=true;history.replaceState(null,'',location.pathname)};
  return;
  const sync=window.study;
  let send,approved=false,allowed=[],waiting=false,preview=[],previous='',ready=false,ended=false;
  let last=0,shareFormats=false;
  const byID=id=>allowed.find(i=>i.id===id);
  const valid=(i,count)=>Number.isSafeInteger(i)&&i>=0&&i<count;
  function transmit(msg){if(send&&!ended)send(msg)}
  function end(){
    if(ended)return;
    sync.flush();
    transmit({type:'end'});ended=true;
    box.hidden=true;clearInterval(check);
    history.replaceState(null,'',location.pathname);
    if(!document.hidden)$('account').focus();
  }
  function report(){
    if(!approved||ended)return;
    const info=sync.info();
    if(!info.signed){end();return}
    const records=allowed.map(({id,count})=>({id,count,position:sync.position(id),stars:sync.starred(id),favorite:sync.favorite(id)}));
    const message={type:'snapshot',records,status:info.status};
    if(shareFormats)message.formats=sync.formats();
    const body=JSON.stringify(message);
    if(previous!==body){previous=body;transmit(message)}
  }
  function display(){
    if(ended)return;
    const info=sync.info();
    const name=mode==='file'?'tệp HTML':'tiện ích WXW';
    $('pair-title').textContent=approved?'Đã kết nối với '+name:'Đồng bộ với '+name;
    description.textContent=approved?'Giữ tab WXW này mở trong khi học. Nếu trình duyệt không tự quay lại, hãy chọn tab bài học bên cạnh.':
      'Chỉ kết nối nếu bạn vừa mở '+name+' từ WXW. Phiên này có thể đọc và thay đổi vị trí học, dấu sao của '+(mode==='file'?'bài được chọn.':'các bài WXW trong danh sách bên dưới.');
    if(shareFormats&&!approved)description.textContent='Chỉ cho phép nếu bạn vừa mở '+name+' đáng tin cậy. Trong phiên này, '+name+' có thể đọc, thêm, sửa và xóa các format cá nhân, đồng bộ mẫu đang chọn'+(allowed.length?', vị trí và dấu sao của các bài bên dưới.':'. Nội dung bài học không được gửi khi đồng bộ format.');
    login.hidden=info.signed;
    allow.hidden=!info.signed||approved||!ready||(!allowed.length&&!shareFormats);
    allow.disabled=waiting||info.status!=='ok';
    back.hidden=!approved;
    $('merge-line').hidden=approved||!preview.length;
    stop.textContent=approved?'Ngắt kết nối':'Hủy';
    status.textContent=!ready?'Đang chờ kết nối…':!allowed.length&&!shareFormats?'Không tìm thấy bài khớp trong thư viện này.':
      !info.signed?'Đăng nhập WXW hoặc Google để tiếp tục.':info.status==='error'?'Lỗi đồng bộ. Kiểm tra tài khoản.':
      info.status==='busy'?'Đang lưu…':info.status!=='ok'?'Đang chờ mạng…':approved?'Đã đồng bộ':'Đã đăng nhập. Xác nhận để kết nối.';
    if(approved){document.title='Đồng bộ · '+(mode==='file'?'HTML':'Tiện ích')+' · WXW';report()}
  }
  function receive(m){
    if(ended||!m||typeof m!=='object')return;
    if(m.type==='bye'){end();return}
    if(m.type==='focus'){window.focus();return}
    if(m.type==='hello'&&!ready&&sync.info().loaded&&Array.isArray(m.items)){
      const selection=new Map();
      for(const v of m.items.slice(0,mode==='file'?1:15000)){
        if(!v||!/^[a-f0-9]{24}$/.test(v.id))continue;
        const known=sync.lookup(v.id);
        if(known&&known.count===v.count)selection.set(v.id,known);
      }
      shareFormats=m.formats===1;allowed=[...selection.values()];ready=true;preview=m.hasLocal?[true]:[];
      $('pair-list').replaceChildren(...allowed.map(i=>window.WXW.make('li',i.title+' · '+i.count.toLocaleString('vi')+' câu')));
      transmit({type:'received'});display();return;
    }
    if(!ready||!approved||!sync.info().signed)return;
    if(m.type==='format'){
      if(shareFormats&&!sync.format(m.op)){previous='';report()}
      return;
    }
    const item=byID(m.id);
    if(m.type==='import'&&Array.isArray(m.items)){
      if(!waiting)return;
      waiting=false;
      sync.combine(m.items.filter(a=>a&&byID(a.id)).slice(0,allowed.length));return;
    }
    if(!item)return;
    if(m.type==='position'&&valid(m.i,item.count))sync.mark(item.id,m.i);
    if(m.type==='flush')sync.flush();
    if(m.type==='star'&&valid(m.i,item.count)&&typeof m.on==='boolean')sync.star(item.id,m.i,m.on);
    if(m.type==='favorite'&&typeof m.on==='boolean')sync.setFavorite(item.id,m.on);
  }
  if(mode==='file'){
    window.addEventListener('message',event=>{
      if(send||ended||!window.opener||event.source!==window.opener||event.origin!=='null'||
        event.data?.wxwConnect!==nonce||!event.ports[0])return;
      const port=event.ports[0];send=m=>port.postMessage(m);port.onmessage=e=>receive(e.data);
      transmit({type:'request'});
    });
  }else{
    send=m=>document.dispatchEvent(new CustomEvent('wxw-addon-reply',{detail:JSON.stringify(m)}));
    document.addEventListener('wxw-addon-event',event=>{
      try{receive(JSON.parse(event.detail))}catch{}
    });
  }
  const check=setInterval(()=>{
    if(ended)return;
    if(mode==='file'&&(!window.opener||window.opener.closed)){end();return}
    if(!ready){
      if(send)transmit({type:'request'});
      else window.opener.postMessage({wxwReady:nonce},'*');
    }else if(Date.now()-last>10000){last=Date.now();transmit({type:'ping'})}
  },950);
  login.onclick=()=>$('account').click();
  stop.onclick=end;
  back.onclick=()=>{
    if(mode==='file'){
      try{window.opener?.focus()}catch{}
      setTimeout(()=>{
        if(!ended&&!document.hidden)description.textContent='Chọn tab bài học để tiếp tục. Giữ tab đồng bộ này mở.';
      },500);
    }else transmit({type:'back'});
  };
  allow.onclick=()=>{
    if(!ready||(!allowed.length&&!shareFormats)||sync.info().status!=='ok'||!sync.info().signed)return;
    approved=true;
    if(merge.checked&&preview.length){waiting=true;transmit({type:'import-request'})}
    display();
  };
  document.addEventListener('wxw-sync-status',display);
  document.addEventListener('wxw-user-changing',()=>{if(approved)end()});
  document.addEventListener('wxw-formats-changed',()=>{if(approved&&shareFormats)report()});
  document.addEventListener('wxw-study-update',()=>{if(approved)report()});
  window.addEventListener('pagehide',end);
  display();
})();

