"""Package the two validated offline inventories, not the repository as a whole."""
import hashlib
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1]).resolve()
if out.name != 'band1':
    raise ValueError('Refusing to overwrite an unexpected output directory')
shutil.rmtree(out, ignore_errors=True)
web = out / 'assets' / 'web'
web.mkdir(parents=True)
revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()

def inventory(path, name):
    text = (root / path).read_text()
    match = re.search(r'const\s+'+ name + r'\s*=\s*(\[[\s\S]*?\]);', text)
    if not match:
        raise ValueError(f'No inventory: {path}')
    return json.loads(match[1])

oak = inventory('die-eiche/sw.js', 'files')
silvana = inventory('sw.js', 'gameFiles')
names = set(oak + silvana + [
    'assets/wuerstchen-liest.mp4', 'assets/wuerstchen-sitzt.webp', 'assets/KoshiIntro.m4a',
    'vorschau-einfuehrung/assets/fonts/OFL.txt', 'app-version.json',
    *[f'silvana/endbearbeitung-20261213/szene-{i}.mp3' for i in range(1,15)],
    'silvana/endbearbeitung-20261213/silvana.mp3',
])
names = {name + 'index.html' if not name or name.endswith('/') else name for name in names}
# Explicitly reject development content: only production inventories and current narration.
for name in sorted(names):
    p = Path(name)
    if p.is_absolute() or '..' in p.parts or '.git' in p.parts or name.endswith(('.cjs','.test.js','.md','.docx')):
        raise ValueError(f'Non-production path {name}')
    if not (root / p).is_file():
        raise FileNotFoundError(name)
    dest = web / p
    dest.parent.mkdir(parents=True, exist_ok=True)
    data = (root / p).read_bytes()
    if name.endswith(('.html','.json')):
        # GitHub Pages front matter is processed by Jekyll on the web.
        if data.startswith(b'---\n'):
            data = re.sub(rb'^---\n[\s\S]*?\n---\n', b'', data, count=1)
        data = data.replace(b'{{ site.github.build_revision }}', revision.encode())
    dest.write_bytes(data)
# Only packaging adaptations: no offline cache/download or website update required in APK.
# All original games/scripts/recordings are otherwise unchanged.
status_scripts = {
    'shared/installieren.js': 'eiche-offline-status',
    'die-eiche/offline-ready.js': 'offline-status',
    'shared/silvana-offline-ready.js': 'silvana-offline-status',
}
for path, element_id in status_scripts.items():
    (web / path).write_text(
        "'use strict';\n"
        f"(()=>{{const el=document.getElementById('{element_id}');if(el)el.textContent='Offline bereit – in der App enthalten.';}})();\n",
        encoding='utf-8')
# Word films are bundled in the APK. The mobile device may be in airplane
# mode on the very first visit; local HTTPS assets must be readable even then.
# Avoid copying these already local films into the WebView's persistent cache.
leaf_script = web / 'die-eiche/abschnitt-9/abschnitt.js'
leaf = leaf_script.read_text(encoding='utf-8')
offline_guard = "if (!navigator.onLine) throw new Error('Film fehlt im Offline-Speicher');"
cache_open = "try { cache = await caches.open(clipCacheName); } catch {}"
if leaf.count(offline_guard) != 1 or leaf.count(cache_open) != 1:
    raise ValueError('Leaf-film preparation changed; review Android adapter')
leaf = leaf.replace(offline_guard, "if (!navigator.onLine && location.hostname !== 'appassets.androidplatform.net') throw new Error('Film fehlt im Offline-Speicher');")
leaf = leaf.replace(cache_open, "if (location.hostname !== 'appassets.androidplatform.net') { try { cache = await caches.open(clipCacheName); } catch {} }")
leaf = leaf.replace("Noch nicht alle Wortfilme sind verfügbar. Bitte kurz online gehen.", "Noch nicht alle Wortfilme sind verfügbar. Tippe auf Erneut versuchen.")
leaf = leaf.replace("Dieses Video ist noch nicht verfügbar. Bitte kurz online gehen und erneut abspielen.", "Dieses Video ist noch nicht verfügbar. Tippe auf Abspielen, um es erneut zu versuchen.")
leaf_script.write_text(leaf, encoding='utf-8')
# Android-only parent information. Do not modify the public web sources.
shutil.copyfile(root/'android/datenschutz.html', web/'datenschutz.html')
info = web / 'shared/app-info.js'
s = info.read_text(encoding='utf-8')
# Retain the web information cards, including the narrator's own link.
# Native Android handles external destinations after a deliberate user action.
s = s.replace(' target="_blank"', '')
nav = '<nav aria-label="Informationen zur App">'
if s.count(nav) != 1 or s.count('</nav>') != 1:
    raise ValueError('Information dialog changed')
s = s.replace(nav, nav + """
      <a href="/datenschutz.html">Datenschutz &amp; Kontakt (offline)</a>""")
s = s.replace('</nav>', """
      <a href="https://play.google.com/store/apps/developer?id=Heike+Amthor&amp;utm_source=emea_Med">Meine Apps im Google Play Store</a>
      <a href="/vorschau-einfuehrung/assets/fonts/OFL.txt">Schriftlizenz Andika (OFL 1.1)</a>
    </nav>""")
s = s.replace('Die Website-Links benötigen Internet und öffnen eine neue Seite. Für eine Nachricht öffnet sich deine E-Mail-App. Eine Nachricht wird erst verschickt, wenn du sie dort selbst sendest.', 'Externe Links sind für Erwachsene bestimmt. Nach Bestätigung öffnen sie den Browser, Google Play oder die E-Mail-App. Dafür wird gegebenenfalls Internet benötigt. Die App selbst bleibt offline und versendet keine Nachrichten.')
info.write_text(s, encoding='utf-8')
home = web / 'index.html'
s = home.read_text(encoding='utf-8')
marker = '<div class="parent-tools">'
profile_marker = '<p id="profil-status" role="status"></p>'
if s.count(marker) != 1 or s.count(profile_marker) != 1:
    raise ValueError('Root information layout changed')
