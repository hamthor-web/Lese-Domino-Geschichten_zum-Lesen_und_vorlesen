"""List embedded video audio streams and levels without altering any media."""
import csv,hashlib,json,pathlib,re,subprocess,sys
root=pathlib.Path(sys.argv[1])
writer=csv.writer(sys.stdout)
writer.writerow(['path','sha256','audio_codec','duration_s','max_volume_dB','mean_volume_dB'])
for path in sorted(root.rglob('*')):
    if path.suffix.lower() not in ('.mp4','.webm'): continue
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','a','-show_entries','stream=codec_name,duration','-of','json',str(path)],text=True))['streams']
    if not streams: continue
    r=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(path),'-map','0:a:0','-af','volumedetect','-f','null','-'],capture_output=True,text=True,check=True)
    level=lambda key: (re.search(key+r':\s*([^\s]+)',r.stderr) or ['','unknown'])[1]
    writer.writerow([path.relative_to(root),hashlib.sha256(path.read_bytes()).hexdigest(),streams[0]['codec_name'],streams[0].get('duration',''),level('max_volume'),level('mean_volume')])
