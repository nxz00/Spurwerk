import csv,zipfile,io,json,re,collections
def rows(file):
 z=zipfile.ZipFile(file+'.zip')
 return csv.DictReader(io.TextIOWrapper(z.open(z.namelist()[0]),encoding='utf-8-sig',errors='replace'))
def key(v):
 return re.sub('[^a-z0-9]','',v.lower())
out=collections.defaultdict(list)
countries=collections.Counter()
for r in rows('clkmuhammed'):
 if r['price_currency']!='EUR' or r['had_accident'].lower()=='true' or r['vehicle_type']!='Car':continue
 try:y=int(r['registration_date'][:4]); price=int(float(r['price']))
 except:continue
 if not 1960<=y<=2025 or not 750<=price<=1500000:continue
 countries[r['country_code']]+=1
 if r['country_code']=='DE':out[key(r['make']+r['model'])].append([y,price])
print(countries,flush=True)
for k in ['bmw','volkswagen','mercedesbenz','audi']:
 print(k,sorted([(len(v),a) for a,v in out.items() if a.startswith(k)],reverse=True)[:10])
json.dump(out,open('raw.json','w'))
