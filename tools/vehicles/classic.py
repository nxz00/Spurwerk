"""Combine model years with the UCI Auto MPG reference. Produces a standalone offline index."""
import json,re,zipfile,sys
entries={}
def add(year,name,spec=None):
    k=(year,name.casefold())
    if k not in entries: entries[k]=[year,name,[]]
    if spec and spec not in entries[k][2]: entries[k][2].append(spec)
for name,year in json.load(open(sys.argv[1]))[0]:
    if 1970<=year<=1982:add(year,name)
brands={'vw':'Volkswagen','vokswagen':'Volkswagen','chevroelt':'Chevrolet','chevy':'Chevrolet',
        'toyouta':'Toyota','maxda':'Mazda','mercedes':'Mercedes-Benz','amc':'AMC','bmw':'BMW','fiat':'FIAT'}
with zipfile.ZipFile(sys.argv[2]) as archive:
    for row in archive.read('auto-mpg.data').decode().splitlines():
        mpg,cyl,ci,hp,weight,acc,yr,origin,model=row.split(None,8)
        brand,_,rest=model.strip('" ').partition(' ')
        name=(brands.get(brand,brand.title())+' '+rest.title()).strip()
        name=re.sub(r'\b(Gt|Gl|Ls|Dlx|Gti|Sl|Sx|Se|Ltd|V8|Sw)\b',lambda m:m[0].upper(),name)
        add(1900+int(yr),name,[int(cyl),round(float(ci)*.016387064,1),None if hp=='?' else int(float(hp))])
values=[entries[k] for k in sorted(entries)]
print(len(values),sum(x[0]==1970 for x in values))
open(sys.argv[3],'w').write('const classics='+json.dumps(values,separators=(',',':'))+';\n')
