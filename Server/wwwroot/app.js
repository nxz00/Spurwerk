const el = id => document.getElementById(id)
const native = window.HybridWebView?.InvokeDotNet ? window.HybridWebView : null
const androidApp = window.location?.hostname === "appassets.androidplatform.net"
let cars = JSON.parse(localStorage.getItem('garage') || '[]')
let current, stream, epoch=0
let zoom=1
function setZoom(value){
  zoom=value
  el('live').style.transform='scale('+zoom+')'
  for(const button of el('zoom').children)
    button.setAttribute('aria-pressed',String(Number(button.dataset.zoom)===zoom))
}
el('zoom').onclick=event=>{
  if(event.target.dataset.zoom)setZoom(Number(event.target.dataset.zoom))
}
function crop(width,height,frame,target,factor){
  const scale=Math.max(frame.width/width,frame.height/height)*factor
  const w=target.width/scale,h=target.height/scale
  const x=(width-w)/2
  const y=height/2+(target.top-frame.top-frame.height/2)/scale
  return [x,Math.max(0,Math.min(height-h,y)),w,h]
}
function show(page) {
  if(page!=='card'){
    el('snapshot').hidden=true
    el('snapshot').removeAttribute('src')
  }
  for (const id of ['scanner','card','collection']) el(id).hidden = page !== id
  el('back').hidden = page === 'scanner'
  el('garage').textContent = 'Garage · ' + cars.length
  el('status').textContent = ''
  window.scrollTo(0,0)
}
function reset(){
  epoch++
  setZoom(1)
  el('zoom').hidden=true
  stream?.getTracks().forEach(track=>track.stop())
  stream=null
  el('live').srcObject=null
  el('frame').className=''
  el('shot').width=0
  el('file').value=''
  el('live').hidden=el('shot').hidden=el('stop').hidden=true
  el('scene').hidden=true
  el('demo').hidden=false
  el('fallback').hidden=!!native || androidApp
  el('camera').disabled=false
  el('still').value=''
  el('camera').textContent='Kamera starten'
  el('tag').textContent='●  AUS'
  el('hint').textContent='Kamera aus'
}
function display(car,photo) {
  el('snapshot').hidden=!photo && !car.demo
  if(photo || car.demo)el('snapshot').src=photo || 'scene.svg'
  el('price').hidden=!car.value
  el('comparison').hidden=!car.comparison
  el('comparison').textContent=car.comparison || ''
  reset()
  current = car
  show('card')
  el('source').textContent = car.demo ? 'BEISPIEL · FIKTIVE DATEN' : 'LOKALER SCAN · SCHÄTZUNG'
  el('label').hidden=car.demo || cars.includes(car)
  el('compare').hidden=el('label').hidden
  if(car.reference)el('source').textContent='KATALOG · MANUELL GEWÄHLT'
  el('name').value=''
  el('model').textContent = car.model
  el('value').textContent = car.value || 'Unbekannt'
  el('details').textContent = car.details
  el('fields').replaceChildren()
  for (const [title,value] of Object.entries({'Modelljahr (Katalog)':car.reference,'Modelljahr (geschätzt)':car.yearGuess,Baureihe:car.generation,Bauzeitraum:car.years,Karosserie:car.body,Baujahr:'Nicht bestätigt',Zulassung:'Nicht geprüft'})) {
    if(!value)continue
    const row = document.createElement('div')
    for(const [tag,text] of [['dt',title],['dd',value || 'Unbekannt']]){
      const cell = document.createElement(tag)
      cell.textContent = text
      row.append(cell)
    }
    el('fields').append(row)
  }
  el('save').textContent = cars.includes(car) ? 'Aus Garage entfernen' : 'In Garage speichern'
}
const example = () => display({model:'BMW M3',generation:'G80',body:'Limousine · Grün',years:'ab 2020',value:'55.000 – 75.000 €',details:'Beispielmerkmale sind die breite Doppelniere und die ausgestellten Radhäuser.',demo:true})
el('back').onclick = () => {show('scanner'); startCamera()}
el('garage').onclick = () => {
  reset()
  show('collection')
  el('list').textContent = cars.length ? '' : 'Noch keine Fahrzeuge gespeichert.'
  for(const car of cars){
    const button = document.createElement('button')
    button.textContent = (car.demo ? 'Demo · ' : '') + car.model + ' →'
    button.onclick = () => display(car)
    el('list').append(button)
  }
}
el('save').onclick = () => {
  if(!el('label').hidden && el('name').value.trim()){
    if(current.model!==el('name').value.trim()){
      for(const field of ['reference','yearGuess','value','comparison','years','generation'])delete current[field]
      current.details='Eigene Modellangabe'
    }
    current.model=el('name').value.trim()
    current.named=true
  }
  const next = cars.includes(current) ? cars.filter(c => c !== current) : [current,...cars]
  try { localStorage.setItem('garage',JSON.stringify(next)) }
  catch { el('status').textContent = 'Speichern fehlgeschlagen.'; return }
  cars = next
  el('garage').click()
}
function lock(state){
  for(const id of ['camera','upload','demo','garage','stop','file','still','browse']) el(id).disabled=state
}
async function scan(image){
  lock(true)
  el('scene').hidden=!!image
  const frame=el('frame')
  el('zoom').hidden=true
  frame.className='scanning'
  el('demo').hidden=el('stop').hidden===false
  el('tag').textContent=image?'●  SCAN':'●  DEMO'
  el('hint').textContent='Fahrzeug wird analysiert …'
  el('status').textContent=''
  const delay=new Promise(resolve=>setTimeout(resolve,1600))
  try{
    if(!image){await delay; example();return}
    const canvas=el('shot')
    const width=image.videoWidth || image.naturalWidth
    const height=image.videoHeight || image.naturalHeight
    if(!width || !height) throw Error()
    const [x,y,w,h]=image===el('live') ?
      crop(width,height,frame.getBoundingClientRect(),el('target').getBoundingClientRect(),zoom) :
      [0,0,width,height]
    const scale=Math.min(1,1024/Math.max(w,h))
    canvas.width=Math.max(1,Math.round(w*scale))
    canvas.height=Math.max(1,Math.round(h*scale))
    canvas.getContext('2d').drawImage(image,x,y,w,h,0,0,canvas.width,canvas.height)
    el('scene').hidden=el('live').hidden=true
    canvas.hidden=false
    stream?.getTracks().forEach(t=>t.stop())
    stream=null
    await new Promise(resolve=>setTimeout(resolve,80))
    await readyModel()
    const pixels=tf.browser.fromPixels(canvas)
    try{
      const data=await features(pixels)
      let result=identify(data,cars)
      if(androidApp){
        el('hint').textContent='Marke und Modell prüfen …'
        try{
          const {ranks,catalog}=await vehicleScan(canvas)
          result=vehicleResult(ranks,catalog,result)
        }catch{
          result.details='Modellerkennung nicht verfügbar. '+result.details
        }
      }
      await delay
      display(result,canvas.toDataURL('image/jpeg',.84))
    }finally{pixels.dispose()}
  }catch{
    reset()
    el('status').textContent='Bildanalyse fehlgeschlagen. Bitte erneut versuchen.'
  }finally{lock(false)}
}
async function loadPhoto(url){
  const photo=new Image()
  photo.src=url
  await photo.decode()
  await scan(photo)
}
let modelReady
function readyModel(){
  if(!modelReady){
    modelReady=Promise.all(['tf.min.js','mobilenet.js','recognize.js'].map(src=>new Promise((resolve,reject)=>{
      const script=document.createElement('script')
      script.src=src
      script.async=false
      script.onload=resolve
      script.onerror=reject
      document.head.append(script)
    })))
  }
  return modelReady
}

