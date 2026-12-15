import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {ensureSchema} from '../schema.mjs';
import {readFileSync} from 'node:fs';

test('initial schema is complete, idempotent and preserves records',async()=>{
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  let batches=0;
  const wrap=(sql,params=[])=>({
    bind:(...args)=>wrap(sql,args),
    first:async()=>db.prepare(sql).get(...params)??null,
    run:()=>db.prepare(sql).run(...params)
  });
  const binding={prepare:sql=>wrap(sql),batch:async statements=>{
    batches++;db.exec('BEGIN');
    try {for(const s of statements)s.run();db.exec('COMMIT');}
    catch(error){db.exec('ROLLBACK');throw error;}
  }};
  await ensureSchema(binding);
  const actual=db.prepare("SELECT name,type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' AND name!='webnite_schema_versions' ORDER BY name").all();
  const expected=new DatabaseSync(':memory:');
  expected.exec(readFileSync(new URL('../migrations/0001_social.sql',import.meta.url),'utf8'));
  assert.deepEqual(actual,expected.prepare("SELECT name,type FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all());
  db.prepare('INSERT INTO accounts VALUES(?,?,?,?)').run('alice','alice',1,1);
  await ensureSchema(binding);
  assert.equal(batches,1);
  assert.equal(db.prepare('SELECT username FROM accounts').get().username,'alice');
  expected.close();db.close();
});
