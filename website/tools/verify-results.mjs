// Reconstruct each 90% range from saved calibration pairs, without refitting.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const splits = JSON.parse(readFileSync(new URL('../app/engines.json',import.meta.url)));
const expected = {101:[45,46],202:[44,45],303:[48,50],404:[45,48],505:[42,37]};
const methods = ['Global','Adaptive'];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,[a,b].join(' vs '));
assert.deepEqual(Object.keys(splits),Object.keys(expected));
for(const [key,{rows,calibration}] of Object.entries(splits)){
  assert.equal(rows.length,52);
  assert.equal(calibration.length,52);
  assert.equal(new Set(rows.map(r=>r.id)).size,52);
  for(const [i,m] of methods.entries()){
    const scale = p => i===0 ? 1 : p+10;
    const q = calibration.map(([t,p])=>Math.abs(t-p)/scale(p)).sort((a,b)=>a-b)[47];
    let count=0;
    for(const row of rows){
      const {truth,pred}=row, [lo,hi]=row[m];
      const radius=q*scale(pred);
      close(Math.max(0,pred-radius),lo);
      close(pred+radius,hi);
      count+=Number(truth>=lo && truth<=hi);
    }
    assert.equal(count,expected[key][i]);
  }
  console.log('Verified split',key);
}
const rows=Object.values(splits).flatMap(s=>s.rows);
const mean=fn=>rows.reduce((s,r)=>s+fn(r),0)/rows.length;
assert.equal(mean(r=>Math.abs(r.pred-r.truth)).toFixed(4),'31.8644');
for(const [i,m] of methods.entries()){
  assert.equal(mean(r=>r[m][1]-r[m][0]).toFixed(4),['120.1869','115.4513'][i]);
  assert.equal(mean(r=>r[m][1]-r[m][0]+20*Math.max(r[m][0]-r.truth,r.truth-r[m][1],0)).toFixed(4),['171.0309','154.8349'][i]);
}
console.log('All 520 intervals, coverage counts, MAE, widths and losses verified.');
