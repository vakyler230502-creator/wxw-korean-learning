'use strict';
// The public web no longer transfers study data between files, extensions, or devices.
(()=>{
  const q=new URLSearchParams(location.search), mode=q.get('link'), nonce=q.get('channel');
  if(!['file','addon'].includes(mode)||!/^[a-f0-9]{32}$/.test(nonce)||self!==top)return;
  const $=id=>document.getElementById(id), box=$('pair');
  box.hidden=false;
  $('pair-title').textContent='Đã tắt đồng bộ';
  $('pair-description').textContent='Trang web chỉ dùng để đăng nhập. Tiến độ, câu đã lưu và format không truyền giữa tệp HTML, tiện ích hoặc thiết bị.';
  $('pair-status').textContent='Hãy học trực tiếp trên trang này.';
  $('pair-allow').hidden=$('pair-login').hidden=$('pair-back').hidden=true;
  $('merge-line').hidden=true;
  const stop=$('pair-stop'); stop.textContent='Đóng';
  stop.onclick=()=>{box.hidden=true;history.replaceState(null,'',location.pathname)};
})();
