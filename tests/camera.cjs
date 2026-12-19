const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const elements={},events={}
const get=id=>elements[id]??={removeAttribute(){},style:{},children:[],play:async()=>{},disabled:false}
let stopped=false
const context={setTimeout,clearTimeout,
  document:{getElementById:get,addEventListener:(key,handler)=>events[key]=handler},
  window:{scrollTo(){},addEventListener(){}},
  localStorage:{getItem:()=>null},
  navigator:{mediaDevices:{getUserMedia:async()=>({getVideoTracks:()=>[],getTracks:()=>[{stop(){stopped=true}}]})}}
}
vm.runInNewContext(fs.readFileSync('Server/wwwroot/app.js','utf8'),context)
;(async()=>{
  await new Promise(setImmediate)
  assert.equal(get('live').hidden,false)
  context.document.hidden=true
  events.visibilitychange()
  assert(stopped)
  assert.equal(get('live').srcObject,null)
  context.navigator.mediaDevices.getUserMedia=async()=>{throw Error('denied')}
  await get('camera').onclick()
  assert.match(get('status').textContent,/nicht verfügbar/)
  assert.equal(get('file').disabled,false)
  let grant
  context.navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>grant=resolve)
  const pending=get('camera').onclick()
  assert.equal(get('file').disabled,false)
  get('stop').onclick()
  stopped=false
  grant({getTracks:()=>[{stop(){stopped=true}}]})
  await pending
  assert(stopped)
  assert.equal(get('live').srcObject,null)
  const rect={width:400,height:600,top:50}
  const target={width:360,height:300,top:182}
  for(const factor of [1,1.5,2]){
    const [x,y,w,h]=context.crop(1000,1500,rect,target,factor)
    assert(Math.abs(x+w/2-500)<.01)
    assert(Math.abs(w-900/factor)<.01)
    assert(Math.abs(y+h/2-(750-45/factor))<.01)
  }
  console.log('Camera lifecycle and crop OK')
})()
