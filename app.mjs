import {STATUSES, dhakaDate, eventPast, deadlineState, filterRecords, parseBackup, calendarICS} from './core.mjs';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL = value => { try { const u = new URL(value); return ['https:','http:'].includes(u.protocol) ? esc(u.href) : '#'; } catch { return '#'; } };
const shortDate = value => new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
const number = value => new Intl.NumberFormat('en-GB').format(value);
const readinessLabel = {ready:'Ready to prepare',check:'Check conditions',watch:'Awaiting next call',retake:'New test needed'};
const kindLabel = {application:'Apply by',opening:'Opens',documents:'Documents / references',decision:'Decision',requirement:'Evidence condition'};
const STORE = 'scholarship-desk.progress.v1';
let data, records = [], progress = Object.create(null), view = 'shortlist', bucket = 'shortlist', currentId = null, lastFocus, toastTimer;
let storageAvailable = true;

function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('is-visible'), 4300);
}
function getProgress(id) { return progress[id] || {saved:false,status:'Not started',checks:[],notes:''}; }
function mergeStoredProgress() {
  const raw=localStorage.getItem(STORE);
  if(raw)Object.assign(progress,parseBackup(raw,new Set(records.map(r=>r.id))));
}
function persist(id, changes) {
  try { mergeStoredProgress(); } catch { storageAvailable=false; }
  progress[id] = {...getProgress(id),...changes,updatedAt:new Date().toISOString()};
  try { localStorage.setItem(STORE, JSON.stringify({version:1,progress})); }
  catch { storageAvailable = false; toast('Browser storage is unavailable. Back up progress before closing this page.'); }
  render();
}
function filters() {
  return {bucket,query:$('search-input').value,country:$('country-filter').value,readiness:$('readiness-filter').value,effort:$('effort-filter').value,visa:$('visa-filter').value,fee:$('fee-filter').value,sort:$('sort-select').value,savedOnly:view === 'planner'};
}
function visibleRecords() { return filterRecords(records,filters(),progress); }
function exactTime(e) {
  if (!e.at) return e.time ? `${e.time} · exact cut-off not verified` : 'Exact cut-off not verified; submit early';
  return new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(e.at))+' · Bangladesh time';
}
function eventDate(e) { return e.at ? dhakaDate(new Date(e.at)) : e.date; }
function deadlineText(r) {
  const state = deadlineState(r);
  if (state.status === 'unknown') return {main:'Not announced',note:'Monitor the official call'};
  if (state.status === 'closed') return {main:'Published rounds closed',note:'No later deadline verified'};
  if (state.status === 'upcoming') return {main:`Opens ${shortDate(eventDate(state.opening))}`,note:`Apply by ${shortDate(eventDate(state.event))}`};
  return {main:shortDate(eventDate(state.event)),note:state.event.at ? exactTime(state.event).split(', ').at(-1) : 'Time unverified · submit early'};
}
function feeText(r) {
  if(r.fee.kind === 'free') return 'No application fee';
  if(r.fee.amount != null) return `${r.fee.currency} ${number(r.fee.amount)}${r.fee.kind==='waivable'?' · waiver possible':''}`;
  return r.fee.kind === 'waivable' ? 'Free for CAS-ANSO only' : 'Amount unverified';
}
function fundingText(r) {
  return r.funding.amount == null ? 'Living amount unverified' : `${r.funding.currency} ${number(r.funding.amount)}`;
}
function saveButton(r, extra='') {
  const saved=getProgress(r.id).saved;
  return `<button type="button" class="save-button ${saved?'is-saved':''}" data-save="${esc(r.id)}" aria-pressed="${saved}" aria-label="${saved?'Unsave':'Save'} ${esc(r.name)}" ${extra}><span aria-hidden="true">${saved?'★':'☆'}</span> ${saved?'Saved':'Save'}</button>`;
}
function card(r) {
  const d=deadlineText(r),p=getProgress(r.id);
  return `<article class="scholarship-card" data-record="${esc(r.id)}">
    <div class="card-top"><p class="university">${r.hold?'ON HOLD':`PRIORITY ${r.priority}`} · ${esc(r.country)}${r.newCandidate?' · NEW':''}</p><span class="badge badge-${esc(r.readiness)}">${esc(readinessLabel[r.readiness])}</span></div>
    <h2 class="card-title"><a href="#scholarship=${esc(r.id)}" data-detail="${esc(r.id)}">${esc(r.name)}</a></h2>
    <p class="card-country">${esc(r.field)}</p>
    <div class="card-funding">${r.funding.historical?'<small>Previous cycle · next award unannounced</small>':''}<strong>${esc(fundingText(r))}</strong><small>${esc(r.funding.period)}</small><span>${esc(r.funding.tuition)}</span></div>
    <dl class="card-meta"><div><dt>Next application</dt><dd>${esc(d.main)}</dd><small>${esc(d.note)}</small></div><div><dt>Application effort</dt><dd>${esc(r.effort.level)}</dd><small>Paperwork, not award odds</small></div><div><dt>English evidence</dt><dd>${esc(r.english.route)}</dd></div><div><dt>Application fee</dt><dd>${esc(feeText(r))}</dd></div><div class="visa-meta"><dt>Visa from Bangladesh</dt><dd>${esc(r.visa.label)}</dd></div>${view==='planner'?`<div><dt>Your progress</dt><dd>${esc(p.status)}</dd><small>${p.checks.filter(id=>r.steps.some(s=>s.id===id)).length}/${r.steps.length} steps done</small></div>`:''}</dl>
    <p class="card-condition"><strong>Next step:</strong> ${esc(r.nextAction)}</p>
    <div class="card-actions"><button type="button" class="btn btn-primary" data-detail="${esc(r.id)}" aria-label="View details for ${esc(r.name)}">View details <span aria-hidden="true">↗</span></button>${saveButton(r)}</div>
  </article>`;
}
function timeline(items) {
  const upcoming=items.flatMap(r=>r.events.filter(e=>!eventPast(e)).map(e=>({r,e}))).sort((a,b)=>eventDate(a.e).localeCompare(eventDate(b.e)) || (a.e.at||'').localeCompare(b.e.at||'') || a.r.rank-b.r.rank);
  let month='',html='<div class="timeline"><p class="helper">Exact times are converted to Bangladesh time. Dates without a verified cut-off retain the official call’s date. Applications, documents and decisions are labelled separately.</p>';
  for(const {r,e} of upcoming) {
    const key=eventDate(e).slice(0,7);
    if(key!==month){if(month)html+='</section>';month=key;html+=`<section class="timeline-month"><h2>${esc(new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(key+'-01T12:00Z')))}</h2>`;}
    html+=`<article class="deadline-row"><time datetime="${esc(e.at||e.date)}">${esc(shortDate(eventDate(e)))}</time><div><span class="badge badge-${esc(r.readiness)}">${esc(kindLabel[e.kind]||e.kind)}${r.hold?' · On hold':''}</span><h3>${esc(r.name)}</h3><p>${esc(e.title)}</p><p class="helper">${esc(exactTime(e))}</p></div><button type="button" class="btn btn-secondary" data-detail="${esc(r.id)}" aria-label="View ${esc(r.name)}">Details</button></article>`;
  }
  if(month)html+='</section>';
  const undated=items.filter(r=>!r.events.some(e=>e.kind==='application'&&!eventPast(e)));
  if(undated.length)html+=`<section class="timeline-month"><h2>No future application date verified</h2>${undated.map(r=>`<article class="deadline-row"><div><h3>${esc(r.name)}</h3><p class="helper">${esc(deadlineText(r).note)}</p></div><button class="btn btn-secondary" data-detail="${esc(r.id)}">Details</button></article>`).join('')}</section>`;
  return html+'</div>';
}
function render() {
  const focused=document.activeElement;
  const list=visibleRecords(),saved=records.filter(r=>getProgress(r.id).saved).length;
  const soon=records.filter(r=>!r.hold&&['today','soon','due'].includes(deadlineState(r).status)&&deadlineState(r).days<=30);
  $('summary-strip').innerHTML=[[records.length,'Researched options'],[records.filter(r=>r.priority===1).length,'Prepare first · Priority 1'],[soon.length,'Shortlist deadlines in 30 days'],[saved,'Saved to your applications']].map(([n,label])=>`<div class="stat"><span class="stat-number">${n}</span><span class="stat-label">${label}</span></div>`).join('');
  const [title,description] = view === 'deadlines' ? ['Know what is coming next','Application dates, opening dates and document deadlines in one place. Filters also control your calendar export.'] : view === 'planner' ? ['Your applications, one step at a time','Saved scholarships, checklists and notes. Your progress stays in this browser; use backups to move it between devices.'] : ['Your scholarship shortlist','Ranked for your research profile, English evidence and student visa access from Bangladesh. Open a card for the full application guide.'];
  $('page-heading').textContent=title;$('page-description').textContent=description;
  document.querySelectorAll('[data-view]').forEach(el=>{el.classList.toggle('active',el.dataset.view===view);if(el.dataset.view===view)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
  document.querySelectorAll('[data-bucket]').forEach(el=>{el.classList.toggle('active',el.dataset.bucket===bucket);el.setAttribute('aria-pressed',String(el.dataset.bucket===bucket));});
  $('results-count').innerHTML=`<strong>${list.length}</strong> ${view==='planner'?'saved ':''}option${list.length===1?'':'s'} shown${view==='deadlines'?' · upcoming events below':''}`;
  $('results').className=view==='deadlines'?'timeline':'scholarship-grid';
  $('results').innerHTML=view==='deadlines'?timeline(list):list.map(card).join('');
  $('empty-state').hidden=list.length>0;
  $('empty-state').querySelector('h2').textContent=view==='planner'?'No saved matches yet':'No matching scholarships';
  $('empty-state').querySelector('p').textContent=view==='planner'?'Save a scholarship from the shortlist to add it here. Clear filters if a saved option is hidden.':'Try a different search, select All options, or clear the filters.';
  $('export-calendar').disabled=!list.some(r=>r.events.some(e=>!eventPast(e)&&e.kind!=='decision'));
  const urgent=filterRecords(records,{bucket:'shortlist',sort:'deadline'},progress).find(r=>['today','soon'].includes(deadlineState(r).status));
  $('urgent-banner').hidden=!urgent;
  if(urgent){const d=deadlineState(urgent);$('urgent-banner').innerHTML=`<p><strong>Next up: ${esc(urgent.name)}</strong> · ${esc(shortDate(eventDate(d.event)))}. ${esc(urgent.readiness==='check'?'Resolve its eligibility conditions before relying on this route.':'Allow time for documents and references.')}</p><button type="button" class="btn btn-secondary" data-detail="${esc(urgent.id)}">Check deadline</button>`;}
  if(focused && !focused.isConnected)restoreFocus(focused);
}
function restoreFocus(element) {
  if(element?.isConnected){element.focus({preventScroll:true});return;}
  for(const attr of ['data-detail','data-save']){
    const id=element?.getAttribute(attr);
    if(id){const replacement=document.querySelector(`${element.tagName.toLowerCase()}[${attr}="${CSS.escape(id)}"]`);if(replacement){replacement.focus({preventScroll:true});return;}}
  }
  $('main-content').focus({preventScroll:true});
}
function info(rows) { return '<dl class="info-list">'+rows.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')+'</dl>'; }
function section(title,html) { return `<section class="detail-section"><h3>${esc(title)}</h3>${html}</section>`; }
function openDialog(html,id=null) {
  lastFocus=document.activeElement;currentId=id;
  $('dialog-content').innerHTML=html;
  if(!$('details-dialog').open)$('details-dialog').showModal();
  $('details-dialog').scrollTop=0;
  $('dialog-close').focus({preventScroll:true});
}
function showDetails(id) {
  const r=records.find(r=>r.id===id);if(!r)return;
  const p=getProgress(id);
  const dates=r.events.map(e=>`<li><strong>${esc(e.title)}:</strong> ${esc(shortDate(eventDate(e)))}<br><span class="helper">${esc(exactTime(e))}${eventPast(e)?' · Passed':''}<br>${esc(e.basis)}</span></li>`).join('');
  const html=`<h2 id="detail-title" class="detail-heading">${esc(r.name)}</h2><p class="detail-subtitle">${esc(r.university)} · ${esc(r.intake)}</p>
    <div class="card-actions detail-actions"><span class="badge badge-${esc(r.readiness)}">${r.hold?'On hold':`Priority ${r.priority}`} · ${esc(readinessLabel[r.readiness])}</span>${saveButton(r)}<a class="btn btn-primary" href="${safeURL(r.links.admission)}" target="_blank" rel="noopener noreferrer">Official application guide ↗</a></div>
    <div class="detail-warning"><strong>Your next step</strong><br>${esc(r.nextAction)}</div>
    ${section('Why this priority',`<p>${esc(r.priorityReason)}</p><p>${esc(r.fit)}</p><p class="helper">Ranked for the IIUC computing profile, available MOI and 7 November 2024 IELTS. “Ready to prepare” means the published route supports preparation; the university still assesses your eligibility. Application effort measures work, not your chance of winning.</p>`)}
    <div class="detail-grid">
    ${section('What the funding covers',info([['Tuition',r.funding.tuition],['Living support',`${fundingText(r)} · ${r.funding.period}`],['Other support',r.funding.other],['Application fee',`${feeText(r)}. ${r.fee.note}`]])+(r.funding.historical?'<p class="detail-warning">These benefits belong to the previous cycle. New terms are not announced.</p>':'<p class="helper">Funding is competitive. Confirm tuition and living support together in the individual award letter. Application, visa and initial travel costs may be separate.</p>'))}
    ${section('English and academic eligibility',info([['English route',r.english.route],['Your evidence',r.english.assessment],['Academic requirements',r.requirements.academic]])+(r.english.policyQuote?`<details class="policy-quote"><summary>Published English-policy excerpt</summary><blockquote>${esc(r.english.policyQuote)}</blockquote></details>`:''))}
    </div>
    ${section('Student visa access from Bangladesh',`<p><strong>${esc(r.visa.label)}</strong></p><p>${esc(r.visa.note)}</p><p class="helper">Local submission describes the process, not visa approval. University English acceptance and visa English requirements are assessed separately.</p>`)}
    <div class="detail-grid">
    ${section('When to apply',dates?`<ul class="date-list">${dates}</ul>`:`<p>${esc(r.timing)}</p><p>No future application date is confirmed.</p>`)}
    ${section('How much work is involved',`<p><strong>${esc(r.effort.level)} application effort</strong></p><ul>${r.effort.reasons.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><h4>Documents to prepare</h4><p>${esc(r.requirements.documents)}</p>`)}
    </div>
    ${section('Your application checklist',`<p class="helper">Tick steps as you finish them. Updating a step, status or note also saves this scholarship to My applications.</p><ol class="checklist">${r.steps.map((s,i)=>`<li><label><input type="checkbox" data-check="${esc(s.id)}" ${p.checks.includes(s.id)?'checked':''}><span><strong>${i+1}.</strong> ${esc(s.label)}</span></label></li>`).join('')}</ol><div class="progress-controls"><label for="application-status">Application status<select id="application-status">${STATUSES.map(status=>`<option${status===p.status?' selected':''}>${esc(status)}</option>`).join('')}</select></label></div><label for="application-notes">Your notes</label><textarea id="application-notes" class="notes-input" maxlength="20000" placeholder="Supervisor names, questions, document reminders…">${esc(p.notes)}</textarea><p class="helper" id="save-indicator">${storageAvailable?'Changes save automatically in this browser.':'Storage unavailable — export a backup before closing.'}</p>`)}
    ${section('Conditions and research gaps',`<ul>${r.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`)}
    ${section('Official sources',`<p class="helper">Route refreshed ${shortDate(r.lastChecked)}. Dates below identify each source’s latest check. Some retained facts were checked earlier; a linked attachment may still have an extraction or eligibility limitation.</p><ul class="source-list">${r.sources.map(s=>`<li><a href="${safeURL(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ↗</a><small>${esc(new URL(s.url).hostname)} · checked ${shortDate(s.checkedAt)}</small></li>`).join('')}</ul>`)}`;
  openDialog(html,id);
  $('details-dialog').setAttribute('aria-labelledby','detail-title');
  history.replaceState(null,'',`#scholarship=${encodeURIComponent(id)}`);
}
function showProfile() {
  openDialog(`<h2 id="detail-title" class="detail-heading">The profile behind your shortlist</h2><p class="detail-subtitle">Research snapshot · ${shortDate(data.researchDate)}</p>${section('Your starting point',`<p>${esc(data.profile.summary)}</p><p>${esc(data.profile.english)}</p><p>${esc(data.profile.research)}</p><ul>${data.profile.assumptions.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`)}${section('How priorities work',`<p>${esc(data.method)}</p><p>${esc(data.effortNote)}</p>`)}${section('What changed in this refresh',`<ul>${data.updates.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`)}${section('Research and privacy',`<p>${esc(data.researchNote)}</p><p>The published dataset includes the academic and English profile above. It contains no name, date of birth, email address or documents. Edit the profile in data/scholarships.json before publishing if you prefer to remove these details.</p><p>Saved choices, status, notes and checklists stay in this browser’s local storage and are not sent to a server. Back them up before clearing browser data or changing devices. Calendar export follows the current filters and includes future application, opening and document events; decisions are omitted.</p><p>${storageAvailable?'Browser storage is available.':'Browser storage is unavailable. Keep a downloaded backup.'}</p>`)}`);
  $('details-dialog').setAttribute('aria-labelledby','detail-title');
}
function closeDialog() { $('details-dialog').close(); }
function clearFilters() {
  $('search-input').value='';
  for(const id of ['country-filter','readiness-filter','effort-filter','visa-filter','fee-filter'])$(id).value='all';
  $('sort-select').value='priority';
}
function download(name,text,type) {
  const url=URL.createObjectURL(new Blob([text],{type}));const link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function updateDialogSave() {
  if(!currentId)return;const r=records.find(r=>r.id===currentId);const el=$('dialog-content').querySelector('[data-save]');if(el)el.outerHTML=saveButton(r);
  const indicator=$('save-indicator');if(indicator)indicator.textContent=storageAvailable?'Saved in this browser.':'Storage unavailable — export a backup.';
}
function bind() {
  window.addEventListener('scholarship:before-update', event => {
    if (!storageAvailable && !window.confirm('Your progress cannot be saved in this browser. Cancel and use Back up progress before updating. Reload anyway?')) event.preventDefault();
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-detail],[data-save],[data-view],[data-bucket]');if(!button)return;
    if(button.dataset.detail){event.preventDefault();showDetails(button.dataset.detail);}
    else if(button.dataset.save){const id=button.dataset.save;const saved=!getProgress(id).saved;persist(id,{saved});updateDialogSave();toast(saved?'Saved to My applications.':'Removed from saved applications. Notes are kept.');}
    else if(button.dataset.view){view=button.dataset.view;bucket=view==='shortlist'?'shortlist':'all';clearFilters();render();$('page-heading').scrollIntoView({block:'start'});}
    else if(button.dataset.bucket){bucket=button.dataset.bucket;render();}
  });
  $('search-input').addEventListener('input',render);
  for(const id of ['country-filter','readiness-filter','effort-filter','visa-filter','fee-filter','sort-select'])$(id).addEventListener('change',render);
  $('reset-filters').addEventListener('click',()=>{clearFilters();bucket=view==='shortlist'?'shortlist':'all';render();});
  $('profile-button').addEventListener('click',showProfile);
  $('dialog-close').addEventListener('click',closeDialog);
  $('details-dialog').addEventListener('click',e=>{if(e.target===$('details-dialog')){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog();}});
  $('details-dialog').addEventListener('close',()=>{currentId=null;history.replaceState(null,'',location.pathname+location.search);restoreFocus(lastFocus);});
  $('dialog-content').addEventListener('change',e=>{
    if(!currentId)return;
    if(e.target.matches('[data-check]')){const checks=new Set(getProgress(currentId).checks);if(e.target.checked)checks.add(e.target.dataset.check);else checks.delete(e.target.dataset.check);persist(currentId,{saved:true,checks:[...checks]});updateDialogSave();}
    if(e.target.id==='application-status'){persist(currentId,{saved:true,status:e.target.value});updateDialogSave();}
  });
  $('dialog-content').addEventListener('input',e=>{if(currentId&&e.target.id==='application-notes'){persist(currentId,{saved:true,notes:e.target.value});updateDialogSave();}});
  $('export-progress').addEventListener('click',()=>{download(`scholarship-progress-${dhakaDate()}.json`,JSON.stringify({version:1,exportedAt:new Date().toISOString(),progress},null,2),'application/json');toast('Progress backup downloaded. Keep it private if it contains personal notes.');});
  $('import-progress').addEventListener('click',()=>$('import-file').click());
  $('import-file').addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;
    try {if(file.size>2000000)throw new Error('Backup is too large.');const incoming=parseBackup(await file.text(),new Set(records.map(r=>r.id)));try{mergeStoredProgress();}catch{storageAvailable=false;}progress=Object.assign(Object.create(null),progress,incoming);try{localStorage.setItem(STORE,JSON.stringify({version:1,progress}));}catch{storageAvailable=false;}render();toast(`${Object.keys(incoming).length} application records restored${storageAvailable?'.':' for this session. Export again before closing.'}`);}catch(error){toast(`Backup not restored: ${error.message}`);}finally{e.target.value='';}
  });
  $('export-calendar').addEventListener('click',()=>{download('scholarship-deadlines.ics',calendarICS(visibleRecords()),'text/calendar;charset=utf-8');toast('Calendar exported for the current filtered options. Check exact times before submitting.');});
  window.addEventListener('hashchange',()=>{const id=new URLSearchParams(location.hash.slice(1)).get('scholarship');if(id)showDetails(id);else if($('details-dialog').open)closeDialog();});
  window.addEventListener('storage',e=>{
    if(e.key!==STORE && e.key!==null)return;
    try{
      progress=e.newValue?parseBackup(e.newValue,new Set(records.map(r=>r.id))):Object.create(null);render();
      if(currentId){const p=getProgress(currentId);const active=document.activeElement;
        if($('application-notes')&&active!==$('application-notes'))$('application-notes').value=p.notes;
        if($('application-status')&&active!==$('application-status'))$('application-status').value=p.status;
        document.querySelectorAll('[data-check]').forEach(el=>el.checked=p.checks.includes(el.dataset.check));updateDialogSave();
      }
    }catch{toast('Another tab saved an unreadable backup. Current session progress is kept.');}
  });
  // Re-evaluate deadline badges after an overnight session or returning to this tab.
  setInterval(()=>{if(!document.hidden)render();},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
}
async function init() {
  const response=await fetch(new URL('./data/scholarships.json',import.meta.url));if(!response.ok)throw new Error(`Research file could not be loaded (${response.status}).`);
  data=await response.json();records=data.records;
  try {const raw=localStorage.getItem(STORE);if(raw)progress=parseBackup(raw,new Set(records.map(r=>r.id)));}catch{storageAvailable=false;toast('Saved progress could not be read. Keep a backup before closing.');}
  $('country-filter').insertAdjacentHTML('beforeend',[...new Set(records.map(r=>r.country))].sort().map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join(''));
  document.querySelector('[data-bucket="retake"]').textContent='On hold / new test';
  $('research-notice').querySelector('p').innerHTML=`Research refreshed <strong>${shortDate(data.researchDate)}.</strong> Some facts retain earlier source dates. MOI = university proof of English instruction. Application effort is paperwork, not award odds. <button type="button" class="text-button" id="about-research">How priorities work</button>`;
  $('about-research').addEventListener('click',showProfile);
  document.querySelector('.page-footer span:last-child').textContent='Exact times converted to Bangladesh time.';
  bind();render();
  const id=new URLSearchParams(location.hash.slice(1)).get('scholarship');if(id)showDetails(id);
}
init().catch(error=>{
  $('results-count').textContent='Unable to load the research';
  $('results').innerHTML=`<div class="empty"><h2>Let’s get the app running</h2><p>${esc(error.message)}</p><p>Use GitHub Pages or run <code>node serve.mjs</code> in this folder. Opening index.html directly from your file manager cannot load its research file.</p><button class="btn btn-primary" id="retry-load">Try again</button></div>`;
  $('retry-load').addEventListener('click',()=>location.reload());
});
