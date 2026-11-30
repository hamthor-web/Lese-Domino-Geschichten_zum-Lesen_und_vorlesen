const pages=[
 {kind:'intro',heading:'Der Herbst beginnt',text:'Das Kleine Würstchen wirbelt die Herbstblätter auf. Danach schauen wir, was sich an der Eiche verändert.'},

 {kind:'read',heading:'Lies selbst',text:'Der Sommer geht vorbei. Im Oktober wird das Licht schwächer. Manchmal leuchtet es golden. Die Blätter der Eiche werden erst gelb und dann dunkelrot.'},
 {kind:'read',heading:'Lies weiter',text:'Eine Frau bleibt unter dem Baum stehen. Das warme Licht fällt auf sie. Sie schließt die Augen und freut sich.'},
 {kind:'words',heading:'Wörter trennen',prompt:'Woran erkennt man, dass es Herbst wird? Trenne erst die Buchstaben zu richtigen Wörtern! Finde dann den Satz, der nicht stimmt.',sentences:[['Das','Licht','wird','schwächer','und','golden.'],['Die','Blätter','werden','gelb','und','dunkelrot.'],['Auf','den','Eichen','wachsen','Kastanien.']]},
 {kind:'question',heading:'Was meinst du?',prompt:'Warum freut sich die Frau unter dem Baum?',choices:['Weil das Licht schön ist.','Weil es schön ruhig ist.','Weil die Farben schön sind.','Weil sie zuhause kein Brot hat.'],note:'Finde drei passende Antworten und erzähle, warum du sie gewählt hast.'},
 {kind:'rhymes',heading:'Reime finden',prompt:'Finde die Sätze, die sich reimen, und stelle sie nebeneinander oder untereinander.',items:[
  ['Die Blätter der Eiche werden rot.','Zuhause duftet es nach frischem Brot.'],
  ['Die Frau bleibt unter dem Baum stehen.','Peter will noch nicht gehen.'],
  ['Die Stare singen leise.','Die Schwalben machen sich auf die Reise.'],
  ['Der Specht sucht sein Futter.','Auf dem Tisch steht die Butter.'],
  ['Die Käfer suchen süßen Saft.','Die Eiche hat viel Kraft.']
 ]},
 {kind:'original',heading:'Geschichte anhören',text:'So verging der Sommer. Im Oktober wurde das Licht weniger intensiv und bekam manchmal einen goldenen Schimmer. Auch die Blätter der Eiche veränderten sich. Erst wurden sie etwas gelb, dann purpurrot. Eine Frau kam vorbei und badete mit geschlossenen Augen und einem sanften Lächeln im Gesicht in einem Lichtfleck, dem die Blätter etwas von ihrer goldenen Farbe geschenkt hatten.'},
 {kind:'book'}
];
const section = 8;
const saved = EicheProgress.readForVisit(section);
const wordState=pages.find(p=>p.kind==='words').sentences.map(words=>({text:words.join(''),cuts:new Set(),position:1,checked:false,solved:false,expected:(()=>{let n=0;return words.slice(0,-1).map(w=>(n+=w.length))})()}));let activeWord = saved?.activeWord ?? 0;
wordState.forEach((row, index) => {
 const previous = saved?.words?.[index];
 if (!previous) return;
 row.cuts = new Set(previous.cuts);
 row.solved = previous.solved;
 row.retry = previous.retry;
});
let current = pages[saved?.current] ? saved.current : 0;
let selectedRhyme = null;
let selectedRhymeText = saved?.selectedRhymeText ?? null;
const selectedChoices = new Set(saved?.selectedChoices);
const solvedRhymePairs = new Set(saved?.solvedRhymePairs);
let falseSentenceChoice = saved?.falseSentenceChoice ?? null;
let acornChoice = saved?.acornChoice ?? null;
const mutedFilms = saved?.mutedFilms ?? {};
function save() {
 EicheProgress.save(section, {
   current, activeWord, falseSentenceChoice, acornChoice, selectedRhymeText,
   words: wordState.map(({cuts, solved, retry}) => ({cuts: [...cuts], solved, retry})),
   mutedFilms, selectedChoices: [...selectedChoices], solvedRhymePairs: [...solvedRhymePairs]
 });
}const layout=document.querySelector('#layout'),counter=document.querySelector('#counter'),back=document.querySelector('#back'),next=document.querySelector('#next'),replaySection=document.querySelector('#replaySection');
function esc(s){return s.replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function imageBlock(){return `<figure class="visual"><img src="../../assets/die-eiche/abschnitt-8/herbst-107f52e8ab.webp" alt="Eine Frau genießt das goldene Herbstlicht unter der Eiche. Auf dem Stamm steht H&A."></figure>`}
function control(label,kind){return `<div class="story-controls"><button class="game-button" type="button" data-action="${kind}">${label}</button></div>`}
function rowsMarkup(){
 const row=wordState[activeWord], i=activeWord;
 const line=[...row.text].map((char,k)=>{
   const set=row.cuts.has(k+1);
   const button=k===row.text.length-1?'':`<button type="button" class="cut-target" data-action="cut" data-pos="${k+1}" aria-pressed="${set}" aria-label="Abstand nach Buchstabe ${k+1} ${set?'entfernen':'setzen'}">${set?'×':'•'}</button>`;
   return `<span class="split-unit${set?' cut':''}"><span>${esc(char)}</span>${button}</span>`;
 }).join('');
 return `<div class="word-row"><div class="word-prompt">Satz ${i+1} von ${wordState.length}</div>
 ${row.solved?'':`<div class="split-line">${line}</div>`}
 <p class="sentence-result">${esc(separated(row))}</p>
 <p role="status">${row.solved?'Klasse, lies deinen Satz noch einmal!':row.retry?'Lies deinen Satz noch einmal: Stimmt das so?':''}</p>
 ${row.solved?(i<wordState.length-1?`<button type="button" class="game-button sentence-check" data-action="next-sentence">Nächster Satz</button>`:''):(row.cuts.size>=row.expected.length?`<button type="button" class="game-button sentence-check" data-action="check-sentence">Satz prüfen</button>`:'')}</div>`;
}
function separated(row){
 return [...row.text].map((char,i)=>char+(row.cuts.has(i+1)?' ':'')).join('');
}
function cutsAreCorrect(row){return row.expected.length===row.cuts.size&&row.expected.every(n=>row.cuts.has(n))}
function pageSolved(){const p=pages[current];if(p.kind==='words')return wordState.every(r=>r.solved)&&falseSentenceChoice===2&&acornChoice===1;if(p.kind==='question')return [0,1,2].every(i=>selectedChoices.has(i));if(p.kind==='rhymes')return solvedRhymePairs.size===p.items.length;return true}
function refreshNavigation(){next.disabled=!pageSolved()||current===pages.length-1;next.hidden=current===pages.length-1;replaySection.hidden=pages[current].kind!=='book'||layout.querySelector('#bookTitle').hidden;replaySection.disabled=!pageSolved();}
function drawBook(){
 layout.replaceChildren(document.querySelector('#bookTransition').content.cloneNode(true));
 const clip=layout.querySelector('#bookClip');
 const bookAdvance=createEicheBookAdvance(layout.querySelector('#autumn-advance'), () => {
   if(!EichePageTurn.busy) EicheProgress.advance(8);
 });
 function revealTitle(){
   if(!clip.isConnected||clip.hidden)return;
   clip.hidden=true;
   layout.querySelector('#bookStill').hidden=false;
   layout.querySelector('#bookTitle').hidden=false;
   bookAdvance.show();
   EicheProgress.complete(section);
   refreshNavigation();
 }
 if(EicheProgress.returningToBook(section)||matchMedia('(prefers-reduced-motion: reduce)').matches){
   revealTitle();
   return;
 }
 clip.addEventListener('ended',revealTitle,{once:true});
 clip.addEventListener('error',revealTitle,{once:true});
 clip.play().catch(revealTitle);
}
function render(){const p=pages[current];let left='',right='';layout.classList.toggle('book-transition',p.kind==='book');
 layout.classList.toggle('intro',p.kind==='intro');layout.classList.toggle('exercise',p.kind==='words'||p.kind==='rhymes');
 if(p.kind==='intro'){left=`<figure class="visual"><video id="introVideo" autoplay playsinline preload="auto" src="../../assets/die-eiche/abschnitt-8/herbstblaetter.mp4" aria-label="Das Kleine Würstchen spielt mit den Herbstblättern."></video><div class="film-controls"><button class="game-button film-toggle" type="button">Noch einmal abspielen</button><button class="game-button film-sound" type="button" aria-controls="introVideo">🔊</button></div></figure>`;right=`<div class="reading-column"><h2>${p.heading}</h2><article class="story-card"><p>${p.text}</p></article></div>`}
 else if(p.kind==='original'){left=imageBlock();right=`<div class="reading-column"><h2>${p.heading}</h2><p>Und nun höre dir die Geschichte an! Viel Spaß!</p><article class="story-card"><p>${esc(p.text)}</p></article><div class="story-controls"><button class="game-button" data-action="speak">Vorlesen</button><button class="game-button" data-action="pause-speech" disabled>Pause</button><button class="game-button" data-action="stop-speech" disabled>Beenden</button></div><p class="feedback" id="feedback" role="status"></p></div>`}
 else if(p.kind==='read'){left=current===1?`<figure class="visual"><video id="oakVideo" autoplay playsinline preload="auto" src="../../assets/die-eiche/abschnitt-8/eiche-herbst.mp4" aria-label="Die Blätter der Eiche werden gelb und rot."></video><div class="film-controls"><button class="game-button film-toggle" type="button">Noch einmal abspielen</button><button class="game-button film-sound" type="button" aria-controls="oakVideo">🔊</button></div></figure>`:imageBlock();right=`<div class="reading-column"><h2>${p.heading}</h2><article class="story-card"><p>${esc(p.text)}</p></article><p class="feedback" id="feedback" role="status"></p></div>`}
 else if(p.kind==='words'){left=imageBlock();right=`<article class="activity"><h2>${p.heading}</h2><p class="prompt">Tippe auf einen Punkt zwischen zwei Buchstaben, um einen Abstand zu setzen. Tippe auf ×, um ihn zu entfernen.</p><div class="task-stack">${rowsMarkup()}</div><div id="sentence-step" hidden><p class="prompt">Alle Sätze sind richtig getrennt. Welcher Satz stimmt nicht?</p><div class="task-stack">${p.sentences.map((s,i)=>`<button class="game-button sentence-option" data-action="false-sentence" data-index="${i}" aria-pressed="${falseSentenceChoice===i}" type="button">${esc(s.join(' '))}</button>`).join('')}</div></div><p class="feedback" id="feedback" role="status"></p><div id="acorn-step" ${falseSentenceChoice===2?'':'hidden'}><p>Genau: Auf den Eichen wachsen keine Kastanien. Sondern?</p><div class="choices">${['Eichen','Eicheln','Nüsse'].map((label,i)=>`<button type="button" class="game-button" data-action="acorn" data-index="${i}" aria-pressed="${acornChoice===i}">${label}</button>`).join('')}</div><p role="status">${acornChoice===null?'':acornChoice===1?'Richtig! Auf Eichen wachsen Eicheln.':'Überlege noch einmal.'}</p></div></article>`}
 else if(p.kind==='question'){left=imageBlock();right=`<div class="reading-column"><article class="activity"><h2>${p.heading}</h2><p class="prompt">${p.prompt}</p></article><div class="answer-area"><div class="choices">${p.choices.map((c,i)=>`<button class="game-button" type="button" data-action="choice" data-choice-index="${i}" aria-pressed="${selectedChoices.has(i)}">${esc(c)}</button>`).join('')}</div><p class="small-note">${p.note}</p><p class="feedback" id="feedback" role="status"></p></div></div>`}
 else if(p.kind==='rhymes'){left=imageBlock();right=`<article class="activity"><h2>${p.heading}</h2><p class="prompt">${p.prompt}</p><p class="small-note">Tippe zwei passende Sätze nacheinander an.</p><div class="rhyme-bank">${p.items.flatMap((pair,i)=>solvedRhymePairs.has(i)?[]:pair.map(s=>({s,id:i}))).sort((a,b)=>((a.id*7+(a.s.length%7))%13)-((b.id*7+(b.s.length%7))%13)).map(x=>`<button class="rhyme-card" data-action="rhyme" data-pair="${x.id}" type="button">${esc(x.s)}</button>`).join('')}</div><div class="pair-list" id="pairList">${[...solvedRhymePairs].map(i=>`<div class="pair-row"><span>${esc(p.items[i][0])}</span><span>${esc(p.items[i][1])}</span></div>`).join('')}</div><p class="feedback" id="feedback" role="status"></p></article>`;}
 if(p.kind==='rhymes'){
   selectedRhyme = [...layout.querySelectorAll('.rhyme-card')].find(card => card.textContent === selectedRhymeText) ?? null;
   selectedRhyme?.classList.add('selected');
 }
 if(p.kind==='book')drawBook();else layout.innerHTML=left+right;if(p.kind==='words'){updateWordStep()}if(p.kind==='rhymes'&&pageSolved())layout.querySelector('#feedback').textContent='Prima! Du bist ein guter Dichter!';counter.textContent=`${current+1} / ${pages.length}`;back.disabled=current===0&&!EicheProgress.canGoBack(section);refreshNavigation();
 const video=layout.querySelector('video[autoplay]');
 if (video) {
   video.muted = mutedFilms[video.id] ?? false;
   const playback = EicheFilmControls.connect(video, video.nextElementSibling, {
     replayOnly: true,
     onMute: muted => { mutedFilms[video.id] = muted; save(); },
   });
   playback.play(true);
 }

}

function updateWordStep(){const section=document.querySelector('#sentence-step');if(!section)return;const done=wordState.every(r=>r.solved);section.hidden=!done;const f=document.querySelector('#feedback');if(done&&f&&falseSentenceChoice===null&&!f.textContent)f.textContent='Prima! Welcher Satz stimmt nicht?';refreshNavigation()}
let narration=null;
function speechControls(){
 const pause=document.querySelector('[data-action="pause-speech"]');
 if(!pause)return;
 pause.disabled=!narration;pause.textContent=narration&&speechSynthesis.paused?'Fortsetzen':'Pause';
 document.querySelector('[data-action="stop-speech"]').disabled=!narration;
}
function stopSpeech(){
 narration=null;window.speechSynthesis?.cancel();speechControls();
}
window.addEventListener('pagehide',stopSpeech);
function turn(step) {
 const target = current + step;
 if (EichePageTurn.busy || !pages[target]) return;
 stopSpeech();
 layout.querySelectorAll('video').forEach(video => video.pause());
 EichePageTurn.run(() => {
   current = target;
   save();
   render();
   window.scrollTo(0, 0);
 }, step < 0);
}
back.addEventListener('click', () => {
 if (EichePageTurn.busy) return;
 if (current === 0) EicheProgress.previousPage(section);
 else turn(-1);
});next.addEventListener('click',()=>{if(!pageSolved())return;turn(1)});replaySection.addEventListener('click', () => location.assign('?neu=1'));

document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b || EichePageTurn.busy)return;const act=b.dataset.action;
 if(act==='speak'&&'speechSynthesis' in window){
   stopSpeech();
   const utterance=new SpeechSynthesisUtterance(pages[current].text);
   utterance.lang='de-DE';utterance.onend=utterance.onerror=()=>{if(narration===utterance)stopSpeech()};
   narration=utterance;speechControls();speechSynthesis.speak(utterance);
 }
 if(act==='pause-speech'&&narration){
   if(speechSynthesis.paused)speechSynthesis.resume();else speechSynthesis.pause();
   speechControls();
 }
 if(act==='stop-speech')stopSpeech();

 if(act==='cut'){
   const row=wordState[activeWord], pos=Number(b.dataset.pos);
   if(row.cuts.has(pos))row.cuts.delete(pos);else row.cuts.add(pos);
   row.retry=false;row.solved=cutsAreCorrect(row);render();
   document.querySelector(`.cut-target[data-pos="${pos}"]`)?.focus({preventScroll:true});
 }
 if(act==='check-sentence'){
   const row=wordState[activeWord];
   row.solved=cutsAreCorrect(row);row.retry=!row.solved;
   render();document.querySelector('.word-row [role="status"]')?.scrollIntoView({block:'nearest'});
 }
 if(act==='next-sentence'&&wordState[activeWord].solved){activeWord++;render();}
 if(act==='false-sentence'){
   falseSentenceChoice=Number(b.dataset.index);acornChoice=null;render();
   if(falseSentenceChoice!==2)document.querySelector('#feedback').textContent='Lies noch einmal: Was wächst an einer Eiche?';
   else document.querySelector('#acorn-step').scrollIntoView({block:'nearest'});
 }
 if(act==='acorn'){acornChoice=Number(b.dataset.index);render();document.querySelector('#acorn-step').scrollIntoView({block:'nearest'});}

 if(act==='choice'){
   const i=Number(b.dataset.choiceIndex);
   selectedChoices.add(i);
   b.setAttribute('aria-pressed','true');
   document.querySelector('#feedback').textContent=[
     'Genau, warum denkst du das?',
     'Ja, das sehe ich auch so. Aber warum?',
     'Ja, das stimmt. Was denkst du darüber?',
     'Warum glaubst du das? Meinst du wirklich?'
   ][i];
   refreshNavigation();
 }
 if (act === 'rhyme') {
   const feedback = document.querySelector('#feedback');
   const pair = b.dataset.pair;
   if (!selectedRhyme) {
     selectedRhyme = b;
     selectedRhymeText = b.textContent;
     b.classList.add('selected');
     feedback.textContent = 'Suche den passenden Reim.';
   } else {
     if (selectedRhyme !== b && selectedRhyme.dataset.pair === pair) {
       const row = document.createElement('div');
       row.className = 'pair-row';
       row.innerHTML = `<span>${selectedRhyme.textContent}</span><span>${b.textContent}</span>`;
       document.querySelector('#pairList').append(row);
       solvedRhymePairs.add(Number(pair));
       selectedRhyme.remove();
       b.remove();
       feedback.textContent = solvedRhymePairs.size === pages[current].items.length
         ? 'Prima! Du bist ein guter Dichter!' : 'Das reimt sich!';
       refreshNavigation();
     } else if (selectedRhyme !== b) {
       feedback.textContent = 'Die Enden klingen noch nicht gleich. Versuch ein anderes Satzpaar.';
     }
     selectedRhyme.classList.remove('selected');
     selectedRhyme = selectedRhymeText = null;
   }
 }
 if (['cut','check-sentence','next-sentence','false-sentence','acorn','choice','rhyme'].includes(act)) save();
});
const infoDialog=document.querySelector('#info');
document.querySelector('#infoBtn').addEventListener('click',()=>infoDialog.showModal());
document.querySelector('#infoClose').addEventListener('click',()=>infoDialog.close());
const settingsButton=document.querySelector('#settingsButton'),settings=document.querySelector('#settings');settingsButton.addEventListener('click',()=>{settings.hidden=!settings.hidden;settingsButton.setAttribute('aria-expanded',String(!settings.hidden))});document.querySelector('#letters').addEventListener('input',e=>{document.documentElement.style.setProperty('--letters',e.target.value/100);document.querySelector('#lettersOut').value=e.target.value+' %'});document.querySelector('#boardSize').addEventListener('input',e=>{document.documentElement.style.setProperty('--board',e.target.value+'%');document.querySelector('#boardOut').value=e.target.value+' %'});render();
save();
