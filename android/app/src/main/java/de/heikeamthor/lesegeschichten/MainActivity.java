package de.heikeamthor.lesegeschichten;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.regex.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.json.JSONObject;
import org.json.JSONArray;

public final class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String ROOT = "https://" + HOST + "/";
    public WebView web;
    private static final int EXPORT_BACKUP = 410, IMPORT_BACKUP = 411;
    private static final int MAX_BACKUP_FILE = 4 * 1024 * 1024;
    private byte[] pendingExport;
    private boolean backupBusy, clearBackupHistory;
    static boolean local(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) &&
                u.getPort() == -1 && u.getUserInfo() == null;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(242,233,220));
        // Inset the native container, not the WebView: CSS viewport and hit testing
        // must both begin below the status bar and end above navigation/IME.
        android.widget.FrameLayout safeRoot = new android.widget.FrameLayout(this);
        safeRoot.setBackgroundColor(Color.rgb(242,233,220));
        safeRoot.addView(web, new android.widget.FrameLayout.LayoutParams(
                android.view.ViewGroup.LayoutParams.MATCH_PARENT, android.view.ViewGroup.LayoutParams.MATCH_PARENT));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            safeRoot.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets safe = insets.getInsets(android.view.WindowInsets.Type.systemBars() |
                        android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
        }
        setContentView(safeRoot);
        safeRoot.requestApplyInsets();
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                String target = request.getUrl().toString();
                if (target.startsWith(ROOT + "__backup/")) {
                    if (request.isForMainFrame() && request.hasGesture() && ROOT.equals(w.getUrl()) && !backupBusy) {
                        if ((ROOT + "__backup/export").equals(target)) startBackupExport();
                        else if ((ROOT + "__backup/import").equals(target)) startBackupImport();
                    }
                    return true;
                }
                if (local(request.getUrl())) return false;
                // External links are exact allowlisted destinations only. They are never
                // loaded in WebView; require a foreground gesture from a bundled page.
                Intent external = externalIntent(target);
                String source = w.getUrl();
                if (request.isForMainFrame() && request.hasGesture() && source != null &&
                        local(Uri.parse(source)) && external != null) {
                    boolean mail = Intent.ACTION_SENDTO.equals(external.getAction());
                    new AlertDialog.Builder(MainActivity.this)
                        .setTitle("Für Erwachsene")
                        .setMessage(mail ? "Die E-Mail-App öffnen? Es wird keine Nachricht automatisch gesendet." :
                            "Die App verlassen und diesen Link öffnen? Dazu wird eine Internetverbindung benötigt.\\n\\n" + target)
                        .setNegativeButton("Abbrechen", null)
                        .setPositiveButton("Öffnen", (d, which) -> {
                            try { startActivity(external); }
                            catch (ActivityNotFoundException ex) { Toast.makeText(MainActivity.this, "Keine passende App verfügbar.", Toast.LENGTH_SHORT).show(); }
                        }).show();
                } else if (request.isForMainFrame()) {
                    Toast.makeText(MainActivity.this, "Externer Link nicht freigegeben.", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
            @Override public void onPageFinished(WebView w, String url) {
                if (clearBackupHistory && ROOT.equals(url)) { w.clearHistory(); clearBackupHistory = false; }
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                return response(request.getUrl(), request.getMethod(), request.getRequestHeaders());
            }
        });
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        if (state == null || web.restoreState(state) == null) web.loadUrl(ROOT);
    }

    static Intent externalIntent(String target) {
        switch (target) {
            case "https://lesespiele.heike-amthor.de/":
            case "https://lesespiele.heike-amthor.de/impressum":
            case "https://lesespiele.heike-amthor.de/datenschutz":
            case "https://www.nadine-weder.de/":
            case "https://play.google.com/store/apps/developer?id=Heike+Amthor&utm_source=emea_Med":
                return new Intent(Intent.ACTION_VIEW, Uri.parse(target));
            case "mailto:lesespiele.heike.amthor@gmx.de":
                return new Intent(Intent.ACTION_SENDTO, Uri.parse(target));
            default: return null;
        }
    }

    private void backupMessage(String message) {
        if (!isFinishing() && !isDestroyed()) Toast.makeText(this,message,Toast.LENGTH_LONG).show();
    }
    static Intent backupIntent(boolean export) {
        Intent i = new Intent(export ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        // Some system file providers label JSON as text/plain or octet-stream.
        i.setType(export ? "application/json" : "*/*");
        if (export) i.putExtra(Intent.EXTRA_TITLE,"Lesegeschichten-Band1-Sicherung.json");
        return i;
    }
    static String checksum(String text) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
        StringBuilder s = new StringBuilder();
        for (byte b:digest) s.append(String.format(Locale.ROOT,"%02x",b & 255));
        return s.toString();
    }
    static byte[] wrapBackup(String payload) throws Exception {
        JSONObject doc = new JSONObject();
        doc.put("format","lesegeschichten-band1-backup");
        doc.put("sha256",checksum(payload));
        doc.put("payload",payload);
        byte[] bytes = doc.toString().getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BACKUP_FILE) throw new IOException("Backup too large");
        return bytes;
    }
    static String unwrapBackup(byte[] bytes) throws Exception {
        if (bytes.length > MAX_BACKUP_FILE) throw new IOException("Backup too large");
        JSONObject doc = new JSONObject(new String(bytes,StandardCharsets.UTF_8));
        String payload=doc.getString("payload");
        if (!"lesegeschichten-band1-backup".equals(doc.getString("format")) ||
                !checksum(payload).equals(doc.getString("sha256"))) throw new IOException("Invalid backup");
        return payload;
    }
    private void startBackupExport() {
        backupBusy=true;
        new AlertDialog.Builder(this).setTitle("Für Erwachsene: Sicherung")
            .setMessage("Alle Profilnamen und Spielstände beider Geschichten werden in einer unverschlüsselten Datei gespeichert. Sie wählen den Speicherort selbst.")
            .setNegativeButton("Abbrechen",(d,w)->backupBusy=false)
            .setOnCancelListener(d->backupBusy=false)
            .setPositiveButton("Speicherort wählen",(d,w)->{
                web.evaluateJavascript("(()=>{try{return Band1Backup.exportText()}catch(e){return null}})()", result->{
                    try {
                        Object value=new JSONArray("["+result+"]").get(0);
                        if (!(value instanceof String)) throw new IOException("Backup unavailable");
                        pendingExport=wrapBackup((String)value);
                        startActivityForResult(backupIntent(true),EXPORT_BACKUP);
                    } catch(Exception ex) {
                        pendingExport=null;backupBusy=false;backupMessage("Sicherung konnte nicht erstellt werden.");
                    }
                });
            }).show();
    }
    private void startBackupImport() {
        backupBusy=true;
        try { startActivityForResult(backupIntent(false),IMPORT_BACKUP); }
        catch(ActivityNotFoundException ex){backupBusy=false;backupMessage("Keine Dateiauswahl verfügbar.");}
    }
    private byte[] readBackup(Uri uri) throws IOException {
        try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            if(in==null)throw new IOException("No input");
            byte[] buffer=new byte[8192];int n;
            while((n=in.read(buffer))!=-1) {
                if(out.size()+n>MAX_BACKUP_FILE)throw new IOException("Backup too large");
                out.write(buffer,0,n);
            }
            return out.toByteArray();
        }
    }
    @Override protected void onActivityResult(int requestCode,int resultCode,Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        if(requestCode!=EXPORT_BACKUP&&requestCode!=IMPORT_BACKUP)return;
        if(resultCode!=RESULT_OK||data==null||data.getData()==null){
            pendingExport=null;backupBusy=false;return;
        }
        Uri uri=data.getData();
        if(requestCode==EXPORT_BACKUP) {
            byte[] bytes=pendingExport;pendingExport=null;
            new Thread(()->{
                boolean ok=false;
                if(bytes!=null)try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                    if(out==null)throw new IOException("No output");
                    out.write(bytes);out.flush();ok=true;
                }catch(Exception ignored){ok=false;}
                final boolean success=ok;
                runOnUiThread(()->{backupBusy=false;backupMessage(success?"Sicherung gespeichert.":"Sicherung fehlgeschlagen. Bitte erneut versuchen.");});
            },"band1-backup-write").start();
        }else{
            backupBusy=true;
            new Thread(()->{
                try {
                    String payload=unwrapBackup(readBackup(uri));
                    runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())reviewBackup(payload);});
                }catch(Exception ex){
                    runOnUiThread(()->{backupBusy=false;backupMessage("Sicherungsdatei ungültig oder nicht lesbar. Spielstände unverändert.");});
                }
            },"band1-backup-read").start();
        }
    }
    private void reviewBackup(String payload) {
        if(!ROOT.equals(web.getUrl())) {backupBusy=false;return;}
        web.evaluateJavascript("Band1Backup.preview("+JSONObject.quote(payload)+")", result->{
            try {
                JSONObject preview=new JSONObject(result);
                if(!preview.optBoolean("ok"))throw new IOException("Invalid backup");
                int count=preview.getInt("count");
                new AlertDialog.Builder(this).setTitle("Spielstände wiederherstellen?")
                    .setMessage("Die Sicherung enthält "+count+" Profil(e). Alle vorhandenen Profile und Spielstände beider Geschichten werden ersetzt. Möchten Sie wirklich fortfahren?")
                    .setNegativeButton("Abbrechen",(d,w)->cancelBackup())
                    .setOnCancelListener(d->cancelBackup())
                    .setPositiveButton("Alle ersetzen",(d,w)->{
                        if(!ROOT.equals(web.getUrl())) {cancelBackup();return;}
                        web.evaluateJavascript("Band1Backup.apply()", answer->{
                            backupBusy=false;
                            if("{\"ok\":true}".equals(answer)){
                                clearBackupHistory=true;
                                // Fresh root document and no prior story history after restoring.
                                web.loadUrl(ROOT);
                                backupMessage("Sicherung wiederhergestellt. Bitte wählen Sie ein Profil.");
                            }else{
                                backupMessage("Wiederherstellung fehlgeschlagen. Bitte App erneut öffnen.");
                            }
                        });
                    }).show();
            } catch(Exception ex){cancelBackup();backupMessage("Sicherungsdatei ungültig. Spielstände unverändert.");}
        });
    }
    private void cancelBackup() {
        backupBusy=false;
        if(ROOT.equals(web.getUrl()))web.evaluateJavascript("Band1Backup.cancel()",null);
    }

    private boolean backInProgress;
    private void goBack() {
        if (backInProgress || isFinishing() || isDestroyed()) return;
        String url = web.getUrl();
        if (url == null || !local(Uri.parse(url)) ||
                !url.startsWith(ROOT + "die-eiche/abschnitt-")) {
            backThroughHistory();
            return;
        }
        // Eiche's in-game back action is authoritative inside a chapter.
        // WebView can skip synthetic history entries when the OS invokes Back.
        backInProgress = true;
        web.evaluateJavascript("window.EicheProgress?.handleNativeBack?.() === true", result -> {
            backInProgress = false;
            if (!"true".equals(result) && !isFinishing() && !isDestroyed() &&
                    Objects.equals(url, web.getUrl())) backThroughHistory();
        });
    }
    private void backThroughHistory() { if (web.canGoBack()) web.goBack(); else finish(); }
    // API 26–32 only: API 33+ uses the registered OnBackInvokedCallback above.
    @android.annotation.SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() { goBack(); }
    @Override protected void onSaveInstanceState(Bundle bundle) { web.saveState(bundle); super.onSaveInstanceState(bundle); }
    @Override protected void onPause() {
        web.evaluateJavascript("document.querySelectorAll('audio,video').forEach(m=>{if(!m.paused)m.pause()})", null);
        web.onPause();
        super.onPause();
    }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { web.stopLoading(); web.destroy(); super.onDestroy(); }
    static String mime(String p) {
        String ext = p.substring(p.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "html": return "text/html";
            case "js": return "application/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "webp": return "image/webp";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "gif": return "image/gif";
            case "ttf": return "font/ttf";
            case "mp3": return "audio/mpeg";
            case "m4a": return "audio/mp4";
            case "flac": return "audio/flac";
            case "wav": return "audio/wav";
            case "ogg": return "audio/ogg";
            case "mp4": return "video/mp4";
            case "webm": return "video/webm";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }
    static WebResourceResponse error(int code, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", code, reason, Collections.emptyMap(),
            new ByteArrayInputStream(reason.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
    WebResourceResponse response(Uri u, String method, Map<String,String> headers) {
        if (!local(u)) return error(403, "Blocked external request");
        if (!method.equals("GET") && !method.equals("HEAD")) return error(405, "Method not allowed");
        String path = u.getPath();
        if (path == null || !path.startsWith("/") || path.contains("\\") || path.indexOf(0) >= 0) return error(400, "Invalid path");
        for (String segment : path.split("/")) {
            if (segment.equals(".") || segment.equals("..")) return error(400, "Invalid path");
        }
        if (path.endsWith("/")) path += "index.html";
        String file = "web" + path;
        try {
            // ACCESS_RANDOM supports media seeking without materialising whole recordings in RAM.
            InputStream input = getAssets().open(file, AssetManager.ACCESS_RANDOM);
            long length;
            try (android.content.res.AssetFileDescriptor fd = getAssets().openFd(file)) { length = fd.getLength(); }
            catch (IOException compressed) { length = input.available(); }
            String type = mime(file);
            String charset = type.startsWith("text/") || type.contains("javascript") || type.contains("json") || type.contains("svg") ? "UTF-8" : null;
            HashMap<String,String> h = new HashMap<>();
            h.put("Accept-Ranges","bytes");
            h.put("Cache-Control","no-store");
            h.put("X-Content-Type-Options","nosniff");
            String range = null;
            for (Map.Entry<String,String> e : headers.entrySet()) if ("Range".equalsIgnoreCase(e.getKey())) range = e.getValue();
            long start = 0, end = length-1;
            int code = 200;
            if (range != null) {
                Matcher m = Pattern.compile("bytes=(\\d*)-(\\d*)").matcher(range);
                try {
                    if (!m.matches() || length == 0 || (m.group(1).isEmpty() && m.group(2).isEmpty())) throw new IllegalArgumentException();
                    if (m.group(1).isEmpty()) { long n=Long.parseLong(m.group(2)); if(n<=0)throw new IllegalArgumentException(); start=Math.max(0,length-n); }
                    else { start = Long.parseLong(m.group(1)); if (!m.group(2).isEmpty()) end=Math.min(end,Long.parseLong(m.group(2))); }
                    if(start>=length || start>end)throw new IllegalArgumentException();
                } catch (IllegalArgumentException ex) {
                    input.close(); h.put("Content-Range","bytes */"+length);
                    return new WebResourceResponse(type,charset,416,"Range Not Satisfiable",h,new ByteArrayInputStream(new byte[0]));
                }
                code=206;
                h.put("Content-Range","bytes "+start+"-"+end+"/"+length);
            }
            long count=end-start+1;
            h.put("Content-Length", Long.toString(count));
            if (method.equals("HEAD")) { input.close(); input = new ByteArrayInputStream(new byte[0]); }
            else {
                long remaining = start;
                while (remaining > 0) { long skipped=input.skip(remaining); if(skipped<=0){if(input.read()<0)throw new EOFException();skipped=1;} remaining -= skipped; }
                input = new Bounded(input, count);
            }
            return new WebResourceResponse(type, charset, code, code==206?"Partial Content":"OK", h,input);
        } catch (IOException ex) {
            android.util.Log.e("Band1Assets", "Unavailable in APK: "+file,ex);
            return error(404, "Asset not found");
        }
    }
    static final class Bounded extends FilterInputStream {
        long left;
        Bounded(InputStream in,long length) {super(in);left=length;}
        @Override public int read() throws IOException { if(left==0)return -1;int n=super.read();if(n>=0)left--;return n; }
        @Override public int read(byte[] b,int off,int len) throws IOException { if(len==0)return 0;if(left==0)return -1;int n=super.read(b,off,(int)Math.min(left,len));if(n>0)left-=n;return n; }
        @Override public long skip(long n) throws IOException {long k=super.skip(Math.min(left,n));left-=k;return k;}
        @Override public int available() throws IOException {return (int)Math.min(left,super.available());}
    }
}
