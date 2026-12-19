package de.heikeamthor.lesegeschichten;

import android.app.*;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.SystemClock;
import java.util.concurrent.*;
import org.json.*;

public final class OfflineCheck extends Instrumentation {
    private MainActivity activity;
    @Override public void onCreate(Bundle args) { super.onCreate(args); start(); }
    private void require(boolean value,String what) { if(!value)throw new AssertionError(what); }
    private String js(String script) throws Exception {
        CompletableFuture<String> result = new CompletableFuture<>();
        runOnMainSync(()->activity.web.evaluateJavascript(script,result::complete));
        return result.get(15,TimeUnit.SECONDS);
    }
    private void await(String expression,String label) throws Exception {
        await(expression,label,30000);
    }
    private void await(String expression,String label,long timeout) throws Exception {
        long end=SystemClock.elapsedRealtime()+timeout;
        String last="";
        do {
            last=js("Boolean("+expression+")");
            if("true".equals(last))return;
            SystemClock.sleep(250);
        } while(SystemClock.elapsedRealtime()<end);
        throw new AssertionError(label+" last="+last+" URL="+js("location.href"));
    }
    private void launched() {
        Intent intent=getTargetContext().getPackageManager().getLaunchIntentForPackage(getTargetContext().getPackageName());
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity=(MainActivity)startActivitySync(intent);
    }
    private void load(String path) throws Exception {
        runOnMainSync(()->activity.web.loadUrl("https://appassets.androidplatform.net/"+path));
        String target="/"+path;
        await("location.pathname === "+JSONObject.quote(target)+" && document.readyState==='complete' && document.body.innerText.trim().length>0",target);
        require(!js("document.body.innerText.slice(0,200)").contains("Asset not found"),"Missing document "+path);
    }
    private void print(String s) { android.util.Log.i("Band1Test",s); sendStatus(0, bundle("stream","\n"+s+"\n")); }
    private Bundle bundle(String key,String val) { Bundle b=new Bundle();b.putString(key,val);return b; }
    private void checkInfoLinks(boolean silvana) throws Exception {
        String[] common = {"https://lesespiele.heike-amthor.de/", "https://lesespiele.heike-amthor.de/impressum",
            "https://lesespiele.heike-amthor.de/datenschutz", "https://play.google.com/store/apps/developer?id=Heike+Amthor&utm_source=emea_Med",
            "mailto:lesespiele.heike.amthor@gmx.de", "https://appassets.androidplatform.net/datenschutz.html",
            "https://appassets.androidplatform.net/vorschau-einfuehrung/assets/fonts/OFL.txt"};
        for (String url:common) await("[...document.querySelectorAll('#appInfo a')].some(a=>a.href==="+JSONObject.quote(url)+" && a.target!=='_blank')","Info link "+url);
        require(("true".equals(js("[...document.querySelectorAll('#appInfo a')].some(a=>a.href==='https://www.nadine-weder.de/')")))==silvana,"Narrator link only in Silvana");
        require(MainActivity.externalIntent("https://example.com/")==null &&
            MainActivity.externalIntent("https://lesespiele.heike-amthor.de.evil.test/")==null &&
            MainActivity.externalIntent("mailto:lesespiele.heike.amthor@gmx.de?body=x")==null,"Non-allowlisted routes denied");
        for (String url:common) if (!url.startsWith(MainActivity.ROOT)) {
            Intent i=MainActivity.externalIntent(url);
            require(i!=null && url.equals(i.getDataString()) &&
              (url.startsWith("mailto:") ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW).equals(i.getAction()),"External intent "+url);
        }
        require(Intent.ACTION_VIEW.equals(MainActivity.externalIntent("https://www.nadine-weder.de/").getAction()),"Narrator external intent");
        require(activity.response(android.net.Uri.parse("https://www.nadine-weder.de/"),"GET",java.util.Collections.emptyMap()).getStatusCode()==403,"External WebView network blocked");
        print("PASS information card destinations, exact native intent allowlist and blocked external WebView request");
    }
    private void safeControl(String selector) throws Exception {
        await("document.querySelector("+JSONObject.quote(selector)+") && document.querySelector("+JSONObject.quote(selector)+").getBoundingClientRect().height>0","Control exists "+selector);
        js("document.querySelector("+JSONObject.quote(selector)+").scrollIntoView({block:'nearest'})");
        await("(()=>{let e=document.querySelector("+JSONObject.quote(selector)+"),r=e.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()","Unobstructed control "+selector);
        java.util.concurrent.atomic.AtomicBoolean safe = new java.util.concurrent.atomic.AtomicBoolean();
        runOnMainSync(()->{
            int[] p=new int[2]; activity.web.getLocationOnScreen(p);
            android.view.WindowInsets insets=activity.web.getRootWindowInsets();
            if(android.os.Build.VERSION.SDK_INT>=30){
                android.graphics.Insets b=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout());
                android.graphics.Rect bounds=activity.getWindowManager().getCurrentWindowMetrics().getBounds();
                safe.set(p[0]>=bounds.left+b.left && p[1]>=bounds.top+b.top &&
                    p[0]+activity.web.getWidth()<=bounds.right-b.right && p[1]+activity.web.getHeight()<=bounds.bottom-b.bottom);
            } else safe.set(true);
        });
        require(safe.get(),"Native WebView overlaps system bar: "+selector);
        print("PASS reachable control in safe native viewport: "+selector);
    }
    private void checkOakNarration(int section) throws Exception {
        String group=".eiche-narration-controls";
        String read=group+" > button:nth-child(1)", pause=group+" > button:nth-child(2)", end=group+" > button:nth-child(3)";
        String audio="document.querySelector('audio[hidden]')";
        await("!!document.querySelector("+JSONObject.quote(read)+") && !document.querySelector('audio[controls]') && getComputedStyle(document.querySelector("+JSONObject.quote(read)+")).backgroundImage.includes('knetrahmen.webp')","Eiche clay narration buttons "+section);
        safeControl(read);
        js("document.querySelector("+JSONObject.quote(read)+").click()");
        await(audio+" && "+audio+".currentTime>0.1 && !"+audio+".paused","Actual offline narration "+section);
        js("document.querySelector("+JSONObject.quote(pause)+").click()");
        await(audio+".paused && document.querySelector("+JSONObject.quote(pause)+").textContent==='Fortsetzen'","Pause "+section);
        js("document.querySelector("+JSONObject.quote(pause)+").click()");
        await("!"+audio+".paused","Resume "+section);
        js("document.querySelector("+JSONObject.quote(end)+").click()");
        await(audio+".paused && "+audio+".currentTime===0 && document.querySelector("+JSONObject.quote(end)+").disabled","Stop and reset "+section);
        js("document.querySelector("+JSONObject.quote(read)+").click()");
        await("!"+audio+".paused && "+audio+".currentTime>0.1","Replay "+section);
        js("document.querySelector("+JSONObject.quote(end)+").click()");
        print("PASS Eiche clay narration controls, actual playback, pause/resume, stop and replay: section "+section);
    }
    private void oakNarrationChapters() throws Exception {
        load("die-eiche/abschnitt-1/");
        js("step=6;render()");
        checkOakNarration(1);
        load("die-eiche/abschnitt-2/");
        js("showScreen('readPage')");
        checkOakNarration(2);
        load("die-eiche/abschnitt-3/");
        js("step=7;render()");
        checkOakNarration(3);
    }
    private void allVideoPlayback() throws Exception {
        load("");
        await("!document.querySelector('#geschichten').hidden","Story selection before media audit");
        // Test actual decoded frames, in the same WebView and local HTTPS handler as gameplay.
        js("window.videoAuditDone=false;window.videoAuditResults=[];window.expectedVideos=0;(async()=>{try{let m=await(await fetch('/band1-package.json')).json();let paths=Object.keys(m.files).filter(p=>p.endsWith('.mp4')||p.endsWith('.webm'));window.expectedVideos=paths.length;for(let path of paths){let v=document.createElement('video');v.muted=true;v.playsInline=true;v.style.cssText='position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#fff;z-index:99999';document.body.append(v);let frames=0;let active=true;let done=false;let error='';try{await Promise.race([new Promise((resolve,reject)=>{let tick=()=>{if(!active)return;frames++;if(frames>=2&&v.currentTime>0.04&&v.videoWidth>0)resolve();else v.requestVideoFrameCallback(tick)};v.addEventListener('error',()=>reject(Error('media '+v.error?.code+' '+v.error?.message)),{once:true});v.requestVideoFrameCallback(tick);v.src='/'+path.split('/').map(encodeURIComponent).join('/');v.play().catch(reject)}),new Promise((_,reject)=>setTimeout(()=>reject(Error('no decoded frames')),12000))]);done=true}catch(e){error=String(e)}finally{active=false;v.pause();v.removeAttribute('src');v.load();v.remove()}window.videoAuditResults.push({path,ok:done,frames,error})}}catch(e){window.videoAuditResults.push({ok:false,error:String(e)})}finally{window.videoAuditDone=true}})()");
        await("window.videoAuditDone===true","Decode every video in offline Android WebView",600000);
        JSONArray result=new JSONArray(js("window.videoAuditResults"));
        int expected=Integer.parseInt(js("window.expectedVideos"));
        require(expected>=40 && result.length()==expected,"Incomplete video inventory");
        java.util.List<String> errors=new java.util.ArrayList<>();
        for(int i=0;i<result.length();i++){JSONObject item=result.getJSONObject(i);print(item.toString());if(!item.optBoolean("ok"))errors.add(item.toString());}
        require(errors.isEmpty(),"Video decode failures: "+errors);
        print("PASS actual decoded frames for "+expected+" bundled MP4/WebM files");
    }
    private void leafRound(String word,String clip) throws Exception {
        String video="document.querySelector('#blatt-film video')";
        await(video+"?.dataset.source?.endsWith("+JSONObject.quote(clip)+") && "+video+"?.currentTime>0.08 && "+video+"?.videoWidth>0 && "+video+"?.src.startsWith('blob:')","Actual local video playing "+word,30000);
        js(video+".playbackRate=4");
        await(video+"?.ended && document.querySelectorAll('.leaf-choice').length===3 && !document.querySelector('#blatt-answers').hidden","Three word choices "+word,30000);
        require("true".equals(js("document.querySelector('#blatt-next').hidden")),"Next shown before choosing "+word);
        js("[...document.querySelectorAll('.leaf-choice')].find(b=>b.getAttribute('aria-label')==="+JSONObject.quote(word)+").click()");
        await("!document.querySelector('#blatt-next').hidden && !EichePageTurn.busy","Round solved "+word);
        print("PASS offline leaf film, three choices and correct answer: "+word);
    }
    private void leafRegression() throws Exception {
        load("die-eiche/");
        js("EicheProgress.save(9,{screen:'leaves',leaves:{current:0,solved:0}})");
        load("die-eiche/abschnitt-9/");
        await("!document.querySelector('#blatt-next').disabled && !document.querySelector('#blatt-next').hidden","All five bundled leaf clips ready on a first offline visit",60000);
        String[][] rounds={{"Frau","frau_und_igel.mp4"},{"Nebel","nebel_und_kaefer.mp4"},{"Baum","baum_und_kraehe.mp4"},{"Gold","gold_und_mueckenschwarm.mp4"},{"Wind","wind.mp4"}};
        for(String[] round:rounds) {
            js("document.querySelector('#blatt-next').click()");
            leafRound(round[0],round[1]);
        }
        js("document.querySelector('#blatt-back').click()");
        leafRound("Gold","gold_und_mueckenschwarm.mp4");
        js("document.querySelector('#blatt-next').click()");
        leafRound("Wind","wind.mp4");
        // Native system Back triggers the same document's history/popstate guard.
        runOnMainSync(()->activity.onBackPressed());
        leafRound("Gold","gold_und_mueckenschwarm.mp4");
        print("PASS leaf Back button and native Back both restore the immediately previous round");
        load("die-eiche/");
        js("EicheProgress.save(9,{screen:'leaves',leaves:{current:0,solved:5}})");
        load("die-eiche/abschnitt-9/");
        await("!document.querySelector('#blatt-next').disabled && !document.querySelector('#blatt-next').hidden","New offline visit ready");
        for(String[] round:rounds) {
            js("document.querySelector('#blatt-next').click()");
            leafRound(round[0],round[1]);
        }
        print("PASS all previously solved leaf rounds replay offline after new visit");
    }
    private void otherOakRegression() throws Exception {
        load("die-eiche/");
        js("EicheProgress.save(1,{step:1,found:0})");
        load("die-eiche/abschnitt-1/");
        await("document.querySelector('#search')?.textContent.includes('Wurzeln')","Highlighted question");
        safeControl("#settingsBtn");
        js("document.querySelector('#settingsBtn').click()");
        await("!document.querySelector('#settings').hidden","Size control opens");
        js("document.querySelector('#settingsBtn').click()");
        js("document.querySelector('#zone-roots').dispatchEvent(new MouseEvent('click',{bubbles:true}))");
        await("document.querySelector('#clip').currentSrc.includes('roots.mp4') && document.querySelector('#clip').currentTime>0.08 && document.querySelector('#clip').classList.contains('visible')","Actual Wurzeln feedback video");
        await("!document.querySelector('#back').disabled","Wurzeln film finished");
        load("die-eiche/");
        js("EicheProgress.save(1,{step:3,found:3})");
        load("die-eiche/abschnitt-1/");
        for (String film:new String[]{"socks","banana","eiche-winter"}) {
            String label=film.equals("socks")?"Wollsocken":film.equals("banana")?"Bananen":"von früher";
            js("[...document.querySelectorAll('.dream-answer button')].find(b=>b.querySelector('.button-label > span')?.textContent.includes("+JSONObject.quote(label)+")).click()");
            await("document.querySelector('#clip').currentSrc.includes("+JSONObject.quote(film+".mp4")+") && document.querySelector('#clip').currentTime>0.08 && document.querySelector('#clip').classList.contains('visible')","Dream film "+film);
            await("!document.querySelector('#back').disabled","Dream film finished "+film,45000);
        }
        print("PASS Wurzeln, Wollsocken, Bananen and correct dream in actual game");
        load("die-eiche/");
        js("EicheProgress.save(1,{step:6,found:3,dreamCorrect:true})");
        load("die-eiche/abschnitt-1/");
        await("!document.querySelector('#next').disabled && !EichePageTurn.busy","Ready for chapter transition");
        js("document.querySelector('#next').click()");
        await("document.querySelector('#clip').currentSrc.includes('abschnittsuebergang_wuerstchen_oeffnet_buch_mit_ton.mp4') && document.querySelector('#clip').currentTime>0.08 && document.querySelector('#clip').classList.contains('visible')","Actual chapter transition movie");
        await("!document.querySelector('#bookAdvance').hidden","Chapter transition finished",45000);
        print("PASS actual Und wie geht es weiter movie");
        load("die-eiche/");
        js("EicheProgress.save(1,{step:1,found:0})");
        load("die-eiche/abschnitt-1/");
        require("true".equals(js("document.querySelector('#search').previousElementSibling===document.querySelector('#reading').closest('article') && document.querySelector('#search').nextElementSibling===document.querySelector('#finds') && parseFloat(getComputedStyle(document.querySelector('#search')).fontSize)>parseFloat(getComputedStyle(document.querySelector('#reading')).fontSize)")),"Question order / size");
        load("die-eiche/");
        js("EicheProgress.save(7,{step:8})");
        load("die-eiche/abschnitt-7/");
        await("document.querySelector('#clues button') && document.querySelector('#question')?.textContent.includes('Vogel')","Crossword");
        js("document.querySelector('#clues button').click()");
        for(char letter:"SPECHT".toCharArray()){
            js("(()=>{let f=document.activeElement; f.value="+JSONObject.quote(String.valueOf(letter))+"; f.dispatchEvent(new InputEvent('input',{bubbles:true,data:"+JSONObject.quote(String.valueOf(letter))+",inputType:'insertText'}))})()");
        }
        await("document.querySelector('#count').textContent.startsWith('1 von 7')","SPECHT solved, advancing focus");
        js("document.querySelectorAll('#clues button')[1].click()");
        for(char letter:"SONNE".toCharArray()){
            String value=JSONObject.quote(String.valueOf(letter));
            js("(()=>{let f=document.activeElement;f.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));f.value="+value+";f.dispatchEvent(new InputEvent('input',{bubbles:true,data:"+value+",inputType:'insertCompositionText',isComposing:true}));f.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:"+value+"}))})()");
        }
        await("document.querySelector('#count').textContent.startsWith('2 von 7')","SONNE solved, composition focus");
        print("PASS question placement and crossword sequential input / composition in Android WebView");
    }
    @Override public void onStart() {
        try {
            require(getTargetContext().checkSelfPermission("android.permission.INTERNET")==PackageManager.PERMISSION_DENIED,"Unexpected Internet permission");
            launched();
            await("location.pathname==='/' && document.readyState==='complete' && document.querySelector('#spielerprofile').open","Clean first launch/profile");
            js("document.querySelector('#profil-name').value='Android CI';document.querySelector('#profil-anlegen').requestSubmit()");
            await("!document.querySelector('#spielerprofile').open && document.querySelector('#profil-wechsel').textContent.includes('Android CI')","Create profile");
            await("document.querySelector('#begrüßung').readyState>=1 && document.querySelector('#begrüßung').videoWidth>0","Intro video metadata");
            await("document.querySelector('#intro-klang').readyState>=1 && document.querySelector('#intro-klang').duration>0","Koshi music metadata");
            await("!document.querySelector('#geschichten').hidden && document.querySelector('#begrüßung').currentTime>0","Intro played and story choice appears");
            print("PASS first start, profile, intro video and music, no Internet permission");
            safeControl("#android-privacy");
            js("document.querySelector('#android-privacy').click()");
            await("location.pathname==='/datenschutz.html' && document.querySelector('#privacy-public')?.href==='https://lesespiele.heike-amthor.de/datenschutz' && document.body.innerText.includes('Speicherdauer und Löschen')","Offline privacy policy");
            js("document.querySelector('#privacy-back').click()");
            await("location.pathname==='/' && document.querySelector('#profil-wechsel')?.textContent.includes('Android CI')","Return from privacy to retained profile");
            await("!document.querySelector('#geschichten').hidden","Story selection after privacy");
            print("PASS local privacy policy link, offline reading and retained profile on return");
            js("document.querySelector('a[href=\"die-eiche/\"]').click()");
            await("location.pathname==='/die-eiche/' && document.readyState==='complete' && !!document.querySelector('#eiche-restart')","Offline Eiche selection");
            js("document.querySelector('#appInfoButton').click()");
            await("document.querySelector('#appInfo').open && [...document.querySelectorAll('#appInfo a')].some(a=>a.pathname==='/datenschutz.html')","Eiche privacy link");
            checkInfoLinks(false);
            js("document.querySelector('#appInfo form button').click()");
            checkOakNarration(0);
            js("document.querySelector('#eiche-restart').click()");
            await("location.pathname==='/die-eiche/abschnitt-1/' && document.readyState==='complete'","Start Eiche");
            print("PASS Eiche navigates from root to first section");
            oakNarrationChapters();
            load("");
            js("document.querySelector('a[href=\"silvana/\"]').click()");
            await("location.pathname==='/silvana/' && document.readyState==='complete' && !!document.querySelector('#silvana-restart')","Offline Silvana selection");
            js("document.querySelector('#appInfoButton').click()");
            await("document.querySelector('#appInfo').open && [...document.querySelectorAll('#appInfo a')].some(a=>a.pathname==='/datenschutz.html')","Silvana privacy link");
            checkInfoLinks(true);
            js("document.querySelector('#appInfo form button').click()");
            await("!!document.querySelector('#silvana-listen')","Silvana narration control");
            js("document.querySelector('#silvana-listen').click()");
            await("speech.state==='playing'","Silvana narration starts");
            SystemClock.sleep(1200);
            require("true".equals(js("speech.state==='playing'")),"Silvana narration stopped or failed");
            js("document.querySelector('#silvana-listen').click()");
            await("speech.state==='paused'","Silvana narration pause");
            js("document.querySelector('#silvana-restart').click()");
            await("location.pathname==='/vorschau-einfuehrung/' && document.readyState==='complete'","Start Silvana");
            print("PASS Silvana navigates from root to first scene");
            allVideoPlayback();
            leafRegression();
            otherOakRegression();
            // Direct visits are availability tests, not proofs that each puzzle has been solved.
            for(int i=1;i<=10;i++) load("die-eiche/abschnitt-"+i+"/");
            for(int i=2;i<=14;i++) load("szene-"+i+"/");
            print("PASS direct HTML loads for 10 Eiche chapters and 14 Silvana scenes");
            load("");
            // Check every bundled resource via the actual WebView's HTTPS interceptor.
            // Use actual GET bytes and SHA-256, not HEAD headers, which Android WebView omits.
            js("window.auditDone=false;window.auditResult=null; (async()=>{try{let m=await (await fetch('/band1-package.json')).json();let bad=[];let total=0;let count=0;for(let [p,v] of Object.entries(m.files)){let url='/'+p.split('/').map(encodeURIComponent).join('/');let r=await fetch(url);let b=await r.arrayBuffer();let sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(!r.ok||b.byteLength!==v.size||sha!==v.sha256)bad.push(p+':'+r.status+':'+b.byteLength);total+=b.byteLength;count++}let range=await fetch('/assets/KoshiIntro.m4a',{headers:{Range:'bytes=0-31'}});let b=await range.arrayBuffer();window.auditResult={count,total,badCount:bad.length,bad:bad.slice(0,20),range:range.status,bytes:b.byteLength};}catch(e){window.auditResult={error:String(e)}}finally{window.auditDone=true}})()");
            await("window.auditDone===true","Asset byte/hash inventory check",180000);
            JSONObject check=new JSONObject(js("window.auditResult"));
            require(!check.has("error") && check.getInt("count")>=379 && check.getInt("badCount")==0 && check.getInt("range")==206 && check.getInt("bytes")==32,"Inventory/range "+check);
            print("PASS runtime GET byte count and SHA-256 for all packaged resources and 206 media range: "+check);
            await("document.querySelector('#profil-wechsel').textContent.includes('Android CI')","Persistent profile");
            runOnMainSync(()->activity.setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE));
            await("innerWidth>innerHeight && document.querySelector('#profil-wechsel').textContent.includes('Android CI')","Landscape");
            runOnMainSync(()->activity.setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
            await("innerHeight>innerWidth","Portrait");
            print("PASS orientations and retained profile; visual/device acceptance not covered");
            require(Intent.ACTION_CREATE_DOCUMENT.equals(MainActivity.backupIntent(true).getAction()) &&
                    Intent.ACTION_OPEN_DOCUMENT.equals(MainActivity.backupIntent(false).getAction()),"Storage Access Framework intents");
            js("Spielerprofile.create('Android CI Zweites');Spielerprofile.story('silvana','/').write(d=>{d.latest='szene-5';d.scenes={'szene-5':{screen:'read'}};d.unlocked=[1,2]})");
            String raw=new JSONArray("["+js("Band1Backup.exportText()")+"]").getString(0);
            byte[] wrapped=MainActivity.wrapBackup(raw);
            require(raw.equals(MainActivity.unwrapBackup(wrapped)),"Backup native checksum round trip");
            try { MainActivity.unwrapBackup(new byte[]{1,2,3});throw new AssertionError("Corrupt backup accepted"); } catch (AssertionError e) {throw e;} catch (Exception expected) {}
            JSONObject data=new JSONObject(raw);
            require(data.getJSONArray("profiles").length()==2,"Both profiles exported");
            require("false".equals(js("Band1Backup.preview('{}').ok")),"Invalid import rejected");
            require("true".equals(js("Band1Backup.preview("+JSONObject.quote(raw)+").ok")),"Backup preview valid");
            js("Band1Backup.cancel()");
            require("false".equals(js("Band1Backup.apply().ok")),"Cancelled import cannot apply");
            js("Spielerprofile.remove(Spielerprofile.active().id)");
            require("true".equals(js("Band1Backup.preview("+JSONObject.quote(raw)+").ok && Band1Backup.apply().ok")),"Restore both profiles");
            String restored=new JSONArray("["+js("Band1Backup.exportText()")+"]").getString(0);
            require(data.getJSONArray("profiles").toString().equals(new JSONObject(restored).getJSONArray("profiles").toString()),"Restored profiles and full progress exactly equal");
            print("PASS Android backup: two profiles, all story states round trip, checksum, corrupt file rejection, cancellation and SAF intent types");

            finish(Activity.RESULT_OK,bundle("stream","\nBAND1_ACCEPTANCE=PASS\n"));
        }catch(Throwable failure){
            String detail=android.util.Log.getStackTraceString(failure);
            android.util.Log.e("Band1Test",detail);
            finish(Activity.RESULT_CANCELED,bundle("stream","\nBAND1_ACCEPTANCE=FAIL\n"+detail));
        }
    }
}
