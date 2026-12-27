'use strict';
(() => {
  const {state}=window.WXW;
  const $=id=>document.getElementById(id);
  const profile=$('profile'), login=$('google'), status=$('sync-message');
  let backend,loading,user=null,problem='',settled=false,lessons=[];
  const ADMIN_EMAIL=['vakyler230502','gmail.com'].join('@');
  let stateTag='',creating=false,authBusy=false;
  const credentials=$('credentials'), passwordChange=$('password-change');
  const username=$('username'), password=$('password'), confirmPassword=$('confirm-password');
  const feedback=$('auth-feedback'), changeFeedback=$('change-feedback');
  let timer,resolveReady,presenceTimer;
  const ready=new Promise(r=>resolveReady=r);
  const finish=()=>{settled=true;resolveReady()};
  const validIndex=(i,n)=>Number.isSafeInteger(i)&&i>=0&&i<n;
  const item=id=>lessons.find(i=>i.id===id);
  const guestPos=id=>state('seen-web/'+id);
  const guestStars=id=>state('stars-web/'+id)||[];
  const guestFavs=()=>state('web-favs')||[];
  const hasGuest=()=>lessons.some(i=>guestPos(i.id)||guestStars(i.id).length||guestFavs().includes(i.id));
  function position(id){
    const p=guestPos(id);
    return p&&validIndex(p.index,item(id)?.count)&&Number.isSafeInteger(p.at)?p:null;
  }
  function starred(id){return guestStars(id)}
  function favorite(id){return guestFavs().includes(id)}
  function refresh(detail={}){
    document.dispatchEvent(new CustomEvent('wxw-study-update',{detail}));
  }
  async function touchPresence(){
    if(!user||!backend||document.hidden)return;
    try{await backend.recordPresence(user,location.pathname)}catch(e){
      if(e?.code==='account-disabled'){problem='Tài khoản đã bị khóa truy cập web.';finish();draw()}
    }
  }
  function presenceLoop(){
    clearInterval(presenceTimer);presenceTimer=null;
    if(user){touchPresence();presenceTimer=setInterval(touchPresence,5*60*1000)}
  }
  const fm=window.WXW.formats;
  function draw(){
    const label=problem?'Thử lại':!user?'Đăng nhập':'Đã đăng nhập';
    const tag=problem?'error':!user?'':'ok';
    for(const btn of document.querySelectorAll('.account')){
      btn.textContent=label;btn.dataset.state=tag;
      btn.title=user?'Tài khoản WXW':'Đăng nhập bằng tài khoản WXW hoặc Google';
      btn.onclick=open;
    }
    $('identity').hidden=!user;
    const handle=backend?.username(user)||'';
    $('identity').textContent=handle||user?.email||user?.displayName||'';
    $('change').hidden=!handle;
    $('change-name').value=handle;
    $('guest-panel').hidden=!!user;
    $('user-panel').hidden=!user;
    $('merge').hidden=true;
    $('merge').disabled=true;
    $('retry-sync').hidden=!problem;
    status.classList.toggle('error',!!problem);
    status.textContent=problem||(!user?(backend?'':'Bấm nút đăng nhập để kết nối dịch vụ.'):
      'Đã đăng nhập. Tiến độ, câu đã lưu và format chỉ lưu trên thiết bị này.');
    const disabled=authBusy||!settled||!navigator.onLine;
    login.disabled=disabled;
    $('sign-in').disabled=disabled;
    $('save-password').disabled=disabled;
    $('logout').disabled=authBusy;
    $('other-mode').disabled=authBusy;
    $('sign-in').textContent=creating?'Tạo tài khoản':'Đăng nhập';
    $('login-intro').textContent=creating?'Tạo tài khoản riêng để đăng nhập trên thiết bị này.':'Đăng nhập để xác nhận tài khoản WXW.';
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
    const adminLink=$('admin-link');if(adminLink)adminLink.hidden=!user||(user.email||'').toLowerCase()!==ADMIN_EMAIL;
    stateTag=tag;
    fm.attach(null,null,'');
    document.dispatchEvent(new Event('wxw-sync-status'));
  }
  function failure(e){
    problem=({'auth/popup-blocked':'Hãy cho phép cửa sổ bật lên của WXW và thử lại.',
      'auth/popup-closed-by-user':'Bạn đã đóng cửa sổ đăng nhập.',
      'auth/cancelled-popup-request':'Hãy chọn một tài khoản trong cửa sổ Google.',
      'auth/unauthorized-domain':'Google chưa cho phép địa chỉ này. Mở trang WXW chính thức để đăng nhập.',
      'auth/network-request-failed':'Chưa kết nối được với dịch vụ đăng nhập. Kiểm tra mạng rồi thử lại.',
      'permission-denied':'Chưa lưu được thay đổi. Hãy kiểm tra giờ trên thiết bị rồi thử lại.'})[e?.code]||
      'Chưa kết nối được dịch vụ đăng nhập. Kiểm tra mạng rồi thử lại.';
    finish();draw();
  }
  function accountChanged(account){
    if(account?.uid===user?.uid&&settled){draw();return}
    if(user&&user.uid!==account?.uid)document.dispatchEvent(new Event('wxw-user-changing'));
    if(account||user)clearFields();
    user=account;state('web-signed-in',!!user);
    presenceLoop();
    fm.attach(null,null,'');finish();draw();refresh({account:true,move:true});
    if(user&&profile.open)profile.close();
  }
  function init(){
    if(backend)return;
    if(!loading)loading=import('./backend.js?v=390').then(m=>m.connect(accountChanged)).then(b=>{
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
    clearFields();draw();profile.showModal();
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
      case 'account-disabled':return 'Tài khoản đã bị khóa truy cập web.';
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
      if(!backend)await init();
      if(!backend)return;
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
  function write(){ return Promise.resolve(); }
  function flush(){ }
  function mark(id,index){
    const total=item(id)?.count;
    if(!validIndex(index,total))return;
    const previous=position(id);
    if(previous?.index===index)return;
    state('seen-web/'+id,{index,total,at:Date.now()});
  }
  function star(id,i,on){
    if(!validIndex(i,item(id)?.count))return;
    const values=new Set(guestStars(id));if(on)values.add(i);else values.delete(i);
    state('stars-web/'+id,[...values]);refresh({id});
  }
  function setFavorite(id,on){
    const values=new Set(guestFavs());if(on)values.add(id);else values.delete(id);
    state('web-favs',[...values]);refresh({id});
  }
  $('merge').onclick=()=>{};
  login.onclick=async()=>{
    if(authBusy||user)return;
    authBusy=true;problem='';clearFields();draw();
    status.textContent='Kết nối dịch vụ đăng nhập…';
    try{if(!backend)await init();if(backend){status.textContent='Chọn tài khoản trong cửa sổ Google…';await backend.login()}}catch(e){failure(e)}
    finally{authBusy=false;draw()}
  };
  $('dismiss').onclick=()=>profile.close();
  $('logout').onclick=async()=>{
    if(!user)return;
    try{await backend.logout();profile.close()}catch(e){failure(e)}
  };
  $('retry-sync').onclick=()=>{problem='';draw();if(!backend)init()};
  window.addEventListener('online',draw);window.addEventListener('offline',draw);
  document.addEventListener('visibilitychange',touchPresence);
  window.study={
    mark,star,starred,position,favorite,setFavorite,flush,draw,
    info:()=>({signed:!!user,status:stateTag,loaded:lessons.length>0,ready:settled}),
    lookup:item,
    format(op){if(op&&['select','put','remove'].includes(op.type))return fm.edit(op);return false},
    formats(){return fm.snapshot()},
    combine(){},
    opened(id){if(!position(id))mark(id,0);},
    async start(list){
      lessons=list;draw();
      if(state('web-signed-in')){init();await Promise.race([ready,new Promise(res=>setTimeout(res,2500))]);}
      else {finish();draw();}
    }
  };
  draw();
})();



