// Mean radius in AU, display orbit radius and exaggerated globe diameter.
const planets = [
  ['Sun',0,0,128],['Mercury',.39,136,22],['Venus',.72,211,42],
  ['Earth',1,283,65],['Mars',1.52,365,48],['Ceres',2.77,439,12],
  ['Jupiter',5.2,531,134],['Saturn',9.58,694,120],['Uranus',19.2,834,67],
  ['Neptune',30.1,927,58],['Pluto',39.5,1085,19],['Makemake',45.8,1240,18],
  ['Eris',67.8,1420,16],['Moon',1,283,16]
].map(([name,mean,orbit,size],i)=>({name,mean,orbit,size,au:mean,x:0,y:0,z:0,
  type:i===0?'Star':name==='Moon'?'Moon':i===5||i>=10?'Dwarf planet':'Planet'}))

// Rounded declination in degrees, in the same order as the groups below.
const declination={
  Star:[-60.83,-16.72,5.22,8.87,38.78,-29.62,28.03,19.18,46,16.51,-57.24,-11.16,-52.7,-63.1,-59.7,7.41,-26.43,-8.2,45.28],
  'Star cluster':[24.12,19.98,36.47],
  Nebula:[22.02,-5.45,-13.78,-24.38,33.03,55.02,22.72,-16.18],
  Galaxy:[41.27,30.65,47.2,42.03,21.68,69.07,54.35,-11.62,-14.8,-37.68,2.13,-69.75,-72.83],
  'Black hole':[-0.57,14.93,33.87,35.2,-29,12.39,-0.35,-59.24,-39.85,48.04,-69.74]
}
function project(ly, ra, dec=0) {
  const radius = 2400 * Math.pow(10, Math.log10(ly)*.245)
  const angle = ra*Math.PI/12
  const lat=dec*Math.PI/180
  const parallel=radius*Math.cos(lat)
  // Rotate J2000 equatorial directions into the same ecliptic frame as the planets.
  const x=parallel*Math.cos(angle),y=parallel*Math.sin(angle),z=radius*Math.sin(lat)
  const eps=23.4392911*Math.PI/180
  return {x,y:y*Math.cos(eps)+z*Math.sin(eps),z:z*Math.cos(eps)-y*Math.sin(eps),radius}
}
const groups = {
  Star: [
    ['Alpha Centauri',4.37,14.66],['Sirius',8.6,6.75],['Procyon',11.46,7.66],
    ['Altair',16.7,19.85],['Vega',25,18.62],['Fomalhaut',25.1,22.96],
    ['Pollux',33.7,7.76],['Arcturus',36.7,14.26],['Capella',43,5.28],
    ['Aldebaran',65,4.6],['Achernar',140,1.63],['Spica',250,13.42],
    ['Canopus',310,6.4],['Acrux',321,12.44],['Mimosa',353,12.8],
    ['Betelgeuse',550,5.92],['Antares',550,16.49],['Rigel',860,5.24],['Deneb',2600,20.69]
  ],
  'Star cluster': [
    ['Pleiades',444,3.78],['Beehive Cluster',577,8.67],['Hercules Cluster',22800,16.69]
  ],
  Nebula: [
    ['Crab Nebula',6500,5.575],['Orion Nebula',1340,5.59],['Eagle Nebula',7000,18.31],
    ['Lagoon Nebula',4100,18.06],['Ring Nebula',2500,18.89],['Owl Nebula',2600,11.25],
    ['Dumbbell Nebula',1250,19.99],['Omega Nebula',5500,18.35]
  ],
  Galaxy: [
    ['Andromeda',2.5e6,.712],['Triangulum',2.73e6,1.565],['Whirlpool',23e6,13.5],
    ['Sunflower',29e6,13.26],['Black Eye',17e6,12.945],['Bode’s Galaxy',12e6,9.93],
    ['Pinwheel',21e6,14.05],['Sombrero',30e6,12.67],
    ['Barnard’s Galaxy',1.55e6,19.75],['NGC 300',6.34e6,.915],['IC 1613',2.38e6,1.08],
    ['Large Magellanic Cloud',162000,5.39],['Small Magellanic Cloud',204000,.88]
  ],
  'Black hole': [
    ['Gaia BH1',1560,17.478],['Gaia BH3',1926,19.655],['V404 Cygni',7800,20.401],
    ['Cygnus X-1',7200,19.973],['Sagittarius A*',26000,17.76],['M87*',55e6,12.513],
    ['A0620-00',3300,6.379],['Gaia BH2',3800,13.838],['GRO J1655-40',10400,16.9],
    ['XTE J1118+480',5610,11.303],['LMC X-1',163000,5.661]
  ]
}
const deepSky = Object.entries(groups).flatMap(([type,rows]) => rows.map(([name,ly,ra],i) =>
  ({name,type,ly,ra,...project(ly,ra,declination[type][i])})))
