import re,json,collections,csv,io,zipfile,statistics
def key(v):return re.sub('[^a-z0-9]','',v.lower())
def display(name):
 name=re.sub(r'^Mercedes Benz ','Mercedes-Benz ',name)
 name=re.sub(r'^(Bmw|Gmc|Mini|Ram|Vw|Fiat) ',lambda m:m[0].upper(),name)
 name=re.sub(r' (Sedan|Coupe|Hatchback|Convertible|SUV|Wagon|Van)$','',name)
 name=re.sub(r'^BMW (\d{3})[ID]$',r'BMW \1',name)
 name=re.sub(r'^BMW (\d)-Series$',r'BMW \1er',name)
 name=re.sub(r'^Mercedes-Benz ([A-Z]+) Class$',r'Mercedes-Benz \1-Klasse',name)
 return name
def insert(table,k,y,p):
 table[k].append((y,p))
 if re.fullmatch('bmw[1-8][0-9]{2}',k): table[k[:4]+'er'].append((y,p))
 m=re.fullmatch('(mercedesbenz[a-z]+)[0-9]{2,3}',k)
 if m:table[m[1]+'klasse'].append((y,p))
tables=[]
for source in ['2025','2023']:
 t=collections.defaultdict(list)
 if source=='2025':
  for k,rows in json.load(open('raw.json')).items():
   for y,p in rows:insert(t,k,y,p)
 else:
  z=zipfile.ZipFile('wspirat.zip')
  for row in csv.DictReader(io.TextIOWrapper(z.open('data.csv'))):
   try:y=int(row['year']);p=int(float(row['price_in_euro']))
   except:continue
   if 750<=p<=1500000 and 1960<=y<=2023:insert(t,key(row['model']),y,p)
 tables.append((source,t))
def match(name,year):
 k=key(name)
 for source,t in tables:
  for radius in [0,1,2]:
   points=[p for y,p in t[k] if abs(y-year)<=radius]
   if len(points)<6:continue
   a,median,b=statistics.quantiles(points,n=4,method='inclusive')
   return [int(a//100)*100,int(-(-b//100))*100,len(points),source,radius]
labels=[]
prices={}
for label in json.load(open('labels.json')):
 name,y=label.rsplit(' ',1)
 name=display(name)
 labels.append([name,int(y)])
 price=match(name,int(y))
 if price:prices[name+' '+y]=price
print(len(labels),len(prices),prices.get('BMW 3er 2016'),prices.get('Volkswagen Golf 2012'))
json.dump([labels,prices],open('catalog.json','w'),separators=(',',':'))
