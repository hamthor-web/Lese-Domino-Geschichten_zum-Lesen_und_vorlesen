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

public final class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String ROOT = "https://" + HOST + "/";
    public WebView web;
    static boolean local(Uri u) {
        return "https".equals(u.getScheme()) && HOST.equals(u.getHost()) &&
                u.getPort() == -1 && u.getUserInfo() == null;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(242,233,220));
        // Target 36 enforces edge-to-edge. Respect cutout and system bars in both orientations.
        web.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets safe = insets.getInsets(android.view.WindowInsets.Type.systemBars() | android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        setContentView(web);
        web.requestApplyInsets();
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
                if (local(request.getUrl())) return false;
                // The only permitted external destination is the public privacy policy,
                // opened in the device browser, never in the app WebView.
                if (request.isForMainFrame() && request.hasGesture() &&
                        (ROOT + "datenschutz.html").equals(w.getUrl()) &&
                        "https://lesespiele.heike-amthor.de/datenschutz".equals(request.getUrl().toString())) {
                    new AlertDialog.Builder(MainActivity.this)
                        .setTitle("Für Erwachsene")
                        .setMessage("Die öffentliche Datenschutzerklärung im Browser öffnen? Dazu wird eine Internetverbindung benötigt.")
                        .setNegativeButton("Abbrechen", null)
                        .setPositiveButton("Im Browser öffnen", (d, which) -> {
                            try { startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl())); }
                            catch (ActivityNotFoundException ex) { Toast.makeText(MainActivity.this, "Kein Browser verfügbar.", Toast.LENGTH_SHORT).show(); }
                        }).show();
                } else if (request.isForMainFrame()) {
                    Toast.makeText(MainActivity.this, "Externe Links sind gesperrt.", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest request) {
                return response(request.getUrl(), request.getMethod(), request.getRequestHeaders());
            }
        });
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        if (state == null || web.restoreState(state) == null) web.loadUrl(ROOT);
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
