'use strict';
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const {resolve,extname}=require('node:path');
const {createHash}=require('node:crypto');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {useTestProfile}=require('./browser-profile-fixture.cjs');
const {observeNarration,verifyNarrationControls}=require('./browser-narration-fixture.cjs');
const root=resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg',
  '.gif':'image/gif','.svg':'image/svg+xml','.webp':'image/webp','.mp4':'video/mp4',
  '.m4a':'audio/mp4','.mp3':'audio/mpeg','.ttf':'font/ttf'};
const localFile=path=>resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
const server=createServer(async(req,res)=>{
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  try{
    const filename=localFile(path);
    if(!filename.startsWith(root+'/'))throw Error('invalid path');
    const data=await readFile(filename);
    res.writeHead(200,{'Content-Type':types[extname(filename)]||'application/octet-stream','Content-Length':data.length});
    res.end(req.method==='HEAD'?undefined:data);
  }catch{res.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    const base=`http://127.0.0.1:${server.address().port}/`;
    const code=await readFile(resolve(root,'sw.js'),'utf8');
    const files=JSON.parse(code.match(/const gameFiles =\s*(\[[\s\S]*?\])\s*;/)[1]);
    const reference=await Promise.all(files.map(async file=>{
      const bytes=await readFile(localFile('/'+file));
      return {file,sha:createHash('sha256').update(bytes).digest('hex')};
    }));
    browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
    const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:412,height:915}});
    await useTestProfile(context);
    await observeNarration(context);
    const online=await context.newPage();
    // Simulate cached v2 files before v3 installs. They must be fetched anew,
    // not copied from the preceding cache; all hashes below cover these paths.
    await online.goto(base+'app-version.json');
    await online.evaluate(async base=>{
      const cache=await caches.open('silvana:'+base+':game-20261217-v2');
      for(const path of ['szene-3/', 'szene-3/answers.js', 'silvana/', 'shared/silvana-offline-ready.js']){
        await cache.put(new URL(path,base),new Response('old v2 content',{status:200}));
      }
    },base);
    await online.goto(base+'silvana/');
    await online.waitForFunction(()=>document.getElementById('silvana-offline-status')?.textContent==='Silvana ist offline bereit.',null,{timeout:240000});
    await online.evaluate(()=>{
      Spielerprofile.story('silvana','../').write(data=>{
        data.unlocked=[1];
        data.scenes={'vorschau-einfuehrung':{complete:true}};
        data.latest='vorschau-einfuehrung';
      });
    });
    await online.close();
    await context.setOffline(true);
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'silvana/');
    await page.waitForFunction(()=>document.getElementById('silvana-offline-status')?.textContent==='Silvana ist offline bereit.');
    assert.equal(await page.evaluate(()=>Spielerprofile.story('silvana','../').get().latest),'vorschau-einfuehrung');
    const fileErrors=await page.evaluate(async({base,reference})=>{
      const errors=[];
      for(const{file,sha}of reference){
        try{
          const r=await fetch(new URL(file,base));
          if(!r.ok)throw Error('HTTP '+r.status);
          const digest=await crypto.subtle.digest('SHA-256',await r.arrayBuffer());
          const actual=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
          if(actual!==sha)throw Error('Hash mismatch');
        }catch(e){errors.push(file+': '+e.message);}
      }return errors;
    },{base,reference});
    assert.deepEqual(fileErrors,[]);
    console.log('PASS Offline: '+files.length+'/'+files.length+' vollständige Spiel- und Mediendateien per SHA-256 abgeglichen; Spielstand erhalten.');
    // Actual reported failure: none of these tasks was visited online.
    await page.goto(base+'szene-2/');
    await page.locator('#next').click();
    for(const word of ['Stoff','Wege']){
      await page.locator('[data-answer="'+word+'"]').click();
      await page.waitForFunction(()=>[...document.querySelectorAll('.crate-preview')].every(b=>!b.disabled));
    }
    await page.locator('[data-answer="Marktplatz"]').click();
    await page.locator('.weather-choice').first().waitFor({state:'visible'});
    await page.waitForFunction(()=>[...document.querySelectorAll('.roll-gif')].every(i=>i.complete&&i.naturalWidth>0));
    assert.equal(await page.locator('.roll-gif').evaluateAll(images=>new Set(images.map(i=>i.src)).size),1);
    await page.locator('[data-zoom="sun"]').click();
    await page.waitForFunction(()=>document.getElementById('zoomImage').naturalWidth>0);
    await page.locator('#closeZoom').click();
    await page.locator('[data-answer="sun"]').click();
    await page.waitForFunction(()=>document.querySelector('[data-motion="closing"]'));
    await page.waitForFunction(()=>document.querySelector('[data-motion="shaking"]'));
    await page.waitForFunction(()=>document.querySelector('[data-motion="opening"]'));
    await page.waitForFunction(()=>[...document.querySelectorAll('.weather-choice')].every(b=>!b.disabled));
    assert.ok(await page.locator('[data-answer="sun"]').isVisible());
    assert.doesNotMatch(await page.locator('#feedback').innerText(),/nicht geladen/);
    await page.locator('[data-answer="rain"]').click();
    await verifyNarrationControls(page,'#audio',2,/^Vier Straßen voller Schlaglöcher/,{finish:false});
    await page.locator('#scene3').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.getElementById('nextAnimation').ended,null,{timeout:20000});
    await page.locator('#scene3').click();
    await page.waitForURL('**/szene-3/');
    await page.locator('#next').waitFor();
    console.log('PASS Offline: alle Kisten, beide Originalrollen, Lupe, falsche Wetterantwort und erneutes Öffnen, richtige Antwort, exakt das Vorlesen und der Weiter-Film bis Szene 3.');
    // Explicitly test the HEAD/no-store transitions, not only raw file loads.
    for(const i of [9,10,11]){
      await page.evaluate(i=>{
        Spielerprofile.story('silvana','../').write(data=>{
          data.unlocked=Array.from({length:14},(_,n)=>n+1);
          (data.scenes??={})['szene-'+i]={screen:'finish',complete:true};
          data.latest='szene-'+i;
        });
      },i);
      await page.goto(base+'szene-'+i+'/?abschnitt=abschluss&offline-probe='+i);
      const next=page.locator('#nextScene');
      await next.waitFor({state:'visible'});
      await next.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>{const b=document.getElementById('nextScene');return b&&!b.disabled;},null,{timeout:30000});
      if(!/Weiter zur nächsten Szene/.test(await next.getAttribute('aria-label')||'')){
        await next.click();
        await page.waitForFunction(()=>{const b=document.getElementById('nextScene');return b&&!b.disabled&&b.getAttribute('aria-label')==='Weiter zur nächsten Szene';},null,{timeout:30000});
      }
      await next.click();
      await page.waitForURL(url=>url.pathname==='/szene-'+(i+1)+'/');
      console.log('PASS Offline: echter Szenenwechsel '+i+' → '+(i+1)+' einschließlich HEAD-Prüfung.');
    }
    for(let i=1;i<=14;i++){
      const path=i===1?'vorschau-einfuehrung':'szene-'+i;
      const response=await page.goto(base+path+'/?einstieg=1',{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200);
      assert.equal(new URL(page.url()).pathname,'/'+path+'/');
      await page.locator('h1:visible').first().waitFor();
      await page.waitForTimeout(250);
      console.log('PASS Offline: Szene '+i+' geladen (vorher nicht online besucht).');
    }
    assert.deepEqual(errors,[]);
    await context.close();
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
