// MobileNet V1, ImageNet indices (zero based). No network requests.
let extractor
async function features(pixels){
  await tf.ready()
  if(!extractor){
    const weightData = Uint8Array.from(atob(weights64), c => c.charCodeAt(0)).buffer
    const base = await tf.loadLayersModel(tf.io.fromMemory({...network,weightData}))
    extractor = tf.model({inputs:base.inputs, outputs:[
      base.outputs[0],base.getLayer('global_average_pooling2d_1').output
    ]})
  }
  const [scores,vector] = tf.tidy(()=>{
    const input=tf.image.resizeBilinear(pixels,[224,224]).toFloat().div(127.5).sub(1).expandDims()
    const [scores,raw]=extractor.predict(input)
    return [scores,raw.div(raw.norm().maximum(1e-8))]
  })
  try {
    return {scores:Array.from(await scores.data()),vector:Array.from(await vector.data())}
  } finally { tf.dispose([scores,vector]) }
}
function identify({scores,vector},garage){
  const classes={407:'Rettungswagen',436:'Kombi',468:'Taxi',511:'Cabrio',609:'Geländewagen',627:'Limousine',656:'Minivan',717:'Pickup',751:'Rennwagen',817:'Sportwagen',864:'Abschleppwagen',867:'Lkw'}
  const best=scores.indexOf(Math.max(...scores))
  const body=scores[best]>.18 ? classes[best] : null
  let nearest, limit=.89
  for(const car of garage){
    if(!car.vector || !car.named) continue
    const similarity=vector.reduce((s,v,i)=>s+v*car.vector[i],0)
    if(similarity>limit){limit=similarity; nearest=car}
  }
  return {model:nearest?.model || body || 'Unklarer Treffer',body,vector,
    details:nearest ? 'Ähnliches Bild in deiner Garage. Bitte den Modellvorschlag prüfen.' :
    body ? 'Geschätzter Fahrzeugtyp. Speichere einen eigenen Namen für den Bildvergleich.' :
    'Kein Fahrzeug sicher erkannt. Probiere einen anderen Winkel oder trage das Modell selbst ein.'}
}
