import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signOut,
  createUserWithEmailAndPassword,signInWithEmailAndPassword,
  EmailAuthProvider,reauthenticateWithCredential,updatePassword}
  from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

// Firebase's password provider expects an email-shaped identifier. This
// reserved domain cannot receive mail. Never send verification or reset mail.
const suffix='@login.wxw.invalid';
function identifier(name){
  if(!/^[a-z0-9][a-z0-9_]{2,23}$/.test(name))throw Error('username');
  return name+suffix;
}
function username(user){
  return user?.email?.endsWith(suffix) ? user.email.slice(0,-suffix.length) : '';
}

export async function connect(callback) {
  const response=await fetch('./firebase-config.json',{cache:'no-store'});
  if(!response.ok)throw Error('config');
  const config=await response.json();
  if(config.projectId!=='wxw-study-230502'||config.authDomain!=='wxw-study-230502.firebaseapp.com')throw Error('config');
  const app=initializeApp(config);
  const auth=getAuth(app);
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  return {
    observe:()=>onAuthStateChanged(auth,callback),
    login:()=>signInWithPopup(auth,provider),
    username,
    register:(name,password)=>createUserWithEmailAndPassword(auth,identifier(name),password),
    signIn:(name,password)=>signInWithEmailAndPassword(auth,identifier(name),password),
    async changePassword(uid,previous,next){
      const current=auth.currentUser;
      if(!username(current)||current.uid!==uid)throw Error('user changed');
      await reauthenticateWithCredential(current,EmailAuthProvider.credential(current.email,previous));
      if(auth.currentUser!==current)throw Error('user changed');
      await updatePassword(current,next);
    },
    logout:()=>signOut(auth),
    // WXW uses Firebase Authentication only. Study data remains local.
  };
}