s = s.replace(marker, marker + '\n      <a id="android-privacy" class="parent-info" href="/datenschutz.html">Datenschutz</a>')
s = s.replace(profile_marker, profile_marker + '\n    <p>Ein Spitzname genügt. <a id="android-profile-privacy" href="/datenschutz.html">Datenschutz</a></p>')
home.write_text(s, encoding='utf-8')
# Include the Android-only backup module and recovery guard; keep web sources intact.
shutil.copyfile(root/'android/backup.js', web/'shared/backup.js')
s = home.read_text(encoding='utf-8')
marker = '<script src="shared/spielerprofile.js?v=2" defer></script>'
if s.count(marker) != 1: raise ValueError('Profile script changed')
s = s.replace(marker, marker + '\n  <script src="shared/backup.js" defer></script>')
marker = '<footer id="eltern-informationen" hidden>'
s = s.replace(marker, marker + '''
    <section aria-label="Spielstände sichern und wiederherstellen" class="note">
      <h2>Spielstände sichern</h2>
      <p>Für Erwachsene. Die Sicherung enthält alle Profile und Fortschritte beider Geschichten.</p>
      <p><a id="android-backup-export" class="parent-info" href="/__backup/export">Sicherung erstellen</a></p>
      <p><a id="android-backup-import" class="parent-info" href="/__backup/import">Sicherung wiederherstellen</a></p>
    </section>''')
s = s.replace('<p id="profil-status" role="status"></p>', '<p id="profil-status" role="status"></p>\n    <details><summary>Für Erwachsene: Spielstände sichern</summary><p><a href="/__backup/export">Sicherung erstellen</a></p><p><a id="android-profile-import" href="/__backup/import">Sicherung wiederherstellen</a></p></details>')
home.write_text(s, encoding='utf-8')
profile = web / 'shared/spielerprofile.js'
s = profile.read_text(encoding='utf-8')
marker = "  const prefix = 'lesegeschichten-spielstand-v1:';"
if s.count(marker) != 1: raise ValueError('Profile storage changed')
s = s.replace(marker, marker + '\n' + (root/'android/backup-recovery.js').read_text(encoding='utf-8'))
profile.write_text(s, encoding='utf-8')
# Android-only conversion: keep the original web assets byte-for-byte unchanged.
# Large High-profile H.264 and MPEG-4 Part 2 films are unreliable on some devices.
# Move MP4 metadata to the front; retain AAC unchanged whenever possible.
# Preserve transparent VP9 WebM originals (and their animated WebP fallback).
for clip in sorted(web.rglob('*.mp4')):
    probe = json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(clip)]))
    video = next(s for s in probe['streams'] if s['codec_type']=='video')
    audio = [s for s in probe['streams'] if s['codec_type']=='audio']
    w,h = video['width'],video['height']
    from fractions import Fraction
    fps = Fraction(video['r_frame_rate'])
    # For larger frames or uncommon codecs, produce wide-compatible H.264 720p,
    # no B frames, 4:2:0 and <=30 fps. Do not upscale small films.
    limit_w,limit_h = (1280,720) if w>=h else (720,1280)
    recode = video['codec_name']!='h264' or video.get('pix_fmt')!='yuv420p' or w>limit_w or h>limit_h or fps>30 or video.get('level',99)>31
    target = clip.with_suffix('.android-tmp.mp4')
    command = ['ffmpeg','-nostdin','-v','error','-y','-i',str(clip),'-map','0:v:0','-map','0:a?']
    if recode:
        ratio = min(1,limit_w/w,limit_h/h)
        nw,nh=max(2,int(w*ratio)//2*2),max(2,int(h*ratio)//2*2)
        command += ['-vf',f'scale={nw}:{nh}:flags=lanczos,setsar=1'+(',fps=30' if fps>30 else ''),'-c:v','libx264','-preset','fast','-threads','2','-crf','19','-profile:v','baseline','-level:v','3.1','-pix_fmt','yuv420p','-maxrate','5M','-bufsize','10M']
    else:
        command += ['-c:v','copy']
    command += (['-c:a','copy'] if all(a['codec_name']=='aac' for a in audio) else ['-c:a','aac','-b:a','160k'])
    command += ['-movflags','+faststart',str(target)]
    subprocess.run(command,check=True)
    converted = json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(target)]))
    assert len([a for a in converted['streams'] if a['codec_type']=='audio']) == len(audio), str(clip)
    clip.unlink()
    target.rename(clip)
    print('ANDROID_MEDIA', 'reencode' if recode else 'remux', clip.relative_to(web))
# All game UI and media still come from the production source. No obsolete files,
# native JS interfaces, network dependencies or test pages are copied.
manifest = {p.relative_to(web).as_posix(): {'size': p.stat().st_size,
              'sha256': hashlib.sha256(p.read_bytes()).hexdigest()}
            for p in sorted(web.rglob('*')) if p.is_file()}
(web / 'band1-package.json').write_text(json.dumps({'revision': revision, 'files':manifest}, indent=2))
res = out / 'res' / 'drawable-nodpi'
res.mkdir(parents=True)
shutil.copyfile(root/'android/band1-icon-512.png', res/'band1_icon.png')
print(f'BAND1_PACKAGE {revision}: {len(manifest)} files, {sum(x["size"] for x in manifest.values())} bytes; Eiche inventory {len(oak)}, Silvana {len(silvana)} + 15 current recordings')
