# Asher's take, line by line: (key, from, to, film start, [word starts in the take]). Run this to write cues.js.
K=1.06
L=[('quit',.6,1.98,.03,[.67,1.12,1.44]),('bil',2.8,4.46,1.95,[2.88,3.2,3.68]),('dead',4.5,5.52,3.6,[4.56,4.8]),('then',5.54,7.12,4.66,[5.6,5.92,6.56]),
('bike',7.52,9.96,6.35,[7.6,7.84,8,8.16,8.32,9.12,9.44]),('nope',10.48,11.24,9.42,[10.56]),('found',11.66,13.12,10.8,[11.73,11.92,12.2,12.4]),
('client',13.3,14.38,12.25,[13.36,13.68]),('file',14.38,15.34,13.29,[14.4,14.72]),('yes',15.34,16.44,14.22,[15.36,15.84]),('place',16.48,17.46,15.33,[16.56,16.8]),
('lee',17.52,18.87,16.38,[17.6,17.88,18.08,18.28]),('send',18.87,20.02,17.68,[18.88,19.16,19.36]),('back',20.34,21.54,19.42,[20.4,21.08]),('early',21.7,23.02,20.72,[21.76,22,22.4]),('merry',23.3,25.28,22.3,[23.36,23.68,24.48,24.72])]
if __name__=='__main__':
    import json
    C={k:[round(t+(w-a)/K,3) for w in ws] for k,a,b,t,ws in L};C['nope']=C['nope'][0];C['quickly']=C['found'].pop();C['q2']=C['merry'].pop();C['from']=C['merry'].pop();C['end']=25.8
    open('cues.js','w').write('// Written by lines.py: when each word is said, in film seconds.\nwindow.C='+json.dumps(C)+'\n');print(C)
