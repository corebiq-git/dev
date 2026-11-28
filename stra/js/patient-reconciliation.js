import {auth,db} from './firebase-config.js';
import {collection,getDocs} from 'https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js';

// Advisory preview only. Never writes or returns patient names or phone numbers.
export async function previewPatientReconciliation(){
 if(!auth.currentUser || window.currentUser?.role !== 'admin') throw Error('Administrator access required.');
 const [patients,transactions]=await Promise.all([getDocs(collection(db,'patients')),getDocs(collection(db,'transactions'))]);
 const normalize=v=>String(v??'').trim().toLowerCase();
 const key=r=>JSON.stringify([normalize(r.branch),normalize(r.mobile)]);
 const groups=new Map(), byId=new Map();
 for(const entry of patients.docs){
  const p=entry.data();byId.set(entry.id,p);
  if(!normalize(p.branch)||!/^\d{10}$/.test(normalize(p.mobile)))continue;
  const k=key(p);const group=groups.get(k)||[];group.push(entry);groups.set(k,group);
 }
 const result={eligible:[],ambiguous:[],unmatched:[],invalidLinks:[],verified:0,excluded:0};
 for(const entry of transactions.docs){
  const t=entry.data();
  if(t.linkedPayrollId||!['Sales','Receipt'].includes(t.type)){result.excluded++;continue;}
  if(t.patientId){
   const p=byId.get(t.patientId);
   if(p&&normalize(p.branch)===normalize(t.branch))result.verified++;
   else result.invalidLinks.push(entry.id);
   continue;
  }
  const matches=groups.get(key(t))||[];
  if(matches.length>1){result.ambiguous.push(entry.id);continue;}
  if(matches.length!==1||!normalize(t.name)||normalize(matches[0].data().name)!==normalize(t.name)){
   result.unmatched.push(entry.id);continue;
  }
  result.eligible.push({transactionId:entry.id,proposedPatientId:matches[0].id});
 }
 return result;
}
