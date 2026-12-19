"""Synthesize one short line at a time with Quicklee's Mira voice."""
from pathlib import Path
import json, sys, os, subprocess, wave
base=Path('../lee/voice-cut/Mira')
if len(sys.argv)!=3: sys.exit('Usage: python3 narrate.py script.txt narration.wav')
root=Path(os.environ.get('LEE_TTS','/private/tmp/quicklee-narrator')).resolve()
sys.path.insert(0,str(root/'modules'))
import numpy as np, onnxruntime as ort
spec=json.loads((base/'voice.json').read_text())
text=[x.strip() for x in Path(sys.argv[1]).read_text().splitlines() if x.strip()]
if not text: sys.exit('The script is empty.')
js="""const {phonemize}=require('phonemizer');
(async()=>{let a=[];for(let str of JSON.parse(process.argv[1])){
let out='';for(let word of str.split(/([.,!?]+)/)){if(!word.trim())continue;
if(/^[.,!?]+$/.test(word))out+=word;else out+=' '+(await phonemize(word.trim(),'en-us')).join(' ')}
a.push(out.trim())} console.log(JSON.stringify(a))})()"""
phones=json.loads(subprocess.check_output(['node','-e',js,json.dumps(text)],cwd=root))
opt=ort.SessionOptions()
opt.intra_op_num_threads=4
model=ort.InferenceSession(str(root/'model/onnx/model_quantized.onnx'),opt,providers=['CPUExecutionProvider'])
vocab=json.loads((root/'model/tokenizer.json').read_text())['model']['vocab']
style=sum(np.fromfile(root/f'package/voices/{name}.bin',dtype='float32').reshape(-1,256)*gain for name,gain in spec['weights'].items())
segments=[np.zeros(2400)]
for i,ph in enumerate(phones):
    seq=[vocab[c] for c in ph.replace('r','ɹ').replace('ʲ','j') if c in vocab]
    if not 0<len(seq)<=509: sys.exit('Use shorter English sentences on separate lines.')
    feed={'input_ids':np.array([[0,*seq,0]],dtype=np.int64),'style':style[len(seq):len(seq)+1],'speed':np.array([[.91,.98,.95,.93,1.065,1.05,1.065,1.08,1.06,1.08,1.02,1.095,.93,.96][i]],dtype='float32')}
    y=model.run(None,feed)[0].flatten()
    nz=np.flatnonzero(abs(y)>.004)
    if not len(nz): sys.exit('Silent line. Check the script.')
    y=y[max(0,nz[0]-550):nz[-1]+1400]
    y*=min(.87/abs(y).max(),.143/np.sqrt((y*y).mean()))
    np.save(str(i),y); print(i,len(y)/24000)
    segments.extend([y,np.zeros(round(spec['pause_seconds']*24000))])
with wave.open(sys.argv[2],'wb') as out:
    out.setparams((1,2,24000,0,'NONE','NONE'))
    out.writeframes((np.clip(np.concatenate(segments),-1,1)*32765).astype('<i2').tobytes())
