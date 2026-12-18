'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {readFile} = require('node:fs/promises');
const {resolve,extname} = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {useTestProfile} = require('./browser-profile-fixture.cjs');
const root = resolve(__dirname,'..');
const previewUrl = process.env.BAND1_PREVIEW_URL;
const expectedCommit = process.env.BAND1_EXPECTED_COMMIT;
const files = [
  ['assets/wuerstchen-liest.mp4','video/mp4'],
  ['assets/wuerstchen-sitzt.webp','image/webp'],
  ['assets/KoshiIntro.m4a','audio/mp4']
];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png',
  '.webp':'image/webp','.mp4':'video/mp4','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
  const prefix='/Lese-Domino-Geschichten_zum-Lesen_und_vorlesen/';
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
  const path='/'+pathname.slice(prefix.length);
  try{
    const filename=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
    if(!filename.startsWith(root+'/'))throw Error('invalid path');
    const data=await readFile(filename);
    res.writeHead(200,{'Content-Type':types[extname(filename)]||'application/octet-stream','Content-Length':data.length});
    res.end(data);
  }catch{res.writeHead(404).end();}
});
(async()=>{
  if (!previewUrl) await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    const base=previewUrl || `http://127.0.0.1:${server.address().port}/Lese-Domino-Geschichten_zum-Lesen_und_vorlesen/`;
    if (previewUrl) {
      assert.match(base,/^https:\/\/[a-z0-9-]+\.band1-pr-vorschau\.pages\.dev\/$/);
      assert.match(expectedCommit,/^[a-f0-9]{40}$/);
      let matched=false;
      for(let attempt=0;attempt<36;attempt++) {
        try {
          const response=await fetch(base+'app-version.json?check='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(5000)});
          if(response.ok && (await response.json()).version===expectedCommit){matched=true;break;}
        }catch{}
        await new Promise(resolve=>setTimeout(resolve,5000));
      }
      assert.ok(matched,'Preview did not deploy the exact PR commit');
      console.log('PASS Cloudflare-Preview: exact commit '+expectedCommit+' at '+base);
    }
    browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
    const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:393,height:780},reducedMotion:'no-preference'});
    await useTestProfile(context);
    await context.addInitScript(()=>{
      window.introActual={videoPlaying:false,videoTime:0,audioTime:0};
      document.addEventListener('playing',event=>{
        if(event.target.id==='begrüßung')window.introActual.videoPlaying=true;
      },true);
      document.addEventListener('timeupdate',event=>{
        if(event.target.id==='begrüßung')window.introActual.videoTime=Math.max(window.introActual.videoTime,event.target.currentTime);
        if(event.target.id==='intro-klang')window.introActual.audioTime=Math.max(window.introActual.audioTime,event.target.currentTime);
      },true);
    });
    const online=await context.newPage();
    await online.goto(base);
    if(previewUrl) assert.equal(await online.locator('meta[name=app-version]').getAttribute('content'),expectedCommit);
    online.on('pageerror',e=>console.log('PAGE ERROR:', e.message));
    online.on('requestfailed',r=>console.log('REQUEST FAILED:',r.url(),r.failure()?.errorText));
    await online.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js'),null,{timeout:150000});
    await online.goto(base+'?aktualisiert=intro-offline-test');
    // Ensure the normal entry and its deferred scripts have been cached,
    // before creating a new offline session (the intro plays once per session).
    await online.waitForFunction(async()=>{
      const base=new URL('./',location.href).href;
      const cache=await caches.open('silvana:'+base+':v1');
      return !!await cache.match(base) &&
        !!await cache.match(base+'shared/geschichtenauswahl.js?v=6');
    },null,{timeout:20000});
    // Never open the Eiche online. The common start must prepare it itself.
    try {
      await online.waitForFunction(()=>document.getElementById('eiche-offline-status')?.textContent==='Die Eiche ist offline bereit.',null,{timeout:210000});
    } catch (error) {
      console.log('Offline preparation diagnostics:',await online.evaluate(async()=>{
        const registrations=(await navigator.serviceWorker.getRegistrations()).map(r=>({scope:r.scope,active:r.active?.state,installing:r.installing?.state,waiting:r.waiting?.state}));
        const cacheInfo=[];
        for(const name of await caches.keys()) cacheInfo.push({name,entries:(await (await caches.open(name)).keys()).length});
        return {status:document.querySelector('#eiche-offline-status')?.textContent,registrations,cacheInfo};
      }));
      throw error;
    }
    const reference=await Promise.all(files.map(async([file,mime])=>{
      const bytes=await readFile(resolve(root,file));
      return {file,mime,size:bytes.length,sha:createHash('sha256').update(bytes).digest('hex')};
    }));
    await online.close();
    await context.setOffline(true);
    const page=await context.newPage();
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.introActual.videoPlaying&&window.introActual.videoTime>0.15);
    console.log('PASS Offline-Start: Original-Würstchen-Intro spielt tatsächlich.');
    const sound=page.locator('#intro-klang');
    if(await sound.evaluate(a=>a.paused)){
      await page.getByRole('button',{name:'Ton an',exact:true}).click();
    }
    await page.waitForFunction(()=>window.introActual.audioTime>0.15);
    console.log('PASS Offline-Start: Original-Koshi-Musik spielt tatsächlich.');
    await page.waitForFunction(()=>!document.getElementById('lesebild').hidden&&document.getElementById('lesebild').naturalWidth>0&&!document.getElementById('geschichten').hidden);
    assert.ok(await page.getByRole('link',{name:'Die Eiche',exact:true}).isVisible());
    assert.ok(await page.getByRole('link',{name:'Silvana',exact:true}).isVisible());
    const results=await page.evaluate(async reference=>{
      const errors=[];
      for(const {file,mime,size,sha} of reference){
        const url=file.includes('wuerstchen')?file+'?v=blick1':file;
        const response=await fetch(url);
        const bytes=await response.arrayBuffer();
        const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
        if(response.status!==200||response.headers.get('Content-Type')!==mime||bytes.byteLength!==size||digest!==sha)errors.push(file+' original mismatch');
        if(mime.startsWith('audio/')||mime.startsWith('video/')){
          const part=await fetch(url,{headers:{Range:'bytes=5-14'}});
          if(part.status!==206||part.headers.get('Content-Type')!==mime||part.headers.get('Content-Range')!=='bytes 5-14/'+size||(await part.arrayBuffer()).byteLength!==10)errors.push(file+' range mismatch');
        }
      }
      return errors;
    },reference);
    assert.deepEqual(results,[]);
    console.log('PASS Offline: drei unveränderte Originaldateien per SHA-256, korrekte Medientypen und Bytebereiche, normale Spielauswahl.');
    // Exact Android-tablet report: intro ends, tap Eiche while offline.
    await page.getByRole('link',{name:'Die Eiche',exact:true}).click();
    await page.waitForURL(base+'die-eiche/');
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/die-eiche/sw.js'));
    await page.waitForFunction(()=>document.querySelector('.mascot img')?.naturalWidth>0);
    await page.waitForFunction(()=>document.getElementById('offline-status')?.textContent==='Die Eiche ist offline bereit.');
    await page.getByRole('link',{name:'Spiel beginnen',exact:true}).click();
    await page.waitForURL(base+'die-eiche/abschnitt-1/');
    assert.ok(await page.locator('body').innerText());
    console.log('PASS Offline-Start via gemeinsamer App: Eiche und erster Abschnitt ohne Online-Besuch erreichbar, gemeinsame Spielauswahl.');
    await page.goto(base);
    await page.getByRole('link',{name:'Silvana',exact:true}).click();
    await page.waitForURL(base+'silvana/');
    assert.ok(await page.locator('body').innerText());
    console.log('PASS Silvana bleibt über gemeinsame App offline erreichbar.');
    await context.close();
  }finally{await browser?.close();if(server.listening) await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
