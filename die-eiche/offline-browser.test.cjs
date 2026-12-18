'use strict';
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {readFile} = require('node:fs/promises');
const {resolve,extname} = require('node:path');
const {createHash} = require('node:crypto');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {useTestProfile} = require('../shared/browser-profile-fixture.cjs');
const root = resolve(__dirname,'..');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg',
  '.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.flac':'audio/flac','.ttf':'font/ttf'};
const legacy = `
const scope=self.registration.scope;
const cacheName='die-eiche:'+scope+':v1';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(scope)||e.request.headers.has('range'))return;
 e.respondWith((async()=>{const cache=await caches.open(cacheName);try{const r=await fetch(e.request);
 if(r.ok)await cache.put(e.request,r.clone());return r;}catch{return await cache.match(e.request)||Response.error();}})());
});`;
let upgraded = false;
const localFile = path => resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
const server = createServer(async (req,res)=>{
  const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  try {
    const file = localFile(path);
    if (!file.startsWith(root+'/')) throw new Error('Invalid path');
    if (path === '/die-eiche/sw.js') console.log('SW script request, upgraded:', upgraded, req.headers['service-worker'] || '');
    const data = path==='/die-eiche/sw.js'&&!upgraded?legacy:await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
    res.end(data);
  } catch (error) {console.error('HTTP 404:',path,error.message);res.writeHead(404).end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    const base = `http://127.0.0.1:${server.address().port}/`;
    const oak = base+'die-eiche/';
    browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
    const context=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:393,height:780}});
    await useTestProfile(context);
    const page=await context.newPage();
    page.setDefaultTimeout(30000);
    page.on('pageerror',error=>console.error('PAGE ERROR:',error.message));
    page.on('console',message=>{if(['warning','error'].includes(message.type()))console.log('BROWSER:',message.text());});
    page.on('requestfailed',request=>{if(!request.url().includes('favicon'))console.log('REQUEST FAILED:',request.url(),request.failure()?.errorText);});
    await page.goto(oak);
    // Explicitly establish the old registration before the new-code migration;
    // a real existing installation already has this legacy worker.
    await page.evaluate(async()=>{
      await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
      await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Legacy worker activation timeout')),15000))]);
    });
    console.log('Legacy registration:',await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return {scope:r?.scope,active:r?.active?.scriptURL,controller:navigator.serviceWorker.controller?.scriptURL,online:navigator.onLine};}));
    await page.goto(oak+'?legacy=1');
    console.log('Legacy navigation:',await page.evaluate(()=>({url:location.href,controller:navigator.serviceWorker.controller?.scriptURL})));
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/die-eiche/sw.js'));
    await page.evaluate(async()=>{
      localStorage.setItem('offline-regression-test','preserved');
      EicheProgress.save(1,{step:0});
      await fetch(location.href);
    });
    await context.setOffline(true);
    const failed=await page.evaluate(async()=>{try{await fetch('../assets/die-eiche/abschnitt-1/winter.png');return false;}catch{return true;}});
    assert.equal(failed,true,'Old worker must demonstrate the missing sibling image offline');
    console.log('PASS Alter Worker: nicht gespeichertes Bild fehlt offline (Fehler reproduziert).');
    upgraded=true;
    await context.setOffline(false);
    // Simulate the currently published complete cache with stale replacements.
    await page.evaluate(async({base,names})=>{
      const cache=await caches.open('die-eiche:'+new URL('die-eiche/',base).href+':complete-20261217-v3');
      for(const path of names) await cache.put(new URL(path,base),new Response('old v3 media',{status:200}));
    },{base,names:["assets/die-eiche/abschnitt-7/sommer-rosenkaefer-krabbelt.mp4", "assets/die-eiche/abschnitt-7/sommer-muecken-tanzen.mp4", "assets/die-eiche/abschnitt-7/sommer-specht-haemmert.mp4", "assets/die-eiche/abschnitt-9/gold_und_mueckenschwarm.mp4", "assets/die-eiche/abschnitt-9/nebel_und_kaefer.mp4", "die-eiche/offline-ready.js", "shared/installieren.js"]});
    await page.goto(oak+'?update=1');
    try {
      await page.waitForFunction(()=>document.getElementById('offline-status')?.textContent==='Die Eiche ist offline bereit.',null,{timeout:150000});
    } catch (error) {
      console.log('Update diagnostics:', await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        const cacheInfo = [];
        for (const name of await caches.keys()) cacheInfo.push({name, entries:(await (await caches.open(name)).keys()).length});
        return {url:location.href,online:navigator.onLine,status:document.getElementById('offline-status')?.textContent,
          registration:{active:registration?.active?.state,installing:registration?.installing?.state,waiting:registration?.waiting?.state},
          controller:navigator.serviceWorker.controller?.state,cacheInfo};
      }));
      throw error;
    }
    const manifestCode=await readFile(resolve(root,'die-eiche/sw.js'),'utf8');
    const files=JSON.parse(manifestCode.match(/const files =\s*(\[[\s\S]*?\])\s*;/)[1]);
    const hashes=[];
    for (const file of files) {
      const bytes=await readFile(localFile('/'+file));
      hashes.push({file,hash:createHash('sha256').update(bytes).digest('hex')});
    }
    await context.setOffline(true);
    // New tabs and all chapters have never been opened while online.
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('.mascot img').naturalWidth>0);
    assert.equal(await page.evaluate(()=>EicheProgress.latest()),1);
    assert.equal(await page.evaluate(()=>localStorage.getItem('offline-regression-test')),'preserved');
    const cacheFailures=await page.evaluate(async({base,hashes})=>{
      const errors=[];
      for(const {file,hash} of hashes) {
        try {
          const resp=await fetch(new URL(file,base));
          if(!resp.ok) throw new Error('HTTP '+resp.status);
          const digest=await crypto.subtle.digest('SHA-256',await resp.arrayBuffer());
          const actual=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
          if(actual!==hash) throw new Error('Hash mismatch');
        } catch(e) {errors.push(file+': '+e.message);}
      }
      return errors;
    },{base,hashes});
    assert.deepEqual(cacheFailures,[]);
    console.log('PASS Offline-Inhalte: '+files.length+'/'+files.length+' vollständige Originaldateien per SHA-256 abgeglichen.');
    const range=await page.evaluate(async()=>{const r=await fetch('../assets/die-eiche/abschnitt-1/eiche-winter.mp4',{headers:{Range:'bytes=5-14'}});
      return {status:r.status,length:(await r.arrayBuffer()).byteLength,contentRange:r.headers.get('Content-Range')};});
    assert.equal(range.status,206);assert.equal(range.length,10);assert.match(range.contentRange,/^bytes 5-14\/\d+$/);
    const imageErrors=await page.evaluate(async({base,files})=>{
      const errors=[];
      for(const file of files.filter(f=>/\.(png|webp|jpg|jpeg|gif|svg)$/i.test(f))){
        const image=new Image();image.src=new URL(file,base);
        try{await image.decode();if(!image.naturalWidth) throw new Error('Empty image');}
        catch(e){errors.push(file+': '+e.message);}
      } return errors;
    },{base,files});
    assert.deepEqual(imageErrors,[]);
    console.log('PASS Offline: alle Bilddateien tatsächlich dekodiert.');
    await page.evaluate(()=>{
      for(const [name,tag,src] of [['film','video','../assets/die-eiche/abschnitt-1/eiche-winter.mp4'],['audio','audio','../assets/die-eiche/die-eiche-sprachfassung.mp3']]){
        const player=document.createElement(tag);player.id='offline-test-'+name;player.src=src;player.playsInline=true;player.controls=true;
        const button=document.createElement('button');button.id='offline-play-'+name;button.textContent='Test '+name;button.onclick=()=>player.play();
        Object.assign(button.style,{position:'fixed',top:name==='film'?'5px':'55px',left:'5px',zIndex:'2147483647',background:'white',color:'black'});
        Object.assign(player.style,{position:'fixed',width:'100px',height:'70px',bottom:'5px',right:'5px',zIndex:'2147483646'});
        document.body.append(button,player);
      }
    });
    for(const name of ['film','audio']){
      await page.locator('#offline-play-'+name).click();
      await page.waitForFunction(name=>{const p=document.querySelector('#offline-test-'+name);return p.currentTime>0&&!p.paused;},name);
      await page.locator('#offline-test-'+name).evaluate(p=>p.pause());
    }
    console.log('PASS Offline: Film und vollständige Vorleseaufnahme starten und spielen; Bytebereich korrekt.');
    const chapters=await context.newPage();
    for(let i=1;i<=10;i++){
      const errors=[];const listener=e=>errors.push(e.message);chapters.on('pageerror',listener);
      const response=await chapters.goto(oak+'abschnitt-'+i+'/',{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200);
      assert.equal(new URL(chapters.url()).pathname,'/die-eiche/abschnitt-'+i+'/');
      await chapters.waitForTimeout(300);
      assert.deepEqual(errors,[],'JavaScript in Abschnitt '+i);
      assert.ok(await chapters.locator('body').innerText());
      chapters.off('pageerror',listener);
      console.log('PASS Offline: Abschnitt '+i+' ohne vorherigen Online-Besuch geladen.');
    }
    // Actually play the five word films (not just check the cached bytes).
    // First run with internet, then revisit the solved rounds fully offline.
    const leafClips=[
      ['Frau','frau_und_igel.mp4'],['Nebel','nebel_und_kaefer.mp4'],
      ['Baum','baum_und_kraehe.mp4'],['Gold','gold_und_mueckenschwarm.mp4'],['Wind','wind.mp4']
    ];
    await context.setOffline(false);
    await chapters.goto(oak);
    await chapters.evaluate(()=>EicheProgress.save(9,{screen:'leaves',leaves:{current:0,solved:0}}));
    await chapters.goto(oak+'abschnitt-9/');
    await chapters.locator('#blatt-next').waitFor();
    for (const [word,file] of leafClips) {
      await chapters.locator('#blatt-next').click();
      const clip=chapters.locator('#blatt-film video');
      await clip.waitFor();
      assert.match(await clip.getAttribute('src'),new RegExp(file.replace('.','\\.')+'
    await chapters.goto(oak);
    await chapters.evaluate(() => EicheProgress.save(7,{step:8}));
    await chapters.goto(oak+'abschnitt-7/');
    await chapters.getByRole('heading',{name:'Kreuzworträtsel',exact:true}).waitFor();
    assert.equal(await chapters.locator('#read, #crossword-speech-status').count(),0);
    assert.equal(await chapters.locator('#clues button').count(),7);
    assert.match(await chapters.locator('#question').innerText(),/Welcher Vogel klopft gegen den Baum\?/);
    await chapters.locator('#clues button').first().click();
    await chapters.keyboard.type('SPECHT');
    assert.match(await chapters.locator('#count').innerText(),/^1 von 7/);
    await chapters.locator('#clues button').nth(1).click();
    // Android virtual keyboards may send one composing input per tap.
    // Verify that each letter moves focus and late composition events
    // from the previous field cannot alter the accepted letter.
    for (const [offset,letter] of [...'SONNE'].entries()) {
      const field=chapters.getByRole('textbox',{name:'Buchstabenfeld 7, '+(offset+2),exact:true});
      assert.ok(await field.evaluate(input=>input===document.activeElement),'Sonne: Fokus vor '+letter+' an Position '+offset);
      await field.evaluate((input,letter)=>{
        input.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
        input.value=letter;
        input.dispatchEvent(new InputEvent('input',{bubbles:true,data:letter,inputType:'insertCompositionText',isComposing:true}));
        input.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:letter}));
        if (document.activeElement!==input) {
          input.value=letter+letter;
          input.dispatchEvent(new InputEvent('input',{bubbles:true,data:letter,inputType:'insertText'}));
        }
      },letter);
      assert.equal(await field.inputValue(),letter);
    }
    assert.match(await chapters.locator('#count').innerText(),/^2 von 7/);
    await chapters.reload();
    assert.match(await chapters.locator('#count').innerText(),/^2 von 7/);
    assert.equal(await chapters.locator('#read, #crossword-speech-status').count(),0);
    for (const [clue,answer,row,column,down] of [
      [2,'EIER',0,2,true],[3,'KÜKEN',8,0,false],[4,'TAUBEN',2,5,true],
      [5,'RINDE',4,3,true],[6,'NEST',0,1,false]
    ]) {
      await chapters.locator('#clues button').nth(clue).click();
      for (const [offset,letter] of [...answer].entries()) {
        const field=chapters.getByRole('textbox',{name:'Buchstabenfeld '+(row+1+(down?offset:0))+', '+(column+1+(down?0:offset)),exact:true});
        if (await field.evaluate(input=>input.readOnly)) {
          assert.equal(await field.inputValue(),letter);
        } else {
          assert.ok(await field.evaluate(input=>input===document.activeElement),answer+' Fokus bei '+offset);
          await chapters.keyboard.insertText(letter);
          assert.equal(await field.inputValue(),letter);
        }
      }
      assert.match(await chapters.locator('#clues button').nth(clue).innerText(),/✓$/);
    }
    assert.match(await chapters.locator('#count').innerText(),/^7 von 7/);
    console.log('PASS Offline: alle sieben Kreuzworträtselwörter, automatischer Fokus inklusive mobiler Composition-Events, Kreuzungen und Spielstand.');
    await chapters.goto(oak);
    await chapters.evaluate(() => EicheProgress.save(1,{step:1,found:0}));
    await chapters.goto(oak+'abschnitt-1/');
    await chapters.locator('#search').waitFor();
    assert.equal(await chapters.locator('#search').innerText(),'Tippe im Bild auf: Wurzeln');
    for (const [width,height] of [[360,800],[768,1024],[1024,768],[1440,900]]) {
      await chapters.setViewportSize({width,height});
      for (const scale of [100,150]) {
        const layout = await chapters.evaluate(scale => {
          document.documentElement.style.setProperty('--letters',scale/100);
          const reading = document.querySelector('#reading');
          const paper = reading.closest('article');
          const question = document.querySelector('#search');
          const finds = document.querySelector('#finds');
          return {
            adjacent:question.previousElementSibling===paper && question.nextElementSibling===finds,
            questionGap:question.getBoundingClientRect().top-paper.getBoundingClientRect().bottom,
            findsGap:finds.getBoundingClientRect().top-question.getBoundingClientRect().bottom,
            larger:parseFloat(getComputedStyle(question).fontSize)>parseFloat(getComputedStyle(reading).fontSize),
            fits:question.scrollWidth<=question.clientWidth
          };
        },scale);
        assert.ok(layout.adjacent && layout.larger && layout.fits,JSON.stringify(layout));
        assert.ok(layout.questionGap>=0 && layout.questionGap<=16,JSON.stringify(layout));
        assert.ok(layout.findsGap>=0 && layout.findsGap<=16,JSON.stringify(layout));
      }
    }
    console.log('PASS Offline: Suchaufforderung direkt unter Lesetext und über Wortfeldern, größere Schrift auf vier Bildschirmgrößen bei 100 und 150 Prozent.');
    await context.close();
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
));
      await chapters.waitForFunction(()=>{const v=document.querySelector('#blatt-film video');return v?.currentTime>.08 && v.videoWidth>0;},null,{timeout:20000});
      await chapters.getByRole('button',{name:word,exact:true}).click();
      await chapters.locator('#blatt-next').waitFor();
      console.log('PASS Online: Wortfilm '+word+' lief bis zur Antwortauswahl.');
    }
    await chapters.goto(oak);
    await chapters.evaluate(()=>EicheProgress.save(9,{screen:'leaves',leaves:{current:0,solved:5}}));
    await context.setOffline(true);
    await chapters.goto(oak+'abschnitt-9/');
    for (const [word,file] of leafClips) {
      await chapters.locator('#blatt-next').click();
      const clip=chapters.locator('#blatt-film video');
      await clip.waitFor();
      assert.match(await clip.getAttribute('src'),new RegExp(file.replace('.','\\.')+'
    await chapters.goto(oak);
    await chapters.evaluate(() => EicheProgress.save(7,{step:8}));
    await chapters.goto(oak+'abschnitt-7/');
    await chapters.getByRole('heading',{name:'Kreuzworträtsel',exact:true}).waitFor();
    assert.equal(await chapters.locator('#read, #crossword-speech-status').count(),0);
    assert.equal(await chapters.locator('#clues button').count(),7);
    assert.match(await chapters.locator('#question').innerText(),/Welcher Vogel klopft gegen den Baum\?/);
    await chapters.locator('#clues button').first().click();
    await chapters.keyboard.type('SPECHT');
    assert.match(await chapters.locator('#count').innerText(),/^1 von 7/);
    await chapters.locator('#clues button').nth(1).click();
    // Android virtual keyboards may send one composing input per tap.
    // Verify that each letter moves focus and late composition events
    // from the previous field cannot alter the accepted letter.
    for (const [offset,letter] of [...'SONNE'].entries()) {
      const field=chapters.getByRole('textbox',{name:'Buchstabenfeld 7, '+(offset+2),exact:true});
      assert.ok(await field.evaluate(input=>input===document.activeElement),'Sonne: Fokus vor '+letter+' an Position '+offset);
      await field.evaluate((input,letter)=>{
        input.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
        input.value=letter;
        input.dispatchEvent(new InputEvent('input',{bubbles:true,data:letter,inputType:'insertCompositionText',isComposing:true}));
        input.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:letter}));
        if (document.activeElement!==input) {
          input.value=letter+letter;
          input.dispatchEvent(new InputEvent('input',{bubbles:true,data:letter,inputType:'insertText'}));
        }
      },letter);
      assert.equal(await field.inputValue(),letter);
    }
    assert.match(await chapters.locator('#count').innerText(),/^2 von 7/);
    await chapters.reload();
    assert.match(await chapters.locator('#count').innerText(),/^2 von 7/);
    assert.equal(await chapters.locator('#read, #crossword-speech-status').count(),0);
    for (const [clue,answer,row,column,down] of [
      [2,'EIER',0,2,true],[3,'KÜKEN',8,0,false],[4,'TAUBEN',2,5,true],
      [5,'RINDE',4,3,true],[6,'NEST',0,1,false]
    ]) {
      await chapters.locator('#clues button').nth(clue).click();
      for (const [offset,letter] of [...answer].entries()) {
        const field=chapters.getByRole('textbox',{name:'Buchstabenfeld '+(row+1+(down?offset:0))+', '+(column+1+(down?0:offset)),exact:true});
        if (await field.evaluate(input=>input.readOnly)) {
          assert.equal(await field.inputValue(),letter);
        } else {
          assert.ok(await field.evaluate(input=>input===document.activeElement),answer+' Fokus bei '+offset);
          await chapters.keyboard.insertText(letter);
          assert.equal(await field.inputValue(),letter);
        }
      }
      assert.match(await chapters.locator('#clues button').nth(clue).innerText(),/✓$/);
    }
    assert.match(await chapters.locator('#count').innerText(),/^7 von 7/);
    console.log('PASS Offline: alle sieben Kreuzworträtselwörter, automatischer Fokus inklusive mobiler Composition-Events, Kreuzungen und Spielstand.');
    await chapters.goto(oak);
    await chapters.evaluate(() => EicheProgress.save(1,{step:1,found:0}));
    await chapters.goto(oak+'abschnitt-1/');
    await chapters.locator('#search').waitFor();
    assert.equal(await chapters.locator('#search').innerText(),'Tippe im Bild auf: Wurzeln');
    for (const [width,height] of [[360,800],[768,1024],[1024,768],[1440,900]]) {
      await chapters.setViewportSize({width,height});
      for (const scale of [100,150]) {
        const layout = await chapters.evaluate(scale => {
          document.documentElement.style.setProperty('--letters',scale/100);
          const reading = document.querySelector('#reading');
          const paper = reading.closest('article');
          const question = document.querySelector('#search');
          const finds = document.querySelector('#finds');
          return {
            adjacent:question.previousElementSibling===paper && question.nextElementSibling===finds,
            questionGap:question.getBoundingClientRect().top-paper.getBoundingClientRect().bottom,
            findsGap:finds.getBoundingClientRect().top-question.getBoundingClientRect().bottom,
            larger:parseFloat(getComputedStyle(question).fontSize)>parseFloat(getComputedStyle(reading).fontSize),
            fits:question.scrollWidth<=question.clientWidth
          };
        },scale);
        assert.ok(layout.adjacent && layout.larger && layout.fits,JSON.stringify(layout));
        assert.ok(layout.questionGap>=0 && layout.questionGap<=16,JSON.stringify(layout));
        assert.ok(layout.findsGap>=0 && layout.findsGap<=16,JSON.stringify(layout));
      }
    }
    console.log('PASS Offline: Suchaufforderung direkt unter Lesetext und über Wortfeldern, größere Schrift auf vier Bildschirmgrößen bei 100 und 150 Prozent.');
    await context.close();
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
));
      await chapters.waitForFunction(()=>{const v=document.querySelector('#blatt-film video');return v?.currentTime>.08 && v.videoWidth>0;},null,{timeout:20000});
      await chapters.waitForFunction(()=>document.querySelector('#blatt-film video')?.ended,null,{timeout:30000});
      console.log('PASS Offline-Wiederholung: Wortfilm '+word+' vollständig abgespielt.');
    }
    // The crossword itself must work offline without browser speech synthesis.
    await chapters.goto(oak);
    await chapters.evaluate(() => EicheProgress.save(7,{step:8}));
    await chapters.goto(oak+'abschnitt-7/');
    await chapters.getByRole('heading',{name:'Kreuzworträtsel',exact:true}).waitFor();
    assert.equal(await chapters.locator('#read, #crossword-speech-status').count(),0);
    assert.equal(await chapters.locator('#clues button').count(),7);
    assert.match(await chapters.locator('#question').innerText(),/Welcher Vogel klopft gegen den Baum\?/);
    await chapters.locator('#clues button').first().click();
    await chapters.keyboard.type('SPECHT');
    assert.match(await chapters.locator('#count').innerText(),/^1 von 7/);
    await chapters.locator('#clues button').nth(1).click();
    // Android virtual keyboards may send one composing input per tap.
    // Verify that each letter moves focus and late composition events
    // from the previous field cannot alter the accepted letter.
    for (const [offset,letter] of [...'SONNE'].entries()) {
      const field=chapters.getByRole('textbox',{name:'Buchstabenfeld 7, '+(offset+2),exact:true});
      assert.ok(await field.evaluate(input=>input===document.activeElement),'Sonne: Fokus vor '+letter+' an Position '+offset);
      await field.evaluate((input,letter)=>{
        input.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
        input.value=letter;
        input.dispatchEvent(new InputEvent('input',{bubbles:true,data:letter,inputType:'insertCompositionText',isComposing:true}));
        input.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:letter}));
        if (document.activeElement!==input) {
          input.value=letter+letter;
          input.dispatchEvent(new InputEvent('input',{bubbles:true,data:letter,inputType:'insertText'}));
        }
      },letter);
      assert.equal(await field.inputValue(),letter);
    }
    assert.match(await chapters.locator('#count').innerText(),/^2 von 7/);
    await chapters.reload();
    assert.match(await chapters.locator('#count').innerText(),/^2 von 7/);
    assert.equal(await chapters.locator('#read, #crossword-speech-status').count(),0);
    for (const [clue,answer,row,column,down] of [
      [2,'EIER',0,2,true],[3,'KÜKEN',8,0,false],[4,'TAUBEN',2,5,true],
      [5,'RINDE',4,3,true],[6,'NEST',0,1,false]
    ]) {
      await chapters.locator('#clues button').nth(clue).click();
      for (const [offset,letter] of [...answer].entries()) {
        const field=chapters.getByRole('textbox',{name:'Buchstabenfeld '+(row+1+(down?offset:0))+', '+(column+1+(down?0:offset)),exact:true});
        if (await field.evaluate(input=>input.readOnly)) {
          assert.equal(await field.inputValue(),letter);
        } else {
          assert.ok(await field.evaluate(input=>input===document.activeElement),answer+' Fokus bei '+offset);
          await chapters.keyboard.insertText(letter);
          assert.equal(await field.inputValue(),letter);
        }
      }
      assert.match(await chapters.locator('#clues button').nth(clue).innerText(),/✓$/);
    }
    assert.match(await chapters.locator('#count').innerText(),/^7 von 7/);
    console.log('PASS Offline: alle sieben Kreuzworträtselwörter, automatischer Fokus inklusive mobiler Composition-Events, Kreuzungen und Spielstand.');
    await chapters.goto(oak);
    await chapters.evaluate(() => EicheProgress.save(1,{step:1,found:0}));
    await chapters.goto(oak+'abschnitt-1/');
    await chapters.locator('#search').waitFor();
    assert.equal(await chapters.locator('#search').innerText(),'Tippe im Bild auf: Wurzeln');
    for (const [width,height] of [[360,800],[768,1024],[1024,768],[1440,900]]) {
      await chapters.setViewportSize({width,height});
      for (const scale of [100,150]) {
        const layout = await chapters.evaluate(scale => {
          document.documentElement.style.setProperty('--letters',scale/100);
          const reading = document.querySelector('#reading');
          const paper = reading.closest('article');
          const question = document.querySelector('#search');
          const finds = document.querySelector('#finds');
          return {
            adjacent:question.previousElementSibling===paper && question.nextElementSibling===finds,
            questionGap:question.getBoundingClientRect().top-paper.getBoundingClientRect().bottom,
            findsGap:finds.getBoundingClientRect().top-question.getBoundingClientRect().bottom,
            larger:parseFloat(getComputedStyle(question).fontSize)>parseFloat(getComputedStyle(reading).fontSize),
            fits:question.scrollWidth<=question.clientWidth
          };
        },scale);
        assert.ok(layout.adjacent && layout.larger && layout.fits,JSON.stringify(layout));
        assert.ok(layout.questionGap>=0 && layout.questionGap<=16,JSON.stringify(layout));
        assert.ok(layout.findsGap>=0 && layout.findsGap<=16,JSON.stringify(layout));
      }
    }
    console.log('PASS Offline: Suchaufforderung direkt unter Lesetext und über Wortfeldern, größere Schrift auf vier Bildschirmgrößen bei 100 und 150 Prozent.');
    await context.close();
  } finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(err=>{console.error(err);process.exitCode=1;});
