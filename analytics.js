"use strict";
function shiftMonth(month, offset) {
  const [year,m]=month.split("-").map(Number);
  const d=new Date(0);d.setUTCFullYear(year,m-1+offset,1);
  return d.toISOString().slice(0,7);
}

function cashflow(transactions, month, count=6) {
  const periods=Array.from({length:count},(_,i)=>({month:shiftMonth(month,i-count+1),income:0,expense:0,count:0}));
  const lookup=new Map(periods.map(p=>[p.month,p]));
  for(const t of transactions){const p=lookup.get(t.date.slice(0,7));if(!p||t.transfer)continue;p[t.type]+=t.cents;p.count++;}
  return periods.map(p=>({...p,net:p.income-p.expense}));
}

function recurringExpenses(transactions, selectedMonth) {
  const groups=new Map(), first=shiftMonth(selectedMonth,-3);
  const previous=[shiftMonth(selectedMonth,-3),shiftMonth(selectedMonth,-2),shiftMonth(selectedMonth,-1)];
  for(const t of transactions){
    if(t.type!=="expense"||t.transfer||t.date.slice(0,7)<first||t.date.slice(0,7)>selectedMonth)continue;
    const merchant=t.description.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ");
    const key=JSON.stringify([t.account||"Principal",merchant]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(t);
  }
  const recurring=[];
  for(const rows of groups.values()){
    const history=previous.map(m=>rows.filter(t=>t.date.startsWith(m+"-")));
    if(history.some(r=>r.length!==1))continue;
    const items=history.flat(),amounts=items.map(t=>t.cents).sort((a,b)=>a-b),median=amounts[1];
    if((amounts[2]-amounts[0])/median>0.20)continue;
    const days=items.map(t=>Number(t.date.slice(8))).sort((a,b)=>a-b);
    if(days[2]-days[0]>7)continue;
    const [y,m]=selectedMonth.split("-").map(Number),lastDay=new Date(Date.UTC(y,m,0)).getUTCDate();
    const due=selectedMonth+"-"+String(Math.min(lastDay,days[1])).padStart(2,"0");
    const paid=rows.filter(t=>t.date.startsWith(selectedMonth+"-")&&Math.abs(t.cents-median)/median<=0.20);
    recurring.push({label:items[2].description,account:items[2].account||"Principal",category:items[2].category,cents:median,due,paid:paid.length>0,paidCents:paid.reduce((s,t)=>s+t.cents,0)});
  }
  return recurring.sort((a,b)=>a.due.localeCompare(b.due)||a.label.localeCompare(b.label));
}

function remainingRecurring(rows, today, month) {
  if(today.slice(0,7)!==month)return null;
  const upcoming=rows.filter(r=>!r.paid&&r.due>=today), overdue=rows.filter(r=>!r.paid&&r.due<today);
  return {upcoming:upcoming.reduce((s,r)=>s+r.cents,0),overdue:overdue.reduce((s,r)=>s+r.cents,0),count:upcoming.length};
}
if(typeof module!=="undefined")module.exports={shiftMonth,cashflow,recurringExpenses,remainingRecurring};