async function startCamera(){
  reset()
  const ticket=epoch
  el('status').textContent=''
  el('tag').textContent='●  KAMERA'
  el('hint').textContent='Kamerazugriff wird angefragt …'
  el('camera').textContent='Kamera startet …'
  el('camera').disabled=true
  el('fallback').hidden=true
  el('stop').hidden=!!native
  el('demo').hidden=!native
  if(native){
    try{
      const data=await native.InvokeDotNet('Capture')
      if(ticket!==epoch)return
      reset()
      if(data==='gallery')return pickNative()
      if(data)await loadPhoto(data)
    }catch{
      reset()
      el('status').textContent='Kamera nicht verfügbar. Kamerazugriff in den App-Einstellungen erlauben oder Galerie öffnen.'
    }
    return
  }
  const waiting=setTimeout(()=>{
    if(ticket!==epoch)return
    el('hint').textContent='Warte auf Kamerafreigabe'
    el('status').textContent='Bitte Kamerazugriff erlauben. Falls keine Abfrage erscheint, öffne die Seite in einem normalen Browser oder wähle ein Foto.'
    el('fallback').hidden=androidApp
    el('camera').disabled=false
    el('camera').textContent='Erneut versuchen'
  },6500)
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('unsupported')
    const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})
    if(ticket!==epoch){media.getTracks().forEach(t=>t.stop());return}
    stream=media
    const video=el('live')
    video.hidden=false
    video.muted=true
    video.srcObject=media
    await video.play()
    if(ticket!==epoch)return
    media.getVideoTracks()[0]?.addEventListener('ended',()=>{
      if(ticket===epoch && stream===media){
        reset()
        el('status').textContent='Kameraverbindung beendet. Bitte Kamera erneut starten.'
      }
    })
    el('status').textContent=''
    el('fallback').hidden=true
    el('tag').textContent='●  LIVE'
    el('zoom').hidden=false
    el('hint').textContent='Auto im Rahmen platzieren'
    el('camera').disabled=false
    el('camera').textContent='Jetzt scannen'
    el('frame').className='streaming'
  }catch(error){
    if(ticket!==epoch)return
    reset()
    const messages={
      NotAllowedError:'Kamerazugriff blockiert. Erlaube die Kamera für diese Seite oder öffne sie in Safari oder Chrome.',
      NotFoundError:'Keine Kamera gefunden. Wähle ein Bild aus der Galerie.',
      NotReadableError:'Kamera belegt. Schließe andere Kamera-Apps und versuche es erneut.'
    }
    el('status').textContent=messages[error.name] || (window.isSecureContext===false ?
      'Livevideo benötigt HTTPS oder localhost.' : 'Kamera nicht verfügbar. Versuche ein Foto oder die Galerie.')
  }finally{clearTimeout(waiting)}
}

