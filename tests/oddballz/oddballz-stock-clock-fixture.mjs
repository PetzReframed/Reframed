// Wednesday at 12:05 preserves the weekday and time of the original seeded
// scenarios. On the second of the month a fresh room skips the away-hunger roll.
export const stockPlaypenClock=()=>new Date(2026,11,2,12,5);
export function stockVisitDateRows(){
 const date=stockPlaypenClock();
 return [[55,date.getDate()],[56,date.getMonth()+1],[57,date.getFullYear()-1900]];
}
