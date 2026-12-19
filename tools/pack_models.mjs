// Packs the CC0 models in assets/raw into assets/models.js (base64 GLBs in one JSON, fetched as text:
// claude.ai artifacts cannot serve .glb files). Animation files keep only the clips the game uses.
import {NodeIO} from '@gltf-transform/core';import {prune} from '@gltf-transform/functions';import fs from 'fs';
const io=new NodeIO();
async function clips(file,keep){const doc=await io.read('assets/raw/'+file);const r=doc.getRoot();
 for(const a of r.listAnimations())if(!keep.includes(a.getName()))a.dispose();
 for(const n of r.listNodes())if(n.getMesh()){n.setMesh(null);n.setSkin(null)}
 await doc.transform(prune());return Buffer.from(await io.writeBinary(doc))}
const out={};
const plain={Tree1:'CommonTree_1',Tree2:'CommonTree_2',Tree3:'CommonTree_3',RockA:'Rock_Moss_1',RockB:'Rock_Moss_2',RockC:'Rock_1',Grass:'Grass',Bush:'Bush_1',Flowers:'Flowers',Crystal:'Crystal1',
 Wall:'wall_straight',Gate:'wall_straight_gate',Tower:'building_tower_A_blue',Minion:'Skeleton_Minion',Warrior:'Skeleton_Warrior',Rogue:'Skeleton_Rogue',Golem:'Skeleton_Golem'};
for(const [k,f] of Object.entries(plain))out[k]=fs.readFileSync(`assets/raw/${f}.glb`);
out.AnimM=Buffer.concat([]);
const m1=await clips('moveM.glb',['Walking_A','Running_A']),m2=await clips('genM.glb',['Death_A','Throw','Idle_A']);
const l1=await clips('moveL.glb',['Walking_A']),l2=await clips('genL.glb',['Death_A','Idle_B']);
Object.assign(out,{MoveM:m1,GenM:m2,MoveL:l1,GenL:l2});delete out.AnimM;
const json={};for(const [k,b] of Object.entries(out))json[k]=b.toString('base64');
fs.writeFileSync('assets/models.js','/*b64*/'+JSON.stringify(json));
console.log('models.js',(fs.statSync('assets/models.js').size/1e6).toFixed(2),'MB');
