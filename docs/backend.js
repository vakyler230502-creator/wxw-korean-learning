import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signOut}
  from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,writeBatch,waitForPendingWrites}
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
    watchFormats(uid,receive,fail){
      return onSnapshot(collection(db,'users',uid,'formats'),{includeMetadataChanges:true},snap=>{
        const items={};let selected='01';
        for(const d of snap.docs){
          if(d.id==='selected')selected=d.data().id;
          else if(/^f[a-f0-9]{24}$/.test(d.id))items[d.id]=d.data();
        }
        receive({items,selected},snap.metadata);
      },fail);
    },
    saveFormat(uid,{op,selection}){
      if(auth.currentUser?.uid!==uid)return Promise.reject(Error('user changed'));
      const ref=id=>doc(db,'users',uid,'formats',id),batch=writeBatch(db);
      if(op.type!=='select'){
        if(op.value)batch.set(ref(op.id),op.value);
        else batch.delete(ref(op.id));
      }
      if(selection)batch.set(ref('selected'),{id:selection});
      return batch.commit();
    },
    save(uid,id,fields){
      if(auth.currentUser?.uid!==uid)return Promise.reject(Error('user changed'));
      return setDoc(doc(db,'users',uid,'lessons',id),fields,{merge:true});
    }
  };
}

