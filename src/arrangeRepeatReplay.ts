import { nextRepeatDate, repeatRule, validDate, type RepeatCompletion } from './arrangeRepeat';

type Fields = Record<string, unknown>;

// Keep the last verified pending slot alongside the existing per-file identity.
// A date alone cannot identify an occurrence (rescheduling and undo are legal).
export function pendingSlot(fields: Fields) {
 const rows = fields.repeat_history as RepeatCompletion[] | undefined;
 if (!rows?.length || !fields.repeat || !validDate(fields.date) || fields.completed_at ||
     fields.repeat_closed || fields.repeat_resume !== undefined || fields.repeat_resume_instance !== undefined ||
     (fields.repeat_reopened as RepeatCompletion[] | undefined)?.length ||
     typeof fields.repeat_instance !== 'string' || !fields.repeat_instance) return;
 return { instance:fields.repeat_instance, date:fields.date, cadence:JSON.stringify(repeatRule(fields.repeat)),
  count:rows.length, tail:rows[rows.length-1]!.id };
}
export type PendingSlot = NonNullable<ReturnType<typeof pendingSlot>>;

export function replayedHistory(fields: Fields) {
 if (!Array.isArray(fields.repeat_history)) return;
 const kept = new Map<string,RepeatCompletion>(), copies = new Set<number>();
 for (const [i,row] of fields.repeat_history.entries()) {
  if (!row || typeof row.id !== 'string' || !row.id) return;
  const prior = kept.get(row.id);
  if (!prior) kept.set(row.id,row);
  else if (JSON.stringify(prior) === JSON.stringify(row)) copies.add(i);
  else return;
 }
 if (!copies.size || kept.has(String(fields.repeat_instance))) return;
 const unique = {...fields,repeat_history:[...kept.values()]};
 const slot = pendingSlot(unique);
 if (!slot) return;
 const rule = repeatRule(fields.repeat)!;
 const repeated = [...copies].map(i=>(fields.repeat_history as RepeatCompletion[])[i]!);

 const matches = (other: PendingSlot | undefined): other is PendingSlot => {
  return !!other && other.instance===slot.instance && other.cadence===slot.cadence &&
   other.count===slot.count && other.tail===slot.tail && validDate(other.date);
 };

 // The date must be independently witnessed. Use the cadence only to check
 // whether the old tick explains a rollback, never to invent the pending day.
 const recover = (source:string, date:string) => {
  if (date !== slot.date && (date < slot.date ||
    !repeated.some(row=>validDate(row.date) && nextRepeatDate(row.date,rule)===slot.date))) return;
  // Splice only the copied YAML rows. The caller checks all fields and the intact body again.
  const lines=source.split('\n');
  let inHistory=false, index=-1, drop=false, end=false;
  const restored=lines.filter((line,n)=>{
   if (n>0 && /^---\s*$/.test(line)) end=true;
   if (end) return true;
   if (/^repeat_history:\s*$/.test(line)) inHistory=true;
   else if (/^\S/.test(line)) { inHistory=false; drop=false; }
   if (inHistory && /^  - /.test(line)) drop=copies.has(++index);
   return !drop || !line.trim() || /^\s*#/.test(line);
  }).join('\n');
  if (!end || index+1!==kept.size+copies.size) return;
  if (date===slot.date) return restored;
  return restored.replace(/^date: (['"]?)\d{4}-\d\d-\d\d\1(?=\r?$)/m,(_,quote)=>'date: '+quote+date+quote);
 };
 return { unique, matches, recover, count:copies.size, occurrence:repeated[0]!.id };
}
