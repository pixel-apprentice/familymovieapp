// Deliberately absent from the web build. Defaults to a count-only dry run.
import { seedData } from './historical-seed-data.ts';
import { createHash } from 'node:crypto';
const project = process.argv.find(v=>v.startsWith('--project='))?.slice(10);
if (!process.argv.includes('--apply')) {
  console.log(`Dry run only: ${seedData.length} historical entries. No credentials read and no network calls. Applying is restricted to an explicitly named demo project.`);
  process.exit(0);
}
if (!/^demo-[a-z0-9-]{1,57}$/.test(project || '')) throw new Error('Refusing to seed a live project. Use the separately reviewed restore procedure for production.');
const emulator=process.env.FIRESTORE_EMULATOR_HOST;
if (!emulator || !/^127\.0\.0\.1:\d+$/.test(emulator)) throw new Error('An explicit localhost Firestore emulator is required.');
const base=`http://${emulator}/v1/projects/${project}/databases/movienight/documents`;
const response=await fetch(base+'/movies?pageSize=1',{headers:{Authorization:'Bearer owner'}});
if (!response.ok || (await response.json()).documents?.length) throw new Error('Target must be readable and empty; existing movies are never overwritten.');
const writes=seedData.map(m=>({update:{name:`projects/${project}/databases/movienight/documents/movies/${createHash('sha256').update(m.title+':'+m.date).digest('hex').slice(0,24)}`,fields:{title:{stringValue:m.title},date:{stringValue:m.date},pickedBy:{stringValue:m.picker==='Lauren'?'Mom':m.picker},status:{stringValue:'watched'},ratings:{mapValue:{fields:{}}}}},currentDocument:{exists:false}}));
const commit=await fetch(base+':commit',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({writes})});
if (!commit.ok) throw new Error('Seed commit failed; inspect the emulator before retrying.');
console.log(`Created ${writes.length} entries in the empty local emulator only.`);