const field=[]
function addEntries(rows,type){
  for(let i=0;i<rows.length;i++){
    const [name,ly,ra,dec,mag,color]=rows[i]
    field.push({name,type,ly,mag,color,...project(ly,ra,dec),index:field.length})
  }
}
addEntries(records.stars,'Star')
const galaxyStart=field.length
addEntries(records.galaxies,'Galaxy')
const rockStart=field.length
for(const row of records.rocks){
  const a=row[2],size=Math.min(2.1,Math.max(.105,3.8*Math.pow(10,-row[9]/10)))
  field.push({name:row[0],type:'Asteroid',size,orbit:440*Math.pow(a/2.77,.51),mean:a,
    x:0,y:0,z:0,au:a,radius:0,index:field.length})
}
const catalog=[...planets,...deepSky,...field]
const names=new Map(catalog.map(o=>[o.name,o]))
const byName=name=>names.get(name)
const radians=Math.PI/180
// Propagate the JPL osculating elements as two-body orbits.
function smallBody(row,jd){
  const [,epoch,a,e,i,node,w,m,n]=row
  const mean=((m+n*(jd-epoch))%360)*radians
  let E=mean
  for(let k=0;k<9;k++){
    const step=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E))
    E-=step
    if(Math.abs(step)<1e-10)break
  }
  const x=a*(Math.cos(E)-e),y=a*Math.sqrt(1-e*e)*Math.sin(E)
  const arg=w*radians,O=node*radians,I=i*radians
  const v=x*Math.cos(arg)-y*Math.sin(arg),u=x*Math.sin(arg)+y*Math.cos(arg)
  return {x:v*Math.cos(O)-u*Math.cos(I)*Math.sin(O),y:v*Math.sin(O)+u*Math.cos(I)*Math.cos(O),z:u*Math.sin(I)}
}
function setPosition(o,p){
  const d=Math.hypot(p.x,p.y,p.z)
  o.au=d
  o.radius=o.orbit*Math.pow(d/o.mean,.29)
  const scale=o.radius/d
  o.x=p.x*scale;o.y=p.y*scale;o.z=p.z*scale
}
function setEpoch(utc){
  const date=new Date(utc),jd=date.getTime()/86400000+2440587.5
  const matrix=Astronomy.Rotation_EQJ_ECL()
  const ecliptic=v=>Astronomy.RotateVector(matrix,v)
  for(const o of planets){
    if(o.name==='Sun'){o.radius=0;continue}
    if(o.name==='Moon'){
      const p=ecliptic(Astronomy.GeoMoon(date))
      const earth=byName('Earth')
      for(const k of ['x','y','z'])o[k]=earth[k]+p[k]*27800
      o.radius=Math.hypot(o.x,o.y,o.z)
      o.au=earth.au
      continue
    }
    const elements=records.dwarfs[o.name]
    setPosition(o,elements?smallBody(elements,jd):ecliptic(Astronomy.HelioVector(o.name,date)))
  }
  for(let i=rockStart;i<field.length;i++)setPosition(field[i],smallBody(records.rocks[i-rockStart],jd))
  return Astronomy.SiderealTime(date)/24
}
function points(target,guess) {
  const miss = Math.hypot(target.x - guess.x,target.y - guess.y,target.z - guess.z)
  const final = target.type==='Black hole'
  const tolerance = target.ly ? target.radius*(final ? .0007 : .0015) : target.size/2
  const scale = target.ly ? target.radius*(final ? .055 : .19) : 170
  return Math.round(1000 * Math.exp(-Math.max(0,miss-tolerance)/scale))
}
