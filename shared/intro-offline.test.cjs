'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {readFile} = require('node:fs/promises');
const {resolve,extname} = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {useTestProfile} = require('./browser-profile-fixture.cjs');
const root = resolve(__dirname,'..');
const files = [
  ['assets/wuerstchen-liest.mp4','video/mp4'],
  ['assets/wuerstchen-sitzt.webp','image/webp'],
  ['assets/KoshiIntro.m4a','audio/mp4']
];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png',
  '.webp':'image/webp','.mp4':'video/mp4','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  try{
    const filename=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
    if(!filename.startsWith(root+'/'))throw Error('invalid path');
    const data=await readFile(filename);
    res.writeHead(200,{'Content-Type':types[extname(filename)]||'application/octet-stream','Content-Length':data.length});
    res.end(data);
  }catch{res.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    const base=`http://127.0.0.1:${server.address().port}/`;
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
    await online.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js'),null,{timeout:150000});
    await online.goto(base+'?aktualisiert=intro-offline-test');
    // Ensure the normal entry and its deferred scripts have been cached,
    // before creating a new offline session (the intro plays once per session).
    await online.waitForFunction(async()=>{
      const cache=await caches.open('silvana:'+location.origin+'/:v1');
      return !!await cache.match(location.origin+'/') &&
        !!await cache.match(location.origin+'/shared/geschichtenauswahl.js?v=6');
    },null,{timeout:20000});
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
    await context.close();
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
