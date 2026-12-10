import assert from 'node:assert/strict';
import {cents,excelDate,excelTime,defaultDay,totals,importRows,fridayPeriod,allocatePayment,isAgendaDay,missingDefaultDays,untouchedDefault,mergeOwnerTurn,isScheduledStatus,isWorkedTurn} from './domain.mjs';
assert.equal(cents("72,50"),72.5);assert.equal(cents("72.50"),72.5);assert.equal(cents(" 1,5 "),1.5);
assert.equal(excelDate('46279.0'),'2026-09-14');
assert.equal(excelDate('19/09/2026'),'2026-09-19');
assert.equal(excelDate('46063.0'),'2026-02-10');
assert.equal(excelTime('0.3229166666666667'),'07:45');
const t=defaultDay('2026-09-15');assert.equal(t.turns.length,2);assert.equal(totals(t,'2026-09-14').earned,0);t.turns[1].status='not-needed';
t.turns[0].attendance='yes';t.paid=4;assert.deepEqual(totals(t),{hours:1,earned:10,paid:4,pending:6});
t.turns[1].attendance='yes';t.turns[1].status='planned';assert.equal(totals(t).earned,30);
const row={A:'46287.0',C:'Mañana + tarde',D:'Sí',E:'0.3333333333333333',F:'0.375',G:'No',H:'0.71875',I:'0.8020833333333334',M:'10',O:'10',Q:'46063.0',R:'Nota original'};
const d=importRows([row])[0];assert.equal(d.notes,'Nota original');assert.equal(d.turns[1].attendance,'no');assert.equal(d.payments[0].date,'2026-02-10');assert.deepEqual(d.source,row);assert.equal(totals(d).pending,0);
assert.equal(importRows([{A:'Fecha'},{}]).length,0);
console.log('Dates, torns, hores, pagaments i preservació d’importació: OK');

assert.deepEqual(fridayPeriod('2026-10-04'),{from:'2026-09-28',to:'2026-10-02'});
assert.deepEqual(fridayPeriod('2026-10-02'),{from:'2026-09-28',to:'2026-10-02'});
const a=defaultDay('2026-09-28'),b=defaultDay('2026-09-29');a.turns[0].attendance='yes';a.paid=2.5;b.turns[0].attendance='yes';b.turns[1].status='not-needed';
assert.deepEqual(allocatePayment([b,a],15),[{date:a.date,amount:10},{date:b.date,amount:5}]);
assert.deepEqual(allocatePayment([a,b],20),[{date:a.date,amount:10},{date:b.date,amount:10}]);
assert.throws(()=>allocatePayment([a,b],20.01));assert.throws(()=>allocatePayment([a,b],0));
assert.equal(a.paid,2.5);assert.equal(b.paid,0);
console.log('Pagaments conjunts: import exacte, pagament parcial i límit de saldo OK');

const scheduled=defaultDay('2026-09-28');
assert.equal(totals(scheduled,'2026-09-28').earned,0); // A scheduled shift is not yet done.
scheduled.turns[0].attendance='yes'; // Roger explicitly confirms attendance.
assert.equal(totals(scheduled,'2026-09-28').earned,12.5);
scheduled.turns[0].end='09:30';assert.equal(totals(scheduled,'2026-09-28').earned,17.5);
scheduled.turns[0].status='not-needed';assert.equal(totals(scheduled,'2026-09-28').earned,0);
scheduled.turns[0].status='unavailable';assert.equal(totals(scheduled,'2026-09-28').earned,0);
scheduled.turns[0].status='planned';scheduled.turns[0].attendance='no';assert.equal(totals(scheduled,'2026-09-28').earned,0);
console.log('Horaris: confirmació manual, canvis d’hora, futur i cancel·lacions OK');

assert.equal(isAgendaDay({role:'anna'},'test-user-uid'),false);
assert.equal(isAgendaDay(defaultDay('2026-10-05'),'2026-10-05'),true);
assert.equal(isAgendaDay(defaultDay('2026-10-05'),'test-user-uid'),false);
console.log('Documents de permisos fora del calendari: OK');

