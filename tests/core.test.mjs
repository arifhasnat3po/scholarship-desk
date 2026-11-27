import test from 'node:test';
import assert from 'node:assert/strict';
let core={};
try { core=await import('../core.mjs'); } catch(e) { if(e.code!=='ERR_MODULE_NOT_FOUND')throw e; }
test('date-only deadlines stay due through the Bangladesh calendar day',()=>{
  assert.equal(typeof core.deadlineState,'function');
  const item={events:[{date:'2026-11-30',kind:'application',title:'Apply'}]};
  assert.equal(core.deadlineState(item,new Date('2026-11-30T17:59:00Z')).status,'today');
  assert.equal(core.deadlineState(item,new Date('2026-11-30T18:00:00Z')).status,'closed');
});
test('explicit deadline time closes at its real instant',()=>{
  assert.equal(typeof core.deadlineState,'function');
  const item={events:[{date:'2026-11-30',at:'2026-11-30T10:59:00Z',kind:'application'}]};
  assert.equal(core.deadlineState(item,new Date('2026-11-30T10:58:00Z')).status,'today');
  assert.equal(core.deadlineState(item,new Date('2026-11-30T10:59:00Z')).status,'closed');
});
test('a UTC deadline crossing midnight uses its Bangladesh calendar day',()=>{
  const item={events:[{date:'2027-01-29',at:'2027-01-29T23:59:00Z',kind:'application'}]};
  assert.equal(core.deadlineState(item,new Date('2027-01-29T19:00:00Z')).status,'today');
  assert.equal(core.deadlineState(item,new Date('2027-01-29T23:59:00Z')).status,'closed');
});
test('a later application round is chosen after a closed round; documents are not application deadlines',()=>{
  assert.equal(typeof core.deadlineState,'function');
  const item={events:[{date:'2026-11-25',kind:'application'},{date:'2026-12-01',kind:'documents'},{date:'2026-12-28',kind:'application'}]};
  assert.equal(core.deadlineState(item,new Date('2026-11-27T00:00Z')).event.date,'2026-12-28');
});
test('a future opening is not called open and unannounced calls stay undated',()=>{
  assert.equal(typeof core.deadlineState,'function');
  assert.equal(core.deadlineState({events:[]},new Date('2026-11-27T00:00Z')).status,'unknown');
  assert.equal(core.deadlineState({events:[{kind:'opening',date:'2027-01-07'},{kind:'application',date:'2027-02-05'}]},new Date('2026-11-27T00:00Z')).status,'upcoming');
});
test('a known opening time is respected until its exact instant',()=>{
  const item={events:[{kind:'opening',date:'2026-12-01',at:'2026-12-01T07:00:00Z'},{kind:'application',date:'2027-01-05'}]};
  assert.equal(core.deadlineState(item,new Date('2026-11-30T18:00:00Z')).status,'upcoming');
  assert.equal(core.deadlineState(item,new Date('2026-12-01T06:59:00Z')).status,'upcoming');
  assert.equal(core.deadlineState(item,new Date('2026-12-01T07:00:00Z')).status,'due');
});
const records=[
 {id:'a',name:'Cyber Security',country:'China',tags:['Security'],priority:1,readiness:'ready',effort:{level:'Higher'},visa:{kind:'Local'},fee:{amount:600,kind:'paid'},events:[{kind:'application',date:'2027-02-20'}]},
 {id:'b',name:'Data AI',country:'Belgium',tags:['AI'],priority:2,readiness:'check',effort:{level:'Lower'},visa:{kind:'Local'},fee:{amount:0,kind:'free'},events:[{kind:'application',date:'2027-01-11'}]},
 {id:'c',name:'Upcoming call',country:'Malaysia',tags:['Security'],priority:3,readiness:'watch',effort:{level:'Higher'},visa:{kind:'Local / online'},fee:{amount:null,kind:'unknown'},events:[]}
];
test('filters combine without treating an unknown fee as free',()=>{
  assert.equal(typeof core.filterRecords,'function');
  assert.deepEqual(core.filterRecords(records,{bucket:'all',visa:'local',fee:'free'}).map(r=>r.id),['b']);
  assert.deepEqual(core.filterRecords(records,{bucket:'all',query:'security',country:'Malaysia'}).map(r=>r.id),['c']);
  assert.deepEqual(core.filterRecords(records,{bucket:'shortlist'}).map(r=>r.id),['a','b']);
});
test('deadline sort puts unannounced calls last and effort sort reflects application work',()=>{
  assert.equal(typeof core.filterRecords,'function');
  const now=new Date('2026-11-27T00:00Z');
  assert.deepEqual(core.filterRecords(records,{bucket:'all',sort:'deadline'}, {},now).map(r=>r.id),['b','a','c']);
  assert.equal(core.filterRecords(records,{bucket:'all',sort:'effort'}, {},now)[0].id,'b');
});
test('backup import validates records and status; prototype keys cannot enter progress',()=>{
  assert.equal(typeof core.parseBackup,'function');
  const good=JSON.stringify({version:1,progress:{a:{saved:true,status:'Preparing',notes:'Check MOI',checks:['one']},unknown:{saved:true},'__proto__':{polluted:true}}});
  const result=core.parseBackup(good,new Set(['a','b']));
  assert.equal(result.a.notes,'Check MOI');assert.equal(result.unknown,undefined);assert.equal({}.polluted,undefined);
  assert.throws(()=>core.parseBackup('{broken',new Set(['a'])));
  assert.throws(()=>core.parseBackup(JSON.stringify({version:99,progress:{}}),new Set(['a'])));
  assert.throws(()=>core.parseBackup(JSON.stringify({version:1,progress:{a:{status:'Hacked'}}}),new Set(['a'])));
});
test('calendar export escapes input and creates correct all-day exclusive end',()=>{
  assert.equal(typeof core.calendarICS,'function');
  const text=core.calendarICS([{id:'a',name:'AI, data; MSc',links:{admission:'https://example.edu/apply'},events:[{kind:'application',date:'2027-01-11',title:'Apply\nnow'}]}],new Date('2026-11-27T00:00Z'));
  assert.match(text,/DTSTART;VALUE=DATE:20270111/);assert.match(text,/DTEND;VALUE=DATE:20270112/);
  assert.match(text,/AI\\, data\\; MSc/);assert.match(text,/Apply\\nnow/);
  assert.match(text,/BEGIN:VCALENDAR/);assert.match(text,/END:VCALENDAR/);
});
test('calendar excludes past deadlines and uses exact UTC times when known',()=>{
  assert.equal(typeof core.calendarICS,'function');
  const text=core.calendarICS([{id:'x',name:'ETH',events:[{kind:'application',date:'2026-11-25'},{kind:'application',date:'2026-11-30',at:'2026-11-30T10:59:00Z'}]}],new Date('2026-11-27T00:00Z'));
  assert.match(text,/DTSTART:20261130T105900Z/);assert.doesNotMatch(text,/DTSTART;VALUE=DATE:20261125/);
});
