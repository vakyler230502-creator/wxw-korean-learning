import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,GoogleAuthProvider,signInWithPopup,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,getDocs,query,orderBy,limit,doc,getDoc,setDoc} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const ADMIN_EMAIL=['vakyler230502','gmail.com'].join('@');
const $=id=>document.getElementById(id), access=$('access'), dashboard=$('dashboard'), message=$('access-message');
let auth,db,user;
const config=await fetch('./firebase-config.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('config');return r.json()});
if(config.projectId!=='wxw-study-230502')throw Error('config');
const app=initializeApp(config);auth=getAuth(app);db=getFirestore(app);
function say(text,error=false){message.textContent=text;message.classList.toggle('error',error)}
function dateValue(value){if(!value)return 0;const d=value.toDate?value.toDate():new Date(value);return d instanceof Date&&!Number.isNaN(d.getTime())?d.getTime():0}
function fmtDate(value){const t=dateValue(value);if(!t)return 'Chưa có dữ liệu';return new Date(t).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'})}
function provider(row){return row.provider==='google.com'?'Google':row.provider==='password'?'Tên đăng nhập':'Khác'}
function status(row,control){if(control?.disabled)return ['Đang khóa','blocked'];const t=dateValue(row.lastSeen),age=Date.now()-t;return age<=15*60*1000?['Đang hoạt động','active']:['Không hoạt động','idle']}
async function load(){
 $('updated').textContent='Đang tải danh sách…';$('refresh').disabled=true;
 try{
  const snap=await getDocs(query(collection(db,'accountPresence'),orderBy('lastSeen','desc'),limit(500)));
  const controls=new Map((await getDocs(collection(db,'accountControls'))).docs.map(x=>[x.id,x.data()]));
  const rows=snap.docs.map(x=>({uid:x.id,...x.data(),control:controls.get(x.id)||null}));
  const now=Date.now(), active=rows.filter(x=>!x.control?.disabled&&now-dateValue(x.lastSeen)<=15*60*1000).length;
  const week=rows.filter(x=>now-dateValue(x.lastSeen)<=7*86400000).length;
  $('total').textContent=rows.length.toLocaleString('vi');$('active').textContent=active.toLocaleString('vi');$('week').textContent=week.toLocaleString('vi');$('blocked').textContent=rows.filter(x=>x.control?.disabled).length.toLocaleString('vi');
  const body=$('accounts');body.replaceChildren();
  if(!rows.length){body.innerHTML='<tr><td colspan="5" class="admin-empty">Chưa có tài khoản nào đăng nhập trên web.</td></tr>'}
  for(const row of rows){
   const tr=document.createElement('tr'),name=document.createElement('td'),seen=document.createElement('td'),state=document.createElement('td'),action=document.createElement('td');
   name.textContent=row.label||'Tài khoản chưa đặt tên';const sub=document.createElement('small');sub.textContent=row.uid.slice(0,10)+'…';name.append(sub);
   seen.textContent=fmtDate(row.lastSeen);const sub2=document.createElement('small');sub2.textContent=row.provider==='password'?'Tên đăng nhập':'Google';seen.append(sub2);
   const [label,klass]=status(row,row.control);const badge=document.createElement('span');badge.className='admin-status '+klass;badge.textContent=label;state.append(badge);
   const btn=document.createElement('button');btn.type='button';btn.textContent=row.control?.disabled?'Mở khóa':'Khóa web';btn.disabled=row.uid===user.uid;btn.title=btn.disabled?'Không thể khóa tài khoản quản trị này':'';btn.onclick=async()=>{btn.disabled=true;try{await setDoc(doc(db,'accountControls',row.uid),{disabled:!row.control?.disabled,updatedAt:serverTimestamp()},{merge:true});await load()}catch(e){say('Chưa cập nhật được trạng thái. Hãy thử lại.',true);btn.disabled=false}};action.append(btn);
   tr.append(name,document.createElement('td'),seen,state,action);tr.children[1].textContent=provider(row);body.append(tr);
  }
  $('updated').textContent='Cập nhật lúc '+fmtDate(new Date());
 }catch(e){$('updated').textContent='Không đọc được danh sách tài khoản. Kiểm tra quyền quản trị và thử lại.';console.error(e)}finally{$('refresh').disabled=false}
}
$('login').onclick=async()=>{say('Đang mở cửa sổ Google…');try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){say('Chưa đăng nhập được. Hãy thử lại trên trang WXW chính thức.',true)}};
$('logout').onclick=()=>signOut(auth);
$('refresh').onclick=load;
onAuthStateChanged(auth,async u=>{user=u||null;if(!u){access.hidden=false;dashboard.hidden=true;$('logout').hidden=true;say('');return}if((u.email||'').toLowerCase()!==ADMIN_EMAIL){access.hidden=false;dashboard.hidden=true;$('logout').hidden=false;say('Tài khoản này không có quyền xem bảng quản trị.',true);return}access.hidden=true;dashboard.hidden=false;$('logout').hidden=false;$('admin-identity').textContent='Quản trị viên · '+u.email;await load()});
