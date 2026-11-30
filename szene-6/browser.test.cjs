const {useTestProfile, completeSilvanaScene} = require('../shared/browser-profile-fixture.cjs');
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const live=process.env.SILVANA_BASE_URL,base=(live||'http://127.0.0.1:8768/').replace(/\/?$/,'/'),server=live?null:spawn('python3',['-m','http.server','8768','--bind','127.0.0.1'],{stdio:'ignore'});let browser;
(async()=>{
for(let i=0;i<180;i++){try{const r=await fetch(base+'szene-6/');if(r.ok&&(await r.text()).includes('scene.css?v=9'))break;}catch{}if(i===179)throw Error('Neue Szene 6 fehlt');await new Promise(r=>setTimeout(r,500));}
browser=await chromium.launch({...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {channel: 'chrome'})});const ctx=await browser.newContext({viewport:{width:1024,height:768},hasTouch:true});
await useTestProfile(ctx);await ctx.addInitScript(()=>{Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak:u=>window.__u=u,cancel:()=>{},pause:()=>{},resume:()=>{}}});Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(t){this.text=t;}}});});
const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(r.status()+' '+r.url());});await p.goto(base+'szene-6/');await p.locator('#next').waitFor();let checks=0;
async function layout(label){for(const [width,height] of [[360,800],[800,360],[412,915],[915,412],[768,1024],[1024,768]]){await p.setViewportSize({width,height});for(const [text,board] of [[100,100],[160,100],[100,160],[160,160]]){await p.evaluate(([t,b])=>{for(const [id,v] of [['textSize',t],['boardSize',b]]){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('input'));}},[text,board]);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' page overflow '+width+' '+text+'/'+board);assert.ok(await p.locator('button.primary:visible,button.secondary:visible,button.quiet:visible').evaluateAll(bs=>bs.every(b=>b.scrollHeight<=b.clientHeight+2)),label+' clipped button');assert.ok(await p.locator('[id^=promptBubble] span').evaluateAll(ss=>ss.every(s=>s.scrollHeight<=s.clientHeight+1)),label+' clipped prompt');assert.ok(await p.locator('.person-cross:visible').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().width>=48)),label+' tiny target');assert.ok(await p.locator('.question-card').evaluateAll(cards=>{for(let i=0;i+1<cards.length;i+=2){for(const sel of ['h2','.text-bubble','.selection-label','.zoom-open']){const a=cards[i].querySelector(sel).getBoundingClientRect(),b=cards[i+1].querySelector(sel).getBoundingClientRect();if(Math.abs(a.top-b.top)>2)return false;}const a=cards[i].querySelector('.zoom-open').getBoundingClientRect(),b=cards[i+1].querySelector('.zoom-open').getBoundingClientRect();if(Math.abs(a.height-b.height)>2)return false;}return true;}),label+' uneven neighbouring card rows');assert.ok(await p.locator('#completionVideo:visible').evaluateAll(videos=>videos.every(video=>{
 const {width,height}=video.getBoundingClientRect();
 return width>=48&&Math.abs(width-height)<1&&height<=innerHeight;
})),label+' distorted or oversized completion video');checks++;}}await p.setViewportSize({width:1024,height:768});await p.evaluate(()=>{for(const id of ['textSize','boardSize']){const e=document.getElementById(id);e.value=100;e.dispatchEvent(new Event('input'));}});}
async function settled(){await p.waitForFunction(()=>!document.querySelector('.flying-bubble'));}
for(const path of ['vorschau-einfuehrung/','szene-2/','szene-3/','szene-4/','szene-5/','szene-6/']){const html=await (await fetch(base+path)).text();assert.ok(html.includes('Andere Szene noch einmal spielen'),path+' menu label');assert.ok(!html.includes('<summary>Noch einmal lesen:</summary>'),path+' old label');}
await layout('Lesen');await p.locator('#next').click();await p.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth));
assert.equal(await p.locator('.question-card').count(),4);assert.match(await p.locator('.question-card').filter({has:p.locator('[data-question="1"]')}).innerText(),/Schultern/);assert.equal(await p.locator('.person-cross:visible').count(),2);assert.equal(await p.locator('#rotation,#turnLeft,#turnRight,#check').count(),0);
await layout('Beide Fragen');
async function zoom(i){const opener=p.locator('[data-zoom="'+i+'"]').first();await opener.click();assert.equal(await p.locator('#bubbleZoom').isVisible(),true);assert.match(await p.locator('#bubbleZoom .text-bubble').innerText(),[/Gold/,/Schultern/,/Klar, gerne/,/Spinnweben/][i]);await layout('Lupe '+i);await p.keyboard.press('Escape');assert.equal(await p.locator('#bubbleZoom').isVisible(),false);assert.equal(await opener.evaluate(e=>document.activeElement===e),true);}
await zoom(0);await zoom(1);await zoom(2);await zoom(3);
// Neither distractor belongs to either person.
for(const i of [2,3]){await p.locator('[data-question="'+i+'"]').click();for(const person of ['king','mayor']){await p.locator('[data-person="'+person+'"]').click();await settled();assert.equal(await p.locator('.parked').count(),0);assert.match(await p.locator('#feedback').innerText(),/passt nicht zum Text/);assert.equal(await p.locator('#next').isEnabled(),false);}}
// Choose the second question first; wrong choice returns it without hiding either question.
await p.locator('[data-question="1"]').click();await p.locator('[data-person=king]').click();await p.locator('.flying-bubble').waitFor();assert.equal(await p.locator('[data-question="0"]').isEnabled(),false);await p.waitForTimeout(800);assert.ok(await p.locator('.flying-bubble').evaluate(e=>e.getAnimations().some(a=>a.effect.getKeyframes().some(f=>String(f.transform).includes('1080deg')))),'whirl missing');await settled();assert.equal(await p.locator('.parked').count(),0);assert.equal(await p.locator('.question-card').count(),4);assert.equal(await p.locator('[data-question="1"]').getAttribute('aria-pressed'),'true');
await p.locator('[data-person=mayor]').click();await settled();assert.equal(await p.locator('#slot1 .parked').count(),1);assert.equal(await p.locator('[data-person=mayor]').isVisible(),false);assert.equal(await p.locator('[data-person=king]').isVisible(),true);await p.locator('[data-question="0"]').click();assert.equal(await p.locator('#next').isEnabled(),false);await layout('Eine abgelegt');await zoom(1);
await p.locator('[data-person=king]').click();await settled();assert.equal(await p.locator('.parked').count(),2);assert.equal(await p.locator('.person-cross:visible').count(),0);assert.equal(await p.locator('#next').isEnabled(),true);
assert.ok(await p.locator('.parked img').evaluateAll(es=>es.every(e=>getComputedStyle(e).transform.startsWith('matrix(-1,'))),'tail artwork must face right, text unchanged');assert.ok(await p.locator('.parked .text-bubble span').evaluateAll(es=>es.every(e=>getComputedStyle(e).transform==='none')));
const tips=await p.locator('.person-slot').evaluateAll(es=>{const b=document.getElementById('villageBoard').getBoundingClientRect();return es.map(e=>{const r=e.getBoundingClientRect();return {x:(r.left+r.width*.92-b.left)/b.width,y:(r.top+r.height*.93-b.top)/b.height};});});assert.ok(tips[0].x>.32&&tips[0].x<.35);assert.ok(tips[1].x>.78&&tips[1].x<.83);assert.ok(tips.every(t=>t.y>.28&&t.y<.34));await layout('Beide abgelegt');await zoom(0);
await p.locator('#back').click();await p.locator('#next').click();assert.equal(await p.locator('.parked').count(),2);assert.equal(await p.locator('.person-cross:visible').count(),0);await p.locator('#next').click();await p.locator('#audioToggle').click();assert.match(await p.evaluate(()=>window.__u.text),/Ich bezahle in Gold/);assert.doesNotMatch(await p.locator('.original').textContent(),/Am nächsten Morgen/);await p.locator('#audioToggle').click();const forward=p.locator('#scene7');
const video=p.locator('#completionVideo');
await video.waitFor();
assert.equal(await forward.isDisabled(),true);
await p.waitForFunction(()=>{const video=document.getElementById('completionVideo');return video.currentTime>0&&!video.paused;});
assert.equal(await forward.isDisabled(),true);
await p.waitForFunction(()=>document.getElementById('completionVideo').ended&&!document.getElementById('scene7').disabled);
assert.equal(await p.locator('#completionVideoFallback').isVisible(),false);
assert.equal(await forward.getAttribute('aria-label'),'Weiter zu Der König im Wald');
await layout('Abschluss');await p.locator('#again').click();await p.locator('#next').click();assert.equal(await p.locator('.parked').count(),0);assert.equal(await p.locator('.person-cross:visible').count(),2);
await p.locator('[data-question="0"]').click();await p.locator('[data-person=king]').click();await p.locator('#back').click();await p.waitForTimeout(750);await p.locator('#next').click();assert.equal(await p.locator('.parked').count(),0);
await p.emulateMedia({reducedMotion:'reduce'});await p.locator('[data-question="0"]').click();await p.locator('[data-person=mayor]').click();await settled();assert.equal(await p.locator('.parked').count(),0);await p.locator('[data-person=king]').click();await settled();assert.equal(await p.locator('.parked').count(),1);assert.equal(await p.locator('[data-person=king]').isVisible(),false);
await p.goto(base+'szene-6/?abschnitt=abschluss');
await p.waitForFunction(()=>document.getElementById('completionVideo')?.ended);
await forward.focus();
await p.keyboard.press('Enter');
await p.waitForURL('**/szene-7/');
await p.locator('h1').filter({hasText:'Der König im Wald'}).waitFor();
assert.equal(await p.locator('#audioToggle').count(),0);
await completeSilvanaScene(p, 7);
await p.goto(base+'szene-7/?abschnitt=abschluss');
await p.locator('#audioToggle').click();
assert.match(await p.evaluate(()=>window.__u.text),/^Am nächsten Morgen/);
const forestText=await p.locator('.original').textContent();
assert.match(forestText,/Die Leute aus Silvana führten ihn in den Wald/);
assert.doesNotMatch(forestText,/Ich bezahle in Gold/);
assert.deepEqual(errors,[]);console.log('PASS Szene 6: four shuffled bubbles, two distractors rejected at both targets, choose either correct first, all magnifiers with Escape/focus, no crosses over placed bubbles, mirrored tails with normal text, flight/whirl/return, cancellation/repeat/reduced motion, speech simulation, video autoplay and keyboard navigation; '+checks+' layouts');
})().then(async()=>{if(browser)await browser.close();if(server)server.kill();}).catch(async e=>{console.error(e);if(browser)await browser.close();if(server)server.kill();process.exitCode=1;});
