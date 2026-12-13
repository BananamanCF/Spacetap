// All players use the same civil day. Clue timestamps are separate historical UTC instants.
const dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'})
function dayKey(now=new Date()){
  const parts=Object.fromEntries(dayFormat.formatToParts(now).map(p=>[p.type,p.value]))
  return parts.year+'-'+parts.month+'-'+parts.day
}
function validDay(day){
  return /^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day)
}
function validate(rows){
  if(!Array.isArray(rows)||rows.length!==5)throw Error('Choose five objects.')
  const used=new Set()
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==2||!names.has(row[0]))throw Error('Choose a catalog object in each round.')
    if(used.has(row[0]))throw Error('Choose a different object for each round.')
    used.add(row[0])
    const utc=row[1]
    if(!/^(19|20)\d\d-\d\d-\d\dT\d\d:\d\dZ$/.test(utc)||!Number.isFinite(Date.parse(utc))||
      new Date(utc).toISOString().slice(0,16)!==utc.slice(0,16))throw Error('Enter a valid UTC date and time from 1900 through 2099.')
  }
  return rows
}
const familiar=['Mars','Jupiter','Saturn','Venus','Mercury']
const outerTargets=['Pluto','Neptune','Uranus','Ceres','Eris','Makemake','Moon']
const namedStars=[...deepSky.filter(o=>o.type==='Star'),...field.slice(0,galaxyStart).filter(o=>!/^((HIP|HD|HYG) |\d)/.test(o.name))]
const landmarks=deepSky.filter(o=>['Galaxy','Nebula','Star cluster'].includes(o.type))
const holes=deepSky.filter(o=>o.type==='Black hole')
function generatedDay(day){
  if(!validDay(day))throw Error('Invalid challenge date')
  const serial=Math.floor(Date.parse(day)/86400000)
  let state=(serial^0x4d37e243)>>>0
  function random(){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  // Adjacent days draw from opposite halves of each pool. Use each field
  // star's catalog index even when it's drawn from the named shortlist.
  for(let i=0;i<4;i++)random()
  const parity=serial&1
  const yesterday=new Date((serial-1)*86400000).toISOString().slice(0,10)
  const blocked=new Set((schedule[yesterday]??[]).map(row=>row[0]))
  function pick(list,lo=0,hi=list.length){
    const start=Math.floor(random()*(hi-lo))
    let fallback
    for(let offset=0;offset<hi-lo;offset++){
      const i=lo+(start+offset)%(hi-lo)
      const item=list[i],name=item.name??item
      if(blocked.has(name))continue
      if(((item.index??i)&1)===parity)return name
      fallback??=name
    }
    // A custom day can use both of today's easy planets or even all four.
    return fallback??(list[lo+start].name??list[lo+start])
  }
  const targets=[
    pick(familiar),
    pick(outerTargets),
    random()<.62?pick(namedStars):pick(field,0,galaxyStart),
    random()<.45?pick(landmarks):pick(field,galaxyStart,rockStart),
    random()<.56?pick(holes):pick(field,rockStart)
  ]
  return targets.map(name=>{
    const minutes=Math.floor(random()*42076800)
    return [name,new Date(Date.UTC(1945,0,1)+minutes*60000).toISOString().slice(0,16)+'Z']
  })
}
function dailyRows(day){
  return validate(schedule[day]??generatedDay(day))
}
function hint(utc){
  const date=new Date(utc),d=date.getUTCDate()
  const suffix=d>10&&d<14?'th':({1:'st',2:'nd',3:'rd'}[d%10]||'th')
  const month=date.toLocaleString('en-US',{month:'long',timeZone:'UTC'})
  const time=date.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'UTC'})
  return 'It’s '+month+' '+d+suffix+', '+date.getUTCFullYear()+' at '+time+' UTC.'
}
