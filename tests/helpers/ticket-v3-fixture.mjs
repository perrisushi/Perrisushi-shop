import {readFile} from 'node:fs/promises';
import {adminFixture} from './admin-fixture.mjs';
export async function ticketV3Fixture(){
 const f=await adminFixture({extended:true});
 try {
  await f.db.exec('ALTER TABLE public.shop_inventories ADD COLUMN boleto_sorteo1 integer NOT NULL DEFAULT 0');
  for(const name of ['007-perruletas.sql','018-boleto-3.sql'])
   await f.db.exec(await readFile(new URL('../../sql/'+name,import.meta.url),'utf8'));
  return f;
 } catch(e){await f.db.close();throw e}
}
