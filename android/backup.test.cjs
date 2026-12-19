'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const pk='lesegeschichten-profile-v1',prefix='lesegeschichten-spielstand-v1:',journal='lesegeschichten-backup-journal-v1',selection='lesegeschichten-aktives-profil-v1';
const a='11111111-1111-4111-8111-111111111111',d='22222222-2222-4222-8222-222222222222';
function store(){let fail=null;const o={};Object.defineProperties(o,{getItem:{value:k=>Object.hasOwn(o,k)?o[k]:null},setItem:{value:(k,v)=>{if(fail===k){fail=null;throw Error('quota')}o[k]=String(v)}},removeItem:{value:k=>delete o[k]},failNext:{value:k=>{fail=k}}});return o}
const localStorage=store(),sessionStorage=store();
const context=vm.createContext({localStorage,sessionStorage,window:{},TextEncoder,addEventListener:()=>{}});
const run=(code)=>vm.runInContext(code,context);
run(fs.readFileSync(__dirname+'/backup.js','utf8'));
const api=context.window.Band1Backup;
localStorage.setItem(pk,JSON.stringify([{id:a,name:'Luki'},{id:d,name:'Max'}]));
localStorage.setItem(prefix+a+':eiche',JSON.stringify({latest:9,checkpoints:{9:{screen:'leaves',leaves:{current:4,solved:5}}},unlocked:[1,2,3]}));
localStorage.setItem(prefix+d+':silvana',JSON.stringify({latest:'szene-5',scenes:{'szene-5':{screen:'read',task:{x:1}}},unlocked:[1,2]}));
localStorage.setItem('unrelated','untouched');
sessionStorage.setItem(selection,a);
const before=()=>JSON.stringify(Object.entries(localStorage).sort());
const saved=api.exportText(),original=before();
assert.equal(api.preview(saved).count,2);
assert.equal(before(),original);api.cancel();assert.equal(api.apply().ok,false);assert.equal(before(),original);
for (const raw of ['no json','{}',saved.replace('"version":1','"version":2'),saved.replace('"latest":9','"latest":999'),saved.replace('"screen":"leaves"','"__proto__":{}')]){
 assert.equal(api.preview(raw).ok,false);assert.equal(api.apply().ok,false);assert.equal(before(),original);
}
assert.equal(api.preview(saved).ok,true);
// Simulate a quota/write error after the transaction began; old profile and both stories survive.
localStorage.failNext(prefix+d+':silvana');assert.equal(api.apply().ok,false);assert.equal(before(),original);assert.equal(sessionStorage.getItem(selection),a);
localStorage.setItem(pk,JSON.stringify([{id:a,name:'Other'}]));localStorage.removeItem(prefix+d+':silvana');
assert.equal(api.preview(saved).ok,true);assert.equal(api.apply().ok,true);assert.equal(before(),original);assert.equal(sessionStorage.getItem(selection),null);
// Simulate interruption between deletion and completion. Startup guard restores the previous snapshot.
const old=Object.entries(localStorage).filter(([k])=>k===pk||k.startsWith(prefix));
localStorage.setItem(journal,JSON.stringify(old));localStorage.removeItem(pk);localStorage.removeItem(prefix+a+':eiche');
let p=fs.readFileSync(__dirname+'/../shared/spielerprofile.js','utf8');const marker="  const prefix = 'lesegeschichten-spielstand-v1:';";
p=p.replace(marker,marker+'\n'+fs.readFileSync(__dirname+'/backup-recovery.js','utf8'));run(p);
assert.equal(before(),original);assert.equal(localStorage.getItem(journal),null);
console.log('PASS multiple profiles, both stories, cancel, malformed/wrong-version/unsafe file, write-failure rollback, successful restore, interrupted-import recovery');
