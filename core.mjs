export const STATUSES = ['Not started', 'Preparing', 'Submitted', 'Interview', 'Offered', 'Not selected'];
export function dhakaDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit'}).format(now);
}
export function eventPast(event, now = new Date()) {
  return event.at ? new Date(event.at).getTime() <= now.getTime() : event.date < dhakaDate(now);
}
export function deadlineState(record, now = new Date()) {
  const today = dhakaDate(now);
  const applications = (record.events || []).filter(e => e.kind === 'application' && e.date).sort((a,b) => a.date.localeCompare(b.date));
  const event = applications.find(e => !eventPast(e, now));
  if (!event) return {status: applications.length ? 'closed' : 'unknown', event: applications.at(-1), days: Infinity};
  const localEventDate = event.at ? dhakaDate(new Date(event.at)) : event.date;
  const days = Math.round((Date.parse(localEventDate) - Date.parse(today)) / 86400000);
  const opening = (record.events || []).filter(e => e.kind === 'opening' && e.date <= event.date).sort((a,b) => b.date.localeCompare(a.date))[0];
  const notOpen = opening && (opening.at ? new Date(opening.at).getTime() > now.getTime() : opening.date > today);
  const status = notOpen ? 'upcoming' : days === 0 ? 'today' : days <= 14 ? 'soon' : 'due';
  return {status, event, days, opening};
}
export function filterRecords(records, filters = {}, progress = {}, now = new Date()) {
  const {bucket = 'shortlist', query = '', country = 'all', readiness = 'all', effort = 'all', visa = 'all', fee = 'all', sort = 'priority', savedOnly = false} = filters;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = records.filter(r => {
    if (savedOnly && !progress[r.id]?.saved) return false;
    if (bucket === 'shortlist' && (r.hold || !['ready', 'check'].includes(r.readiness))) return false;
    if (bucket === 'watch' && r.readiness !== 'watch') return false;
    if (bucket === 'retake' && !r.hold && r.readiness !== 'retake') return false;
    if (country !== 'all' && r.country !== country) return false;
    if (readiness !== 'all' && r.readiness !== readiness) return false;
    if (effort !== 'all' && r.effort?.level !== effort) return false;
    if (visa === 'local' && !r.visa?.kind?.toLowerCase().startsWith('local')) return false;
    if (fee === 'free' && r.fee?.kind !== 'free') return false;
    if (fee === 'waivable' && !['free', 'waivable'].includes(r.fee?.kind)) return false;
    const haystack = [r.name, r.university, r.country, r.field, r.fit, ...(r.tags || [])].join(' ').toLowerCase();
    return words.every(word => haystack.includes(word));
  });
  const rank = r => r.rank ?? r.priority ?? 999;
  const efforts = {Lower: 1, Moderate: 2, Higher: 3};
  return filtered.sort((a,b) => {
    if (sort === 'deadline') {
      const da = deadlineState(a, now), db = deadlineState(b, now);
      const ta = ['unknown', 'closed'].includes(da.status) ? Infinity : Date.parse(da.event.date);
      const tb = ['unknown', 'closed'].includes(db.status) ? Infinity : Date.parse(db.event.date);
      if (ta !== tb) return ta - tb;
    }
    if (sort === 'effort' && efforts[a.effort?.level] !== efforts[b.effort?.level]) return (efforts[a.effort?.level] || 9) - (efforts[b.effort?.level] || 9);
    return rank(a) - rank(b);
  });
}
export function parseBackup(input, knownIds) {
  const data = JSON.parse(input);
  if (!data || data.version !== 1 || !data.progress || typeof data.progress !== 'object' || Array.isArray(data.progress)) throw new Error('This is not a Scholarship Desk backup.');
  const result = Object.create(null);
  for (const [id, item] of Object.entries(data.progress)) {
    if (['__proto__', 'constructor', 'prototype'].includes(id) || !knownIds.has(id)) continue;
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('A saved application is invalid.');
    if (item.status !== undefined && !STATUSES.includes(item.status)) throw new Error('A saved status is invalid.');
    if (item.notes !== undefined && (typeof item.notes !== 'string' || item.notes.length > 20000)) throw new Error('Notes must be text under 20,000 characters.');
    if (item.checks !== undefined && (!Array.isArray(item.checks) || item.checks.some(v => typeof v !== 'string') || item.checks.length > 100)) throw new Error('A checklist is invalid.');
    result[id] = {saved: item.saved === true, status: item.status || 'Not started', notes: item.notes || '', checks: (item.checks || []).map(v => v.slice(0,100)), updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt.slice(0,40) : ''};
  }
  return result;
}
const icsEscape = value => String(value || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
const utcStamp = value => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
function foldLine(line) {
  let output = '', bytes = 0;
  for (const char of line) {
    const width = new TextEncoder().encode(char).length;
    if (bytes + width > 73) { output += '\r\n '; bytes = 1; }
    output += char; bytes += width;
  }
  return output;
}
export function calendarICS(records, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Scholarship Desk//Application calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Scholarship Desk'];
  for (const r of records) for (const [index,e] of (r.events || []).entries()) {
    if (!e.date || eventPast(e, now) || e.kind === 'decision') continue;
    lines.push('BEGIN:VEVENT', `UID:${r.id}-${e.date}-${e.kind}-${index}@scholarship-desk.local`, `DTSTAMP:${utcStamp(now)}`);
    if (e.at) lines.push(`DTSTART:${utcStamp(e.at)}`, `DTEND:${utcStamp(new Date(new Date(e.at).getTime() + 60000))}`);
    else {
      const end = new Date(Date.parse(e.date) + 86400000).toISOString().slice(0,10).replace(/-/g,'');
      lines.push(`DTSTART;VALUE=DATE:${e.date.replace(/-/g,'')}`, `DTEND;VALUE=DATE:${end}`);
    }
    lines.push(`SUMMARY:${icsEscape(r.name)} — ${icsEscape(e.title || e.kind)}`);
    lines.push(`DESCRIPTION:${icsEscape([e.title, e.time || 'Exact cut-off time not verified; submit early.', e.basis, 'Check the official call before applying.', r.links?.admission].filter(Boolean).join('\n'))}`);
    if (r.links?.admission) lines.push(`URL:${r.links.admission.replace(/[\r\n]/g,'')}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
