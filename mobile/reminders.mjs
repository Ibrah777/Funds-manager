export function reminderPlan(schedule,now){
 const days=new Map();
 for(const x of schedule){
  if(x.settled)continue;
  const [year,month,day]=x.date.split("-").map(Number);
  const at=new Date(year,month-1,day,9,0,0,0);
  at.setDate(at.getDate()-1);
  if(at.getTime()<=now.getTime())continue;
  const id=1000000+at.getFullYear()*10000+(at.getMonth()+1)*100+at.getDate();
  if(!days.has(id))days.set(id,{id,at,count:0});
  days.get(id).count++;
 }
 return [...days.values()].sort((a,b)=>a.at-b.at).slice(0,30);
}
