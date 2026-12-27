from pathlib import Path
import zipfile
with zipfile.ZipFile('Lebanon-3D.zip','w',zipfile.ZIP_DEFLATED,compresslevel=2) as bundle:
 for name in ['Play Lebanon.cmd','play.py','README.md','LICENSES.md','dist','reports']:
  p=Path(name)
  for f in p.rglob('*') if p.is_dir() else [p]:
   if f.is_file():bundle.write(f,compress_type=zipfile.ZIP_STORED if f.suffix=='.gz' else zipfile.ZIP_DEFLATED)
with zipfile.ZipFile('Lebanon-3D.zip') as archive:
 assert archive.testzip() is None
 print(len(archive.namelist()),Path('Lebanon-3D.zip').stat().st_size)
