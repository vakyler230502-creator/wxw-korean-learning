import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signOut}
  from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,waitForPendingWrites}
  from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

export async function connect(callback) {
  const response=await fetch('./firebase-config.json',{cache:'no-store'});
  if(!response.ok)throw Error('config');
  const config=await response.json();
  if(config.projectId!=='wxw-study-230502'||config.authDomain!=='wxw-study-230502.firebaseapp.com')throw Error('config');
  const app=initializeApp(config);
  const auth=getAuth(app);
  const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  return {
    observe:()=>onAuthStateChanged(auth,callback),
    login:()=>signInWithPopup(auth,provider),
    logout:()=>signOut(auth),
    wait:()=>waitForPendingWrites(db),
    watch(uid,received,failed){
      return onSnapshot(collection(db,'users',uid,'lessons'),{includeMetadataChanges:true},snap=>{
        const changes=snap.docChanges().map(c=>({
          id:c.doc.id, data:c.type==='removed'?undefined:c.doc.data(),
          pending:c.doc.metadata.hasPendingWrites
        }));
        received(changes,snap.metadata);
      },failed);
    },
    save(uid,id,fields){
      if(auth.currentUser?.uid!==uid)return Promise.reject(Error('user changed'));
      return setDoc(doc(db,'users',uid,'lessons',id),fields,{merge:true});
    }
  };
}

