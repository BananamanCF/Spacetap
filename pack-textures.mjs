// Embed the maps as data URLs so the game works even when opened via file://.
import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
const data={}
for(const filename of readdirSync('textures')){
  const match=/^\dk_(\w+)\.(jpg|png)$/.exec(filename)
  if(!match)continue
  const type=match[2]==='jpg'?'jpeg':'png'
  data[match[1]]='data:image/'+type+';base64,'+readFileSync('textures/'+filename).toString('base64')
}
writeFileSync('public/maps.js','// Solar System Scope, CC BY 4.0. See CREDITS.txt\nconst maps='+JSON.stringify(data)+'\n')
