// Merge year variants before selecting a model. These scores are not calibrated.
function vehicleResult(ranks, catalog, base) {
  const [labels,prices]=catalog
  const byModel=new Map()
  for(const [id,p] of ranks){
    const [name,year]=labels[id]
    const group=byModel.get(name)||{name,score:0,years:new Map()}
    group.score+=p
    group.years.set(year,(group.years.get(year)||0)+p)
    byModel.set(name,group)
  }
  const [winner,second,third]=[...byModel.values()].sort((a,b)=>b.score-a.score)
  if(!winner || winner.score<.18 || (second && winner.score<second.score*1.35)){
    const options=[winner,second,third].filter(x=>x?.score>.06).map(x=>x.name)
    return {...base,details:options.length?'Unsicher. Mögliche Modelle: '+options.join(', ')+'. Bitte das ganze Auto aus einem anderen Winkel scannen.':base.details}
  }
  const years=[...winner.years].sort((a,b)=>b[1]-a[1])
  const [year,score]=years[0]
  const confident=winner.score>=.42 && score/winner.score>=.40
  const car={...base,model:winner.name,yearGuess:confident?String(year):years.slice(0,3).map(y=>y[0]).join(' / '),
    details:'Modelljahr aus dem Foto geschätzt. Das tatsächliche Baujahr kann abweichen. Erkennung bis Modelljahr 2020.'}
  if(winner.score<.42)car.details='Unsicherer Modellvorschlag. '+car.details
  if(second?.score>.09)car.details+=' Weitere Möglichkeit: '+second.name+'.'
  const price=confident && prices[winner.name+' '+year]
  if(price){
    const [lo,hi,count,source,radius]=price
    car.value=lo.toLocaleString('de-DE')+' – '+hi.toLocaleString('de-DE')+' €'
    const range=radius ? (year-radius)+'–'+(year+radius) : year
    car.comparison=count+' deutsche Inserate · Erstzulassung '+range+' · Stand '+source+'. Mittlere 50 % der Angebotspreise. Laufleistung und Zustand unbekannt.'
  }else{
    car.comparison=confident?'Zu wenige vergleichbare deutsche Angebote.':'Modelljahr zu unsicher für einen Preisvergleich.'
  }
  return car
}

let catalogPromise
async function vehicleScan(canvas){
  const small=document.createElement('canvas')
  small.width=small.height=380
  const ctx=small.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(canvas,0,0,380,380)
  if(!catalogPromise)catalogPromise=fetch('catalog.json').then(r=>r.json()).catch(e=>{catalogPromise=null;throw e})
  const catalog=await catalogPromise
  const ranks=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('timeout')),45000)
    window.carResponse=result=>{
      clearTimeout(timer)
      result?resolve(result):reject(Error('unavailable'))
    }
    window.VehicleModel.analyze(small.toDataURL('image/jpeg',.95).split(',')[1])
  })
  return {ranks,catalog}
}
