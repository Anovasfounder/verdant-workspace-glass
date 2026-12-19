import os,sys,subprocess,json,wave,re,pathlib
root=pathlib.Path(os.getenv("LEE_TTS","/private/tmp/quicklee-narrator"))
sys.path.insert(0,str(root/'modules'))
import numpy as np,onnxruntime as ort
cues=json.load(open('cues.json'))
text=[x[-1] for x in cues]
js="""const {phonemize}=require('phonemizer');
(async()=>{let a=[];for(let str of JSON.parse(process.argv[1])){
let out='';for(let word of str.split(/([.,!?]+)/)){if(!word.trim())continue;
if(/^[.,!?]+$/.test(word))out+=word;else out+=' '+(await phonemize(word.trim(),'en-us')).join(' ')}
a.push(out.trim())} console.log(JSON.stringify(a))})()"""
ps=json.loads(subprocess.check_output(['node','-e',js,json.dumps(text)],cwd=root))
opt=ort.SessionOptions(); opt.intra_op_num_threads=4
model=ort.InferenceSession(str(root/'model/onnx/model_quantized.onnx'),opt,providers=['CPUExecutionProvider'])
vocab=json.load(open(root/'model/tokenizer.json'))['model']['vocab']
voice=sum(np.fromfile(root/f'package/voices/{name}.bin',dtype='float32').reshape(-1,256)*a for name,a in [('af_heart',.57),('af_bella',.28),('af_sarah',.15)])
def save(name,x):
 with wave.open(name+'.wav','wb') as o:
  o.setparams((1,2,24000,0,'NONE','NONE'));o.writeframes((np.clip(x,-1,1)*32765).astype('<i2').tobytes())
out=np.zeros(23*24000)
for i,(start,end,rate,script) in enumerate(cues):
 p=ps[i].replace('oʊ','O').replace('aɪ','I').replace('eɪ','A').replace('aʊ','W').replace('ɔɪ','Y').replace('tʃ','ʧ').replace('dʒ','ʤ').replace('ɹ','ɹ')
 seq=[vocab[x] for x in p if x in vocab]
 def synth(speed):
  y=model.run(None,{'input_ids':np.array([[0,*seq,0]],dtype=np.int64),'style':voice[len(seq):len(seq)+1],'speed':np.array([speed],dtype='float32')})[0].flatten()
  nz=np.where(np.abs(y)>.004)[0];return y[max(0,nz[0]-550):nz[-1]+1400]
 y=synth(rate)
 target=int((end-start)*24000)
 if len(y)>target*1.04:y=synth(min(1.19,rate*len(y)/target))
 if len(y)>target:
  y=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar','24000','-i','-','-af','atempo='+str(len(y)/target),'-f','f32le','-'],input=y.tobytes()),dtype='float32')
 y=y*min(.87/abs(y).max(),.143/np.sqrt((y*y).mean()))
 at=int(start*24000);out[at:at+len(y)]+=y;print(i,p,round(len(y)/24000,2),flush=True)
save('Mira',out)
