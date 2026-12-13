import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {runInNewContext} from 'node:vm'
import {editor} from './manage.mjs'
import * as THREE from 'three'
import {createRequire} from 'node:module'
const Astronomy=createRequire(import.meta.url)('astronomy-engine')
const source=['objects','catalog','schedule','daily','field'].map(f=>readFileSync(new URL('public/'+f+'.js',import.meta.url),'utf8')).join('\n')
const {catalog,field,rockStart,galaxyStart,points,project,byName,schedule,dailyRows,dayKey,validate,generatedDay,setEpoch,createField}=
  runInNewContext(source+'\n;({catalog,field,rockStart,galaxyStart,points,project,byName,schedule,dailyRows,dayKey,validate,generatedDay,setEpoch,createField})',
    {Date,Astronomy,T:THREE,clamp:(x,a,b)=>Math.min(b,Math.max(a,x))})
const epoch='1997-06-18T15:00Z'
test('all distinct catalog targets have finite positions and can earn 1,000 points',()=>{
  setEpoch(epoch)
  assert.ok(catalog.length>144000)
  assert.equal(new Set(catalog.map(o=>o.name)).size,catalog.length)
  assert.equal(new Set(catalog.map(o=>[o.x,o.y,o.z].join(','))).size,catalog.length)
  for(const o of catalog){
    assert.equal(byName(o.name),o)
    assert.ok(o.radius<650000&&Math.abs(o.radius-Math.hypot(o.x,o.y,o.z))<1e-6,o.name)
    assert.equal(points(o,o),1000,o.name)
    assert.ok(points(o,{...o,z:o.z+10000})<1000,o.name)
  }
})
test('players agree on the day across daylight saving boundaries and Central midnight',()=>{
  for(const [stamp,expected] of [['2026-12-13T05:59:59Z','2026-12-12'],['2026-12-13T06:00:00Z','2026-12-13'],
     ['2026-07-04T04:59:59Z','2026-07-03'],['2026-07-04T05:00:00Z','2026-07-04']]){
    assert.equal(dayKey(new Date(stamp)),expected)
  }
})
test('ten years of daily rounds are deterministic, distinct within a day and rotate',()=>{
  let previous
  for(let i=0;i<3653;i++){
    const key=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10)
    const rows=generatedDay(key)
    validate(rows)
    assert.deepEqual(rows,generatedDay(key))
    const today=rows.map(row=>row[0])
    if(previous&&!schedule[key])assert.ok(today.every(name=>!previous.includes(name)),key)
    previous=schedule[key]?null:today
  }
})
test('automatic days avoid the preceding custom selections',t=>{
  const day='2010-10-14',next='2010-10-15'
  const original=schedule[day]
  t.after(()=>{if(original)schedule[day]=original;else delete schedule[day]})
  delete schedule[day]
  const automatic=generatedDay(next)
  schedule[day]=automatic
  const changed=generatedDay(next)
  assert.ok(changed.every(([name])=>!automatic.some(([prev])=>prev===name)))
})
test('solar system evolves with the clue clock, including Pluto and an asteroid',()=>{
  setEpoch(epoch)
  const pluto=byName('Pluto')
  assert.ok(pluto.x<0&&pluto.y<0&&pluto.z>0)
  const x=[pluto,byName('Earth'),byName('Moon'),field[rockStart]]
  const before=x.map(o=>o.x)
  setEpoch('2003-08-27T09:51Z')
  x.forEach((o,i)=>assert.notEqual(o.x,before[i]))
  setEpoch(epoch)
  x.forEach((o,i)=>assert.equal(o.x,before[i]))
  assert.ok(project(10,0,70).z>0)
  assert.ok(project(10,0,-70).z<0)
  assert.ok(project(100,0).radius<2*project(10,0).radius)
})
test('point selection resolves stars, galaxies and asteroids at their projected centers',()=>{
  const camera=new THREE.PerspectiveCamera(50,1,.01,2e6)
  const mesh=createField(new THREE.Scene(),camera)
  for(const i of [0,9850,galaxyStart,galaxyStart+8000,rockStart,field.length-1]){
    const o=field[i]
    camera.position.set(o.x,o.y,o.z+Math.max(10,o.radius*.03))
    camera.updateMatrixWorld()
    mesh.render(1000,1)
    assert.equal(mesh.pick({x:500,y:500},1000,1000,1000)?.o,o,o.name)
  }
})
test('local editor saves, rejects duplicates and stale edits, and restores automatic selection',async t=>{
  const folder=mkdtempSync(join(tmpdir(),'spacetap-'))
  const path=join(folder,'schedule.js')
  writeFileSync(path,'const schedule = {}')
  const server=editor(pathToFileURL(path))
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{server.close();unlinkSync(path);rmdirSync(folder)})
  const base='http://127.0.0.1:'+server.address().port
  const day='2027-10-15',custom=generatedDay(day)
  custom[0]=['Pluto',epoch]
  custom[1]=['Jupiter',epoch]
  const save=async(rows,previous=null,origin=base)=>(await fetch(base+'/save',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({day,rows,previous})})).status
  assert.equal(await save(custom,null,'https://elsewhere.example'),404)
  assert.equal(await save(Array(5).fill(custom[0])),400)
  assert.equal(await save(custom),200)
  assert.match(readFileSync(path,'utf8'),/Pluto/)
  assert.equal(await save(custom),400)
  assert.equal(await save(null,custom),200)
  assert.doesNotMatch(readFileSync(path,'utf8'),/Pluto/)
})
