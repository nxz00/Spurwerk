import io, pickle,zipfile,collections
z=zipfile.ZipFile("vehicle_classifier.pth")
class Reader(pickle.Unpickler):
 def find_class(self,m,k):
  return {('collections','OrderedDict'):collections.OrderedDict,('torch','LongStorage'):'int64',('torch','FloatStorage'):'float32',('torch._utils','_rebuild_tensor_v2'):lambda ref,offset,shape,stride,*a:(ref,offset,shape,stride)}[(m,k)]
 def persistent_load(self,obj):return obj
d=Reader(io.BytesIO(z.read(z.namelist()[0]))).load()
if __name__=='__main__':
 print(list(d)[:10])
 print(list(d['model_state'])[:15])
 import onnx
 m=onnx.load("vehicle_classifier.onnx",load_external_data=False)
 print(m.ir_version,m.opset_import[0].version,collections.Counter(n.op_type for n in m.graph.node))
 print([(n.name,list(n.dims)) for n in m.graph.initializer if n.external_data][:16])
 print([(n.op_type,list(n.input)) for n in m.graph.node[:12]])
 print([i.name for i in m.graph.input])
