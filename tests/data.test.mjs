import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deadlineState,filterRecords} from '../core.mjs';
const data=JSON.parse(fs.readFileSync(new URL('../data/scholarships.json',import.meta.url),'utf8'));
const byId=id=>data.records.find(r=>r.id===id);
const now=new Date('2026-11-27T12:00:00Z');
test('public research contains no applicant DOB annotation or saved private progress',()=>{
  assert.doesNotMatch(JSON.stringify(data),/\bDOB\s+\d/i);
  assert.equal(data.progress,undefined);
  for(const r of data.records){assert.equal(r.notes,undefined);assert.equal(r.saved,undefined);}
});
test('every route has unique IDs, actionable steps and dated official sources',()=>{
  assert.equal(new Set(data.records.map(r=>r.id)).size,data.records.length);
  for(const r of data.records){
    assert.ok(r.steps.length&&r.sources.length,r.id);
    for(const s of r.sources){assert.match(s.url,/^https:\/\//);assert.match(s.checkedAt,/^\d{4}-\d{2}-\d{2}$/);assert.ok(s.checkedAt<=data.researchDate);}
    for(const e of r.events){assert.ok(['application','opening','documents','requirement','decision'].includes(e.kind),r.id);if(e.at)assert.ok(!Number.isNaN(Date.parse(e.at)));}
    assert.ok(r.visa.note,r.id);assert.ok(r.priorityReason,r.id);
  }
});
test('updated calls preserve separate stages and next rounds',()=>{
  assert.equal(byId('deai').events[0].at,'2027-01-11T11:00:00Z');
  assert.equal(byId('emlds').readiness,'check');
  assert.equal(deadlineState(byId('beihang'),now).event.date,'2026-12-28');
  assert.equal(deadlineState(byId('kaist'),now).status,'upcoming');
  assert.equal(byId('si').events.find(e=>e.date==='2027-02-01').kind,'documents');
  assert.equal(byId('si').events.find(e=>e.date==='2027-02-08').kind,'opening');
  assert.equal(byId('ediss').events.find(e=>e.date==='2027-01-26').kind,'requirement');
});
test('unannounced calls and English-barrier routes do not enter prepare-first results',()=>{
  const shortlist=filterRecords(data.records,{bucket:'shortlist'}, {},now);
  for(const id of ['cybersure','ediss','codas','kaist','beihang','kaust','commonwealth','mtcp-usm','bdgs-utb'])assert.ok(!shortlist.some(r=>r.id===id),id);
  assert.equal(byId('mtcp-usm').events.length,0);assert.equal(byId('bdgs-utb').events.length,0);
  assert.equal(byId('eth').readiness,'check');assert.equal(byId('eth').priority,2);
  assert.equal(byId('emlds').visa.kind,'Pathway confirmation');
  assert.equal(byId('ediss').visa.kind,'Travel required');
});
