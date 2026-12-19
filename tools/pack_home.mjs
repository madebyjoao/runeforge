// Packs the Homestead models (assets/raw/home) into assets/home.js, loaded after the game starts.
// CC0: Quaternius (crops, animals, cute fish, medieval village, nature), KayKit (adventurers, hexagon buildings).
import { NodeIO } from '@gltf-transform/core'; import { prune, textureCompress, meshopt } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import sharp from 'sharp'; import fs from 'fs';
await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const KEEP = ['AnimalArmature|Idle', 'AnimalArmature|Walk', 'AnimalArmature|Eating', 'Fish_Armature|Out_Of_Water', 'Fish_Armature|Swimming_Normal'];
const out = {};
for (const f of fs.readdirSync('assets/raw/home').filter(f => f.endsWith('.glb'))) {
  const doc = await io.read('assets/raw/home/' + f); const r = doc.getRoot();
  for (const a of r.listAnimations()) if (!KEEP.includes(a.getName())) a.dispose();
  const tr = [prune()]; if (r.listTextures().length) tr.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 88 })); tr.push(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await doc.transform(...tr); out[f.replace('.glb', '').replace('building_', '').replace('_blue', '')] = Buffer.from(await io.writeBinary(doc)).toString('base64');
}
fs.writeFileSync('assets/home.js', '/*b64*/' + JSON.stringify(out)); console.log('home.js', (fs.statSync('assets/home.js').size / 1e6).toFixed(2), 'MB', Object.keys(out).join(' '));
