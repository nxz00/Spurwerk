"""Rebuild large third-party Android assets after a source-only checkout."""
import base64, hashlib, json, shutil, subprocess, sys, tempfile, tarfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
root=Path(__file__).resolve().parents[1]
web=root/'Server/wwwroot'
assets=root/'AndroidStudio/app/src/main/assets'
def verify(p,h):
    if hashlib.sha256(p.read_bytes()).hexdigest()!=h:raise ValueError('Checksum: '+p.name)
def get(url,path,h=None):
    subprocess.run(['curl','-fsSL','--retry','3',url,'-o',str(path)],check=True)
    if h:verify(path,h)
with tempfile.TemporaryDirectory() as work:
    tmp=Path(work)
    if not (web/'tf.min.js').exists():
        get('https://registry.npmjs.org/@tensorflow/tfjs/-/tfjs-4.22.0.tgz',tmp/'tf.tgz')
        with tarfile.open(tmp/'tf.tgz') as f:
            (tmp/'tf.min.js').write_bytes(f.extractfile('package/dist/tf.min.js').read())
        verify(tmp/'tf.min.js','300dfae273d20b4046f46a06d735688f03675a807561e9bcb5f664eb2f3d2831')
        shutil.copy(tmp/'tf.min.js',web)
    if not (web/'mobilenet.js').exists():
        url='https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_0.50_224/'
        get(url+'model.json',tmp/'model.json','05585075b20a58659c7950d6978c68fdcfde670194ab1109a34ca6aad4bbb9ef')
        data=json.loads((tmp/'model.json').read_text())
        paths=[p for group in data['weightsManifest'] for p in group['paths']]
        with ThreadPoolExecutor(4) as pool:list(pool.map(lambda p:get(url+p,tmp/p),paths))
        js="""const fs=require('fs'),m=require('./model.json')
const bytes=Buffer.concat(m.weightsManifest.flatMap(g=>g.paths.map(p=>fs.readFileSync(p))))
const spec={modelTopology:m.modelTopology,weightSpecs:m.weightsManifest.flatMap(g=>g.weights)}
fs.writeFileSync('mobilenet.js','const network='+JSON.stringify(spec)+";const weights64='"+bytes.toString('base64')+"'")"""
        subprocess.run(['node','-e',js],check=True,cwd=tmp)
        verify(tmp/'mobilenet.js','cce2283971a67a36a0706acab7f5185c09e7cff433a16519e498f400796c60e8')
        shutil.copy(tmp/'mobilenet.js',web)
    if not (assets/'cars.onnx').exists():
        for ext,h in [('onnx','4ef0ff3d7a87a06511e10a546fc94d1ad2b6c8097819c556a0b228fb12d77b8a'),('pth','99e73cd7591a6c3ecad07b50515af50759fa95e5833fa7ddb066f716ab229b76')]:
            name='vehicle_classifier.'+ext
            get('https://huggingface.co/Jordo23/vehicle-classifier/resolve/main/'+name,tmp/name,h)
        subprocess.run([sys.executable,str(root/'tools/vehicles/convert.py')],cwd=tmp,check=True)
        shutil.copy(tmp/'cars.onnx',assets)
    if not (assets/'catalog.json').exists():
        import gzip
        (assets/'catalog.json').write_bytes(gzip.decompress((root/'tools/vehicles/catalog.json.gz').read_bytes()))
print('Ready')
