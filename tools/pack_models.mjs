// Packs the CC0 models in assets/raw into assets/models.js (base64 GLBs in one JSON, fetched as text:
// claude.ai artifacts cannot serve .glb files). Animation files keep only the clips the game uses.
import {NodeIO} from '@gltf-transform/core';import {prune, textureCompress, meshopt} from '@gltf-transform/functions';import {MeshoptEncoder} from 'meshoptimizer';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import sharp from 'sharp';import fs from 'fs';
await MeshoptEncoder.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
async function clips(file,keep){const doc=await io.read('assets/raw/'+file);const r=doc.getRoot();
 for(const a of r.listAnimations())if(!keep.includes(a.getName()))a.dispose();
 for(const n of r.listNodes())if(n.getMesh()){n.setMesh(null);n.setSkin(null)}
 await doc.transform(prune(),meshopt({encoder:MeshoptEncoder,level:'medium'}));return Buffer.from(await io.writeBinary(doc))}
const out={};
const plain={Tree1:'CommonTree_1',Tree2:'CommonTree_2',Tree3:'CommonTree_3',RockA:'Rock_Moss_1',RockB:'Rock_Moss_2',RockC:'Rock_1',Grass:'Grass',Bush:'Bush_1',Flowers:'Flowers',Crystal:'Crystal1',
 Wall:'wall_straight',Gate:'wall_straight_gate',Tower:'building_tower_A_blue',Minion:'Skeleton_Minion',Warrior:'Skeleton_Warrior',Rogue:'Skeleton_Rogue',Golem:'Skeleton_Golem',Chest:'Chest_Closed',Smith:'Engineer',
 Smithy:'building_blacksmith_blue',Mine:'building_mine_blue',Market:'building_market_blue',Mason:'building_home_B_blue',Archery:'building_archeryrange_blue',Church:'building_church_blue',Tavern:'building_tavern_blue',Well:'building_well_blue',
 Fence:'fence_wood_straight',Scaffold:'building_scaffolding',Crate:'crate_A_small',Stone:'resource_stone',Barrel:'barrel',Barrow:'wheelbarrow',Sack:'sack',Rack:'weaponrack',Arrows:'bucket_arrows',Flag:'flag_blue',Tent:'tent',Mage:'Skeleton_Mage',Necro:'Necromancer',Wolf:'Wolf',Dead1:'CommonTree_Dead_1',Dead2:'CommonTree_Dead_2',Stump:'TreeStump',Cactus1:'Cactus_4',Cactus2:'Cactus_3'};
// textures go to 512px webp (the KayKit palette textures are 1024px png in every file)
// and every file gets meshopt compression (the game decodes it with three's MeshoptDecoder)
async function slim(f){const doc=await io.read(`assets/raw/${f}.glb`);for(const a of doc.getRoot().listAnimations())if(a.getName().startsWith('AnimalArmature|')&&!['AnimalArmature|Gallop','AnimalArmature|Death','AnimalArmature|Attack','AnimalArmature|Idle'].includes(a.getName()))a.dispose();if(doc.getRoot().listTextures().length)await doc.transform(textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:88}));
 await doc.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));return Buffer.from(await io.writeBinary(doc));}
for(const [k,f] of Object.entries(plain))out[k]=await slim(f);
out.AnimM=Buffer.concat([]);
const m1=await clips('moveM.glb',['Walking_A','Running_A']),m2=await clips('genM.glb',['Death_A','Throw','Idle_A']);
const l1=await clips('moveL.glb',['Walking_A']),l2=await clips('genL.glb',['Death_A','Idle_B']);
Object.assign(out,{MoveM:m1,GenM:m2,MoveL:l1,GenL:l2});delete out.AnimM;
const json={};for(const [k,b] of Object.entries(out))json[k]=b.toString('base64');
fs.writeFileSync('assets/models.js','/*b64*/'+JSON.stringify(json));
console.log('models.js',(fs.statSync('assets/models.js').size/1e6).toFixed(2),'MB');