async function pickNative(){
  reset()
  lock(true)
  try{
    const url=await native.InvokeDotNet('PickPhoto')
    if(url)await loadPhoto(url)
  }catch{el('status').textContent='Galerie konnte nicht geöffnet werden. Bitte Fotozugriff prüfen.'}
  finally{lock(false)}
}
async function selected(event){
  const file=event.target.files[0]
  if(!file)return
  reset()
  const url=URL.createObjectURL(file)
  lock(true)
  try{await loadPhoto(url)}
  catch{el('status').textContent='Bild nicht lesbar. Bitte JPEG oder PNG wählen.'}
  finally{URL.revokeObjectURL(url);lock(false)}
}
el('gallery').hidden=!!native
el('upload').hidden=!native
el('upload').onclick=pickNative
el('file').onchange=el('still').onchange=selected
el('camera').onclick=()=>stream?scan(el('live')):startCamera()
el('stop').onclick=()=>{reset();el('status').textContent=''}
el('demo').onclick=()=>{reset();return scan(null)}
window.addEventListener('pagehide',reset)
let resumeTicket
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && stream){
    reset()
    resumeTicket=epoch
  }else if(!document.hidden && resumeTicket===epoch && !el('scanner').hidden){
    resumeTicket=null
    startCamera()
  }
})
show('scanner')
startCamera()

function openArchive(fromScan){
  if(!fromScan)reset()
  const modal=el('archive')
  const query=el('query'), period=el('period')
  const original=fromScan?current:null
  const photo=fromScan && !el('snapshot').hidden?el('snapshot').src:null
  if(period.options.length===1){
    for(let year=1970;year<=1982;year++)period.add(new Option(String(year),String(year)))
  }
  query.value=original?.model && classics.some(r=>r[1].toLowerCase().includes(original.model.toLowerCase()))?original.model:''
  period.value=''
  function render(){
    const filter=query.value.toLowerCase().trim().split(/\s+/)
    const rows=classics.filter(([year,name])=>(!period.value || year===Number(period.value)) &&
      filter.every(word=>name.toLowerCase().includes(word)))
    el('count').textContent=rows.length+' Einträge · Eintrag antippen, um ihn zu übernehmen'
    const list=el('matches')
    list.replaceChildren()
    for(const [year,model,variants] of rows){
      const choice=document.createElement('button')
      const specs=variants.map(([c,l,h])=>c+' Zyl. · '+l.toLocaleString('de-DE')+' l'+(h?' · '+h+' hp':'')).join(' / ')
      choice.textContent=year+' · '+model
      if(specs){
        const note=document.createElement('span')
        note.textContent=specs
        choice.append(note)
      }
      choice.onclick=()=>{
        modal.close()
        display({model,reference:year,vector:original?.vector,named:!!original?.vector,
          details:specs?'UCI Auto MPG · '+specs:'Modelljahr aus dem lokalen Fahrzeugkatalog.'},photo)
      }
      list.append(choice)
    }
    list.scrollTop=0
  }
  query.oninput=period.onchange=render
  render()
  modal.showModal()
}
el('browse').onclick=()=>openArchive(false)
el('compare').onclick=()=>openArchive(true)
