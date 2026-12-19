from inspectmodel import *
import numpy as np,onnx,json
from onnx import numpy_helper as nh,helper
m=onnx.load("vehicle_classifier.onnx",load_external_data=False)
g=m.graph
def tensor(k):
 ref,off,shape,stride=d['model_state'][k]
 a=np.frombuffer(z.read(z.namelist()[0].replace('data.pkl','data/'+ref[2])),np.float32)
 assert off==0 and a.size==np.prod(shape)
 return a.reshape(shape)
def transform(eps):
 vals={}
 for n in g.node:
  if n.op_type not in ('Conv','Gemm'):continue
  weight,bias=n.input[1:]
  w=tensor(weight)
  if bias in d['model_state']:
   b=tensor(bias)
  else:
   if weight.startswith('conv_'):bn='bn1' if 'stem' in weight else 'bn2'
   else:
    stem,layer,_=weight.rsplit('.',2)
    bn=stem+'.bn'+str((1 if layer=='conv_dw' else 2) if stem.startswith('blocks.0.') else {'conv_pw':1,'conv_dw':2,'conv_pwl':3}[layer])
   scale=tensor(bn+'.weight')/np.sqrt(tensor(bn+'.running_var')+np.float32(eps))
   w=w*scale.reshape(-1,1,1,1)
   b=tensor(bn+'.bias')-tensor(bn+'.running_mean')*scale
  vals[weight]=w
  vals[bias]=b
 return vals
for eps in [1e-3,1e-5]:
 vals=transform(eps)
 diffs=[np.max(np.abs(nh.to_array(i)-vals[i.name])) for i in g.initializer if not i.external_data and i.name in vals]
 print(eps,len(diffs),max(diffs),flush=True)
 if max(diffs)<.001:break
else:raise ValueError()
pre=[]
tensors=[]
for i in g.initializer:
 if i.name not in vals:
  assert not i.external_data,i.name
  tensors.append(i)
  continue
 a=vals[i.name]
 assert list(a.shape)==list(i.dims),(i.name,a.shape)
 if a.size>=1024 and a.ndim>=2:
  scale=np.maximum(np.max(abs(a.reshape(len(a),-1)),axis=1)/127,1e-10).astype('f')
  q=np.round(a/scale.reshape((-1,)+(1,)*(a.ndim-1))).astype('int8')
  keys=[i.name+s for s in ['.q','.scale','.zero']]
  tensors.extend(nh.from_array(v,k) for k,v in zip(keys,[q,scale,np.zeros_like(scale,dtype='int8')]))
  pre.append(helper.make_node('DequantizeLinear',keys,[i.name],axis=0))
 else:tensors.append(nh.from_array(a,i.name))
del g.initializer[:]
g.initializer.extend(tensors)
nodes=list(g.node)
del g.node[:]
g.node.extend(pre+nodes)
onnx.checker.check_model(m)
onnx.save(m,'cars.onnx')
json.dump([d['class_mapping'][i] for i in range(8949)],open('labels.json','w'))
