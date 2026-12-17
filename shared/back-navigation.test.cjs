'use strict';
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = 'http://127.0.0.1:8787/';
const server = spawn('python3',['-m','http.server','8787','--bind','127.0.0.1'],{stdio:'ignore'});
const nap = ms => new Promise(resolve=>setTimeout(resolve,ms));
async function start() {
  for (let i=0;i<60;i++) {try {if((await fetch(base)).ok)return;}catch{} await nap(200);}
  throw Error('Server unreachable');
}
async function run(browser) {
  const context = await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const page = await context.newPage();
  const back = () => page.getByRole('button',{name:/^(← )?Zurück$/});
  let serial = 0;
  await page.goto(base);
  await page.evaluate(()=>Spielerprofile.create('Navigationstest'));
  async function prepare(story,text) {
    await context.setOffline(false);
    await page.goto(base+story+'/');
    await page.getByText(text,{exact:true}).waitFor({timeout:180000});
    await context.setOffline(true);
  }
  async function seedOak(section,state) {
    await page.evaluate(({section,state})=>Spielerprofile.story('eiche','../../').write(data=>{
      (data.checkpoints??={})[section]=state;
      data.latest=section;
    }),{section,state});
    await page.goto(base+'die-eiche/abschnitt-'+section+'/?navtest='+ ++serial);
    await back().waitFor({state:'visible'});
    assert(await back().isEnabled(),'Eiche '+section+' back disabled');
  }
  async function oakState(section) {
    return page.evaluate(section=>{
      const s=Spielerprofile.story('eiche','../../').get().checkpoints[section];
      return {step:s.step,screen:s.screen,pageIndex:s.pageIndex,question:s.question,page:s.page,current:s.current,index:s.index};
    },section);
  }
  await prepare('die-eiche','Die Eiche ist offline bereit.');
  const oakCases=[
    [1,{step:4}],[2,{screen:'bookPage',pageIndex:1}],[3,{step:4}],
    [4,{page:'read2'}],[5,{page:2}],[6,{page:1,pairs:[]}],
    [7,{step:4}],[8,{current:3}],[9,{screen:'book'}],[10,{index:3,version:2}]
  ];
  for (const [section,state] of oakCases) {
    await seedOak(section,state);
    const before=await oakState(section);
    await back().tap();
    await page.waitForFunction(({section,before})=>{
      const s=Spielerprofile.story('eiche','../../').get().checkpoints[section];
      return Object.keys(before).some(key=>s[key]!==before[key]);
    },{section,before});
    const expected=await oakState(section);
    await seedOak(section,state);
    await page.goBack();
    await page.waitForFunction(({section,expected})=>{
      const s=Spielerprofile.story('eiche','../../').get().checkpoints[section];
      return Object.keys(expected).every(key=>s[key]===expected[key]);
    },{section,expected});
    assert.deepEqual(await oakState(section),expected);
    assert(page.url().includes('/abschnitt-'+section+'/'),'Skipped chapter '+section);
    console.log('PASS Eiche '+section+':',JSON.stringify(before),'->',JSON.stringify(expected),'offline button = browser back');
  }
  await seedOak(1,{step:4});
  await back().tap();
  await page.waitForFunction(()=>Spielerprofile.story('eiche','../../').get().checkpoints[1].step===3);
  await page.goBack();
  await page.waitForFunction(()=>Spielerprofile.story('eiche','../../').get().checkpoints[1].step===2);
  await page.goBack();
  await page.waitForFunction(()=>Spielerprofile.story('eiche','../../').get().checkpoints[1].step===1);
  console.log('PASS Eiche mixed and consecutive back actions');
  await prepare('silvana','Silvana ist offline bereit.');
  async function seedSilvana(scene,screen) {
    const path=scene===1?'vorschau-einfuehrung':'szene-'+scene;
    await page.evaluate(({path,screen})=>Spielerprofile.story('silvana','../').write(data=>{
      (data.scenes??={})[path]={screen};
      data.latest=path;
    }),{path,screen});
    await page.goto(base+path+'/?fortsetzen=1&navtest='+ ++serial);
    await back().waitFor({state:'visible'});
    await page.waitForFunction(screen=>history.state?.silvana?.screen===screen,screen);
  }
  for(const [scene,screen] of [[1,2],[2,3],[3,3],[4,2],[5,3],[6,3],[7,2],[8,2]]) {
    await seedSilvana(scene,screen);
    await back().tap();
    await page.waitForFunction(screen=>history.state?.silvana?.screen!==screen,screen);
    const expected=await page.evaluate(()=>history.state.silvana.screen);
    await seedSilvana(scene,screen);
    await page.goBack();
    await page.waitForFunction(expected=>history.state?.silvana?.screen===expected,expected);
    console.log('PASS Silvana '+scene+': '+screen+' -> '+expected+' offline button = browser back');
  }
  await seedSilvana(2,3);
  await back().tap();
  await page.waitForFunction(()=>history.state.silvana.screen===2);
  await page.goBack();
  await page.waitForFunction(()=>history.state.silvana.screen===1);
  console.log('PASS Silvana mixed back actions');
  await context.close();
}
(async()=>{
  let browser;
  try {await start();browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});await run(browser);}
  finally {await browser?.close();server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
