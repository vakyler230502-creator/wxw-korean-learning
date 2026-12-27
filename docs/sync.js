'use strict';
(() => {
  const {state}=window.WXW;
  const $=id=>document.getElementById(id);
  const profile=$('profile'), login=$('google'), status=$('sync-message');
  let backend,loading,user=null,unsubscribe,version=0,lessons=[],connected=false,pending=false,problem='',settled=false;
  let stateTag='',creating=false,authBusy=false;
  const credentials=$('credentials'), passwordChange=$('password-change');
  const username=$('username'), password=$('password'), confirmPassword=$('confirm-password');
  const feedback=$('auth-feedback'), changeFeedback=$('change-feedback');
  const records=new Map(), buffered=new Map();
  let timer,resolveReady;
  const ready=new Promise(r=>resolveReady=r);
  const finish=()=>{settled=true;resolveReady()};
  const validIndex=(i,n)=>Number.isSafeInteger(i)&&i>=0&&i<n;
  const item=id=>lessons.find(i=>i.id===id);
  const guestPos=id=>state('seen-web/'+id);
  const guestStars=id=>state('stars-web/'+id)||[];
  const guestFavs=()=>state('web-favs')||[];
  const hasGuest=()=>lessons.some(i=>guestPos(i.id)||guestStars(i.id).length||guestFavs().includes(i.id));
  function position(id){
    const p=user?records.get(id)?.position:guestPos(id);
    return p&&validIndex(p.index,item(id)?.count)&&Number.isSafeInteger(p.at)?p:null;
  }
  function starred(id){
    if(!user)return guestStars(id);
    const n=item(id)?.count;
    return Object.entries(records.get(id)?.stars||{}).filter(([k,v])=>v===true&&/^s\d+$/.test(k)&&validIndex(+k.slice(1),n)).map(([k])=>+k.slice(1));
  }
  function favorite(id){return user?records.get(id)?.favorite===true:guestFavs().includes(id)}
  function refresh(detail={}){
    document.dispatchEvent(new CustomEvent('wxw-study-update',{detail}));
  }
  const fm=window.WXW.formats;
  let stopFormats,formatReady=false,formatBusy=false,formatOnline=false;
  function storeFormat(change){
    if(!user||!formatReady)return false;
    const epoch=version;
    formatBusy=true;draw();
    backend.saveFormat(user.uid,change).catch(e=>{if(epoch===version){formatBusy=false;failure(e)}});
    return true;
  }
  function draw(){
    const offline=!navigator.onLine||!connected||!formatOnline;
    const busy=pending||formatBusy||buffered.size>0;
    const label=problem?'Thử lại':!user?'Đăng nhập':offline?'Chờ mạng':busy?'Đang lưu':'Đã đồng bộ';
    const tag=problem?'error':!user?'':offline||busy?'busy':'ok';
    for(const btn of document.querySelectorAll('.account')){
      btn.textContent=label;btn.dataset.state=tag;
      btn.title=user?'Tài khoản và đồng bộ':'Đăng nhập bằng tài khoản WXW hoặc Google';
      btn.onclick=open;
    }
    $('identity').hidden=!user;
    const handle=backend?.username(user)||'';
    $('identity').textContent=handle||user?.email||user?.displayName||'';
    $('change').hidden=!handle;
    $('change-name').value=handle;
    $('guest-panel').hidden=!!user;
    $('user-panel').hidden=!user;
    $('merge').hidden=!user||!hasGuest();
    $('merge').disabled=offline||!!problem;
    $('retry-sync').hidden=!problem;
    status.classList.toggle('error',!!problem);
    status.textContent=problem||(!user?(backend?'':'Đang kết nối WXW…'):offline?
      'Đang chờ kết nối. Mở lại trang trên máy này khi có mạng để đồng bộ.':busy?
      'Đang lưu thay đổi…':'Đã đồng bộ format, vị trí học, câu đã lưu và bài yêu thích.');
    const disabled=authBusy||!backend||!settled||!navigator.onLine;
    login.disabled=disabled;
    $('sign-in').disabled=disabled;
    $('save-password').disabled=disabled;
    $('logout').disabled=authBusy;
    $('other-mode').disabled=authBusy;
    $('sign-in').textContent=creating?'Tạo tài khoản':'Đăng nhập';
    $('login-intro').textContent=creating?'Tạo tài khoản riêng để đồng bộ tiến độ mà không cần email.':'Đăng nhập để tiếp tục học trên mọi thiết bị.';
    $('repeat').hidden=$('name-hint').hidden=!creating;
    confirmPassword.disabled=!creating;
    confirmPassword.required=creating;
    password.autocomplete=creating?'new-password':'current-password';
    password.placeholder=creating?'Ít nhất 10 ký tự':'Nhập mật khẩu';
    if(!user&&!problem&&!navigator.onLine)status.textContent='Kết nối mạng để đăng nhập hoặc tạo tài khoản.';
    $('signup').hidden=!!user;
    $('profile-title').textContent=user?'Tài khoản của bạn':creating?'Tạo tài khoản WXW':'Đăng nhập WXW';
    $('google-label').textContent=creating?'Đăng ký bằng Google':'Đăng nhập bằng Google';
    $('other-mode').textContent=creating?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Tạo tài khoản';
    $('account-name').hidden=!user;
    $('account-name').textContent=handle||user?.displayName?.trim()?.split(/\s+/).pop()||'Tài khoản';
    stateTag=tag;
    if(user&&formatReady)fm.attach(fm.snapshot(),storeFormat,tag);
    document.dispatchEvent(new Event('wxw-sync-status'));
  }
  function failure(e){
    problem=({'auth/popup-blocked':'Hãy cho phép cửa sổ bật lên của WXW và thử lại.',
      'auth/popup-closed-by-user':'Bạn đã đóng cửa sổ đăng nhập.',
      'auth/cancelled-popup-request':'Hãy chọn một tài khoản trong cửa sổ Google.',
      'auth/unauthorized-domain':'Google chưa cho phép địa chỉ này. Mở trang WXW chính thức để đăng nhập.',
      'auth/network-request-failed':'Chưa kết nối được với dịch vụ đăng nhập. Kiểm tra mạng rồi thử lại.',
      'permission-denied':'Chưa lưu được thay đổi. Hãy kiểm tra giờ trên thiết bị rồi thử lại.'})[e?.code]||
      'Chưa kết nối được dịch vụ đồng bộ. Kiểm tra mạng rồi thử lại.';
    finish();draw();
  }
  function watch(){
    const epoch=++version;
    unsubscribe?.();stopFormats?.();connected=false;pending=false;problem='';
    formatReady=false;formatOnline=false;formatBusy=false;
    if(!user)fm.attach(null,null,'');
    else{
      fm.attach(null,storeFormat,'busy');
      stopFormats=backend.watchFormats(user.uid,(data,meta)=>{
        if(epoch!==version)return;
        formatReady=true;formatOnline=!meta.fromCache;formatBusy=meta.hasPendingWrites;
        fm.attach(data,storeFormat,'busy');
        if(formatOnline&&connected)finish();
        draw();
      },e=>{if(epoch===version)failure(e)});
    }
    if(!user){finish();draw();return}
    unsubscribe=backend.watch(user.uid,(changes,metadata)=>{
      if(epoch!==version)return;
      pending=metadata.hasPendingWrites;connected=!metadata.fromCache;
      for(const change of changes){
        const {id,data}=change;
        const old=records.get(id);
        if(!data)records.delete(id);
        else {
          const next={...data};
          const waiting=buffered.get(id);
          if(waiting){
            if(waiting.at>=(next.position?.at||0))next.position=waiting;
            else buffered.delete(id);
          }
          records.set(id,next);
        }
        if(item(id))refresh({id,move:old?.position?.at!==records.get(id)?.position?.at&&!change.pending});
      }
      if(connected&&formatOnline||!navigator.onLine)finish();
      draw();
    },e=>{if(epoch===version)failure(e)});
    draw();
  }
  function accountChanged(account){
    if(account?.uid===user?.uid&&settled){draw();return}
    if(user&&user.uid!==account?.uid){
      document.dispatchEvent(new Event('wxw-user-changing'));fm.attach(null,null,'');
    }
    clearTimeout(timer);buffered.clear();records.clear();
    if(account||user)clearFields();
    user=account;state('web-signed-in',!!user);
    watch();refresh({account:true,move:true});
    if(user&&profile.open&&!hasGuest())profile.close();
  }
  function init(){
    if(backend)return;
    if(!loading)loading=import('./backend.js?v=376').then(m=>m.connect(accountChanged)).then(b=>{
      backend=b;backend.observe();
    }).catch(e=>{loading=null;failure(e)});
    return loading;
  }
  function showSecrets(show){
    password.type=confirmPassword.type=show?'text':'password';
    $('peek').textContent=show?'Ẩn':'Hiện';
    $('peek').setAttribute('aria-pressed',String(show));
    $('peek').setAttribute('aria-label',show?'Ẩn mật khẩu':'Hiện mật khẩu');
  }
  function clearFields(){
    credentials.reset();passwordChange.reset();
    showSecrets(false);
    $('change').open=false;
    $('changed').hidden=true;
    feedback.textContent=changeFeedback.textContent='';
  }
  function open(e){
    creating=e?.currentTarget?.id==='signup';
    clearFields();draw();profile.showModal();init();
  }
  $('signup').onclick=open;
  profile.addEventListener('close',clearFields);
  $('other-mode').onclick=()=>{
    const name=username.value;
    creating=!creating;clearFields();username.value=name;draw();username.focus();
  };
  $('peek').onclick=()=>showSecrets(password.type==='password');
  $('change').ontoggle=()=>{
    if(!$('change').open){
      passwordChange.reset();changeFeedback.textContent='';
    }else $('changed').hidden=true;
  };
  function invalid(field,message){
    (field.form===credentials?feedback:changeFeedback).textContent=message;
    field.focus();
  }
  function validPassword(field,again){
    if(field.value.length<10||!field.value.trim()){
      invalid(field,'Dùng ít nhất 10 ký tự, không chỉ gồm dấu cách.');return false;
    }
    if(field.value!==again.value){
      invalid(again,'Mật khẩu nhập lại chưa khớp.');return false;
    }
    return true;
  }
  function authError(e,mode){
    switch(e?.code){
      case 'auth/email-already-in-use':return 'Tên đăng nhập đã có người dùng. Hãy chọn tên khác.';
      case 'auth/weak-password':
      case 'auth/password-does-not-meet-requirements':return 'Mật khẩu quá yếu. Hãy chọn mật khẩu dài hơn và khó đoán.';
      case 'auth/invalid-login-credentials':
      case 'auth/invalid-credential':
      case 'auth/user-not-found':
      case 'auth/wrong-password':return mode==='change'?'Mật khẩu hiện tại chưa đúng.':'Tên đăng nhập hoặc mật khẩu chưa đúng.';
      case 'auth/too-many-requests':return 'Bạn đã thử nhiều lần. Hãy đợi một lát rồi thử lại.';
      case 'auth/network-request-failed':return 'Kết nối bị gián đoạn. Kiểm tra mạng rồi thử lại.';
      case 'auth/user-disabled':return 'Tài khoản này đã bị vô hiệu hóa.';
      default:return mode==='change'?'Chưa đổi được mật khẩu. Hãy đăng nhập lại.':mode==='create'?'Chưa tạo được tài khoản. Hãy thử lại.':'Chưa đăng nhập được. Hãy thử lại.';
    }
  }
  credentials.onsubmit=async e=>{
    e.preventDefault();
    if(user||authBusy||$('sign-in').disabled)return;
    feedback.textContent='';
    const name=username.value.trim().toLowerCase();
    if(!/^[a-z0-9][a-z0-9_]{2,23}$/.test(name)){
      invalid(username,'Dùng 3–24 ký tự a–z, 0–9 và dấu gạch dưới. Bắt đầu bằng chữ hoặc số.');return;
    }
    if(!password.value){invalid(password,'Vui lòng nhập mật khẩu.');return}
    if(creating&&!validPassword(password,confirmPassword))return;
    username.value=name;
    const register=creating;
    authBusy=true;problem='';draw();
    try{
      if(register)await backend.register(name,password.value);
      else await backend.signIn(name,password.value);
    }catch(e){
      if(!user&&profile.open){
        showSecrets(false);
        feedback.textContent=authError(e,register?'create':'login');
        if(e.code==='auth/email-already-in-use')username.focus();
        else password.focus();
      }
    }finally{authBusy=false;draw()}
  };
  passwordChange.onsubmit=async e=>{
    e.preventDefault();
    if(!user||authBusy||$('save-password').disabled||!backend.username(user))return;
    const uid=user.uid,old=$('current'),next=$('replacement');
    changeFeedback.textContent='';
    if(!old.value){invalid(old,'Nhập mật khẩu hiện tại.');return}
    if(!validPassword(next,$('replacement-again')))return;
    if(next.value===old.value){invalid(next,'Hãy chọn mật khẩu khác mật khẩu hiện tại.');return}
    authBusy=true;draw();
    try{
      await backend.changePassword(uid,old.value,next.value);
      if(user?.uid===uid){passwordChange.reset();$('change').open=false;$('changed').hidden=false}
    }catch(e){
      if(user?.uid===uid&&profile.open){changeFeedback.textContent=authError(e,'change');old.focus()}
    }finally{authBusy=false;draw()}
  };
  function write(id,data){
    const epoch=version;
    pending=true;draw();
    return backend.save(user.uid,id,data).catch(e=>{if(epoch===version)failure(e);throw e});
  }
  function flush(){
    clearTimeout(timer);
    if(!user)return;
    for(const [id,p] of buffered){
      buffered.delete(id);
      write(id,{position:p}).catch(()=>{});
    }
  }
  function mark(id,index){
    const total=item(id)?.count;
    if(!validIndex(index,total))return;
    const previous=position(id);
    if(previous?.index===index)return;
    const p={index,total,at:Date.now()};
    if(!user){state('seen-web/'+id,p);return}
    records.set(id,{...records.get(id),position:p});
    buffered.set(id,p);clearTimeout(timer);timer=setTimeout(flush,950);draw();
  }
  function star(id,i,on){
    if(!validIndex(i,item(id)?.count))return;
    if(!user){
      const values=new Set(guestStars(id));if(on)values.add(i);else values.delete(i);
      state('stars-web/'+id,[...values]);
    }else{
      const data=records.get(id);
      const field='s'+i;
      records.set(id,{...data,stars:{...data?.stars,[field]:on}});
      write(id,{stars:{[field]:on}}).catch(()=>{});
    }
  }
  function setFavorite(id,on){
    if(!user){
      const values=new Set(guestFavs());if(on)values.add(id);else values.delete(id);
      state('web-favs',[...values]);
    }else{
      records.set(id,{...records.get(id),favorite:on});
      write(id,{favorite:on}).catch(()=>{});
    }
  }
  $('merge').onclick=async()=>{
    if(!user||!connected)return;
    if(!confirm('Thêm dấu sao của khách vào tài khoản đang hiển thị và giữ vị trí học mới hơn cho từng bài? Bản trên máy vẫn được giữ.'))return;
    const epoch=version;
    flush();
    const saves=[];
    for(const {id,count} of lessons){
      const data={},p=guestPos(id);
      if(p&&validIndex(p.index,count)&&Number.isSafeInteger(p.at)&&p.at>(position(id)?.at||0))data.position={index:p.index,total:count,at:Math.min(p.at,Date.now())};
      const keys=guestStars(id).filter(i=>validIndex(i,count));
      if(keys.length)data.stars=Object.fromEntries(keys.map(i=>['s'+i,true]));
      if(guestFavs().includes(id))data.favorite=true;
      if(Object.keys(data).length)saves.push(write(id,data));
    }
    try{await Promise.all(saves);if(epoch===version){status.textContent='Đã nhập tiến độ và dấu sao vào tài khoản này.';refresh({move:true})}}catch{}
  };
  login.onclick=async()=>{
    if(!backend||authBusy||user)return;
    authBusy=true;problem='';clearFields();draw();
    status.textContent='Chọn tài khoản trong cửa sổ Google…';
    try{await backend.login()}catch(e){failure(e)}
    finally{authBusy=false;draw()}
  };
  $('dismiss').onclick=()=>profile.close();
  $('logout').onclick=async()=>{
    if(!user)return;
    flush();
    if((pending||formatBusy)&&(!navigator.onLine||!connected||!formatOnline)) {status.textContent='Hãy kết nối mạng để lưu xong thay đổi trước khi đăng xuất.';return}
    try{
      if(pending||formatBusy)await backend.wait();
      await backend.logout();profile.close();
    }catch(e){failure(e)}
  };
  $('retry-sync').onclick=()=>{problem='';draw();if(!backend)init();else if(user)watch()};
  window.addEventListener('online',draw);window.addEventListener('offline',draw);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  window.addEventListener('pagehide',flush);
  window.study={
    mark,star,starred,position,favorite,setFavorite,flush,draw,
    info:()=>({signed:!!user,status:stateTag,loaded:lessons.length>0,ready:settled}),
    lookup:item,
    format(op){if(user&&formatReady&&op&&['select','put','remove'].includes(op.type))return fm.edit(op);return false},
    formats(){return user&&formatReady?fm.snapshot():null},
    combine(rows){
      if(!user||!connected)return;
      for(const v of rows){
        const i=item(v.id);if(!i)continue;
        const data={},p=v.position;
        if(v.favorite===true)data.favorite=true;
        if(Array.isArray(v.stars)){
          const keys=v.stars.slice(0,i.count).filter(k=>validIndex(k,i.count));
          if(keys.length)data.stars=Object.fromEntries(keys.map(k=>['s'+k,true]));
        }
        if(p&&validIndex(p.index,i.count)&&Number.isSafeInteger(p.at)&&p.at>(position(i.id)?.at||0))
          data.position={index:p.index,total:i.count,at:Math.min(p.at,Date.now())};
        if(Object.keys(data).length)write(i.id,data).catch(()=>{});
      }
    },
    opened(id){
      // Don't overwrite a remote position before the first fresh snapshot arrives.
      if(!position(id)&&(user?connected:!state('web-signed-in')))mark(id,0);
    },
    async start(list){
      lessons=list;draw();
      init();
      if(state('web-signed-in'))await Promise.race([ready,new Promise(res=>setTimeout(res,4500))]);
      else finish();
    }
  };
  draw();
})();

