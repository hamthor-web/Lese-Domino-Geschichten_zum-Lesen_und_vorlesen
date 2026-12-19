'use strict';
// Versioned, app-specific backup. No network and no import of arbitrary storage keys.
(() => {
  const profilesKey = 'lesegeschichten-profile-v1';
  const selectionKey = 'lesegeschichten-aktives-profil-v1';
  const prefix = 'lesegeschichten-spielstand-v1:';
  const journal = 'lesegeschichten-backup-journal-v1';
  const kind = 'heikeamthor-lesegeschichten-band1';
  const stories = ['eiche','silvana'];
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const maxBytes = 2 * 1024 * 1024;
  const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const key = (id,story) => prefix + id + ':' + story;
  const owned = k => k === profilesKey || (k.startsWith(prefix) && stories.some(story => k.endsWith(':'+story)));
  const fail = () => { throw new Error('Ungültige oder nicht unterstützte Sicherungsdatei.'); };
  function safeTree(x, depth=0) {
    if (depth > 35) fail();
    if (x === null || typeof x === 'boolean' || typeof x === 'string') return;
    if (typeof x === 'number' && Number.isFinite(x)) return;
    if (Array.isArray(x)) { if (x.length > 5000) fail(); x.forEach(v=>safeTree(v,depth+1)); return; }
    if (!obj(x)) fail();
    for (const [k,v] of Object.entries(x)) {
      if (['__proto__','constructor','prototype'].includes(k)) fail();
      safeTree(v,depth+1);
    }
  }
  function chapterMap(map, valid, replays=false) {
    if (!obj(map)) fail();
    for (const [k,v] of Object.entries(map)) {
      if (!valid(k) || !obj(v)) fail();
      if (replays && (typeof v.id !== 'string' || !uuid.test(v.id))) fail();
    }
  }
  function storyState(data,story) {
    if (!obj(data)) fail();
    safeTree(data);
    const oak=story==='eiche',n=oak?10:14;
    const valid=oak?k=>/^(?:[1-9]|10)$/.test(k):k=>/^(?:vorschau-einfuehrung|szene-(?:[2-9]|1[0-4]))$/.test(k);
    if (own(data,'latest') && data.latest!==null &&
        !(oak?Number.isInteger(data.latest)&&data.latest>=1&&data.latest<=n:typeof data.latest==='string'&&valid(data.latest))) fail();
    if (own(data,'generation') && (typeof data.generation!=='string'||(data.generation!==''&&!uuid.test(data.generation)))) fail();
    if (own(data,'unlocked') && (!Array.isArray(data.unlocked)||!data.unlocked.every(x=>Number.isInteger(x)&&x>=1&&x<=n))) fail();
    for (const field of [oak?'checkpoints':'scenes','replays']) if (own(data,field)) chapterMap(data[field],valid,field==='replays');
    return data;
  }
  function validate(text) {
    if (typeof text!=='string' || new TextEncoder().encode(text).length>maxBytes) fail();
    const data=JSON.parse(text);
    if (!obj(data)||data.app!==kind||data.version!==1||!Array.isArray(data.profiles)||data.profiles.length>200) fail();
    const names=new Set(),ids=new Set();
    const profiles=data.profiles.map(p=>{
      if(!obj(p)||typeof p.id!=='string'||!uuid.test(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name!==p.name.trim()||p.name.length>32||!obj(p.stories)) fail();
      const id=p.id.toLowerCase(),name=p.name.toLocaleLowerCase('de');
      if(ids.has(id)||names.has(name)) fail();
      ids.add(id);names.add(name);
      const states={};
      for(const [story,state] of Object.entries(p.stories)) {
        if(!stories.includes(story)) fail();
        states[story]=storyState(state,story);
      }
      return {id:p.id,name:p.name,stories:states};
    });
    return {profiles};
  }
  function snapshot() {
    return Object.keys(localStorage).filter(owned).map(k=>[k,localStorage.getItem(k)]);
  }
  function restoreSnapshot(entries) {
    Object.keys(localStorage).filter(owned).forEach(k=>localStorage.removeItem(k));
    entries.forEach(([k,v])=>localStorage.setItem(k,v));
  }
  let pending=null;
  function exportText() {
    if(localStorage.getItem(journal)!==null) throw new Error('Eine Wiederherstellung ist noch nicht abgeschlossen.');
    const profiles=JSON.parse(localStorage.getItem(profilesKey)??'[]').map(p=>{
      const state={};
      for(const story of stories) {
        const raw=localStorage.getItem(key(p.id,story));
        if(raw!==null) state[story]=JSON.parse(raw);
      }
      return {id:p.id,name:p.name,stories:state};
    });
    const text=JSON.stringify({app:kind,version:1,createdAt:new Date().toISOString(),profiles});
    validate(text);
    return text;
  }
  function preview(text) {
    pending=null;
    try {
      pending=validate(text);
      return {ok:true,count:pending.profiles.length};
    } catch { return {ok:false}; }
  }
  function cancel() { pending=null; }
  function apply() {
    const data=pending;pending=null;
    if(!data) return {ok:false};
    const old=snapshot();
    const oldSelection=sessionStorage.getItem(selectionKey);
    let began=false;
    try {
      // Write-ahead journal: an interrupted import is rolled back on startup.
      if(localStorage.getItem(journal)!==null) throw Error('pending');
      localStorage.setItem(journal,JSON.stringify(old));
      began=true;
      restoreSnapshot([]);
      localStorage.setItem(profilesKey,JSON.stringify(data.profiles.map(({id,name})=>({id,name}))));
      for(const p of data.profiles) for(const [story,state] of Object.entries(p.stories)) localStorage.setItem(key(p.id,story),JSON.stringify(state));
      sessionStorage.removeItem(selectionKey);
      sessionStorage.removeItem('lesegeschichten-begruesst-blick1');
      localStorage.removeItem(journal);
      return {ok:true};
    } catch {
      if(began) {
        try { restoreSnapshot(old);if(oldSelection!==null)sessionStorage.setItem(selectionKey,oldSelection);else sessionStorage.removeItem(selectionKey);localStorage.removeItem(journal); } catch { /* retain journal for startup recovery */ }
      }
      return {ok:false};
    }
  }
  window.Band1Backup={exportText,preview,apply,cancel};
})();