const defaults=missingDefaultDays(['2026-10-05','2026-10-06'],'2026-10-05','2026-10-11');
assert.deepEqual(defaults.map(d=>d.date),['2026-10-07','2026-10-08','2026-10-09']);
assert.equal(defaults[0].turns[0].start,'16:30');assert.equal(defaults[0].automatic,true);
assert.equal(untouchedDefault(defaults[0]),true);
assert.deepEqual(defaultDay('2026-12-09').turns.map(t=>[t.start,t.end]),[['16:30','18:30']]);
assert.deepEqual(defaultDay('2026-12-16').turns.map(t=>[t.start,t.end]),[['16:45','18:45']]);
const edited=structuredClone(defaults[0]);edited.automatic=false;assert.equal(untouchedDefault(edited),false);
const reply=structuredClone(defaults[0]);reply.turns[0].confirmation='no';assert.equal(untouchedDefault(reply),false);
const paid=structuredClone(defaults[0]);paid.paid=5;assert.equal(untouchedDefault(paid),false);
assert.deepEqual(missingDefaultDays([],'2027-06-23','2027-06-22'),[]);
console.log('Horari automàtic: dies existents, caps de setmana i canvis preservats OK');

const annaCannotCome={id:'afternoon',start:'17:15',end:'19:15',status:'unavailable',attendance:'pending',confirmation:'no'};
const annaNowComes=mergeOwnerTurn({...annaCannotCome,status:'planned'},annaCannotCome);
assert.equal(annaNowComes.status,'planned');
assert.equal(annaNowComes.confirmation,'pending'); // Roger's new plan clears the obsolete unavailability alert.
assert.equal(mergeOwnerTurn({...annaNowComes,confirmation:'no'}, {...annaCannotCome,status:'planned'}).confirmation,'pending'); // Repair a previously saved inconsistent planned/no turn.
assert.equal(mergeOwnerTurn({...annaCannotCome,status:'not-needed'},annaCannotCome).confirmation,'no'); // Other statuses do not silently change Anna's alert.
assert.equal(mergeOwnerTurn({...annaNowComes}, {...annaNowComes,confirmation:'yes'}).confirmation,'yes');
console.log('Canviar de «No pot venir» a «Ve» neteja avisos obsolets: OK');

// «Previst» és una previsió. «Ve» confirma la feina feta en dies d'avui o passats.
assert.equal(isScheduledStatus('planned'),true);
assert.equal(isScheduledStatus('coming'),true);
assert.equal(isScheduledStatus('unavailable'),false);
const comingDay=defaultDay('2026-10-15');comingDay.turns[0].status='coming';
assert.equal(totals(comingDay,'2026-10-14').earned,0); // A future date never creates a debt.
assert.equal(totals(comingDay,'2026-10-15').earned,10); // Existing pending 'coming' days count immediately.
assert.equal(isWorkedTurn(comingDay.turns[0],'2026-10-15','2026-10-15'),true);
assert.equal(isWorkedTurn(comingDay.turns[0],'2026-10-15','2026-10-14'),false);
comingDay.turns[0].attendance='yes';
assert.equal(totals(comingDay,'2026-10-15').earned,10);
comingDay.turns[0].attendance='no';
assert.equal(totals(comingDay,'2026-10-15').earned,0); // Explicit no-show overrides 'Ve'.
comingDay.turns[0].attendance='pending';
comingDay.turns[0].confirmation='no';
assert.equal(totals(comingDay,'2026-10-15').earned,0); // Ana's no-show warning must not bill.
assert.equal(mergeOwnerTurn({...annaCannotCome,status:'coming'},annaCannotCome).confirmation,'pending');
console.log('Previst i Ve separats, confirmació manual i cobrament: OK');

// A manual "Fet" on the day must remain a worked turn and count for payment.
const oct22manual=defaultDay('2026-10-22');
oct22manual.turns[0]=mergeOwnerTurn({...oct22manual.turns[0],attendance:'yes'},oct22manual.turns[0]);
assert.equal(isWorkedTurn(oct22manual.turns[0],'2026-10-22','2026-10-22'),true);
assert.equal(totals(oct22manual,'2026-10-22').earned,10);
