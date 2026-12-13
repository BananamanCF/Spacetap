import { readFileSync, writeFileSync } from 'node:fs'
const read=name=>readFileSync(new URL('./data/'+name,import.meta.url),'utf8')
const round=(x,n)=>Number(x.toFixed(n))
const stars=[],galaxies=[],rocks=[]
const seen=new Set(['Cygnus X-1','Alpha Centauri','Rigil Kentaurus','Sirius','Procyon','Altair','Vega','Fomalhaut','Pollux','Arcturus','Capella','Aldebaran','Achernar','Spica','Canopus','Acrux','Mimosa','Betelgeuse','Antares','Rigel','Deneb'])
const locations=new Set()
for(const line of read('hyg.csv').trim().split(/\r?\n/).slice(1)){
  const row=line.replaceAll('"','').split(',')
  if(row.length!==37)throw Error('Unexpected HYG column count')
  const [id,hip,hd,,, ,proper,ra,dec,dist]=row
  if(+dist<=0||+dist>=100000||seen.has(proper))continue
  const key=ra+','+dec+','+dist
  if(locations.has(key))continue
  locations.add(key)
  let name=proper||(hip?'HIP '+hip:hd?'HD '+hd:'HYG '+id)
  if(seen.has(name))name='HYG '+id
  seen.add(name)
  stars.push([name,round(dist*3.26156,4),+ra,+dec,+row[13],round(+(row[16]||.55),2)])
}
function dms(value){
  const [d,m,s]=value.replace(/^[-+]/,'').split(':').map(Number)
  return (value.startsWith('-')?-1:1)*(d+m/60+s/3600)
}
const existing=new Set([224,598,5194,5055,4826,3031,5457,4594,6822,300,4486])
for(const line of read('ngc.csv').trim().split(/\r?\n/).slice(1)){
  const [id,type,ra,dec,,,,,,v,,,,,,,,,velocity]=line.split(';')
  if(type!=='G'||!(+velocity>0)||!ra||!dec)continue
  const name=id.replace(/^(NGC|IC)0*/,'$1 ')
  if(name==='IC 1613'||(id.startsWith('NGC')&&existing.has(+id.slice(3))))continue
  // Rough Hubble-flow distance, assuming H0 = 70 km/s/Mpc.
  galaxies.push([name,Math.round(velocity/70*3261560),round(dms(ra),6),round(dms(dec),6),+(v||14)])
}
for(const [num,name,epoch,a,e,i,node,w,ma,n,h] of JSON.parse(read('asteroids.json')).data){
  rocks.push([name?num+' '+name:'('+num+')',+epoch,round(+a,8),round(+e,8),round(+i,5),round(+node,6),round(+w,6),round(+ma,6),round(+n,10),+(h||15)])
}
const dwarfs={}
for(const id of [136472,136199]){
  const {object,orbit}=JSON.parse(read(id+'.json'))
  const el=Object.fromEntries(orbit.elements.map(x=>[x.name,+x.value]))
  dwarfs[object.shortname.split(' ')[1]]=[object.shortname,+orbit.epoch,el.a,el.e,el.i,el.om,el.w,el.ma,el.n,0]
}
dwarfs.Ceres=rocks.shift()
const output={stars,galaxies,rocks,dwarfs}
writeFileSync('public/objects.js','// HYG and OpenNGC adaptations CC BY-SA 4.0. JPL SBDB elements. See CREDITS.txt\nconst records='+JSON.stringify(output)+'\n')
console.log(stars.length,'stars,',galaxies.length,'galaxies,',rocks.length,'asteroids plus',Object.keys(dwarfs))
