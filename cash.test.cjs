const {test} = require('node:test');
const assert = require('node:assert/strict');
const {toCents,breakdown} = require('./cash.js');
test('amounts use exact cents and reject rounding, negatives and other currencies',()=>{
 assert.equal(toCents('$1,234.50'),123450);
 assert.equal(toCents('$0.10'),10);
 for(const value of ['2.505','-1.00','€4.50','NaN','']) assert.equal(toCents(value),null);
});
test('selected subsets are solved exactly when a greedy choice would fail',()=>{
 const result=breakdown([30],[25,10]);
 assert.equal(result.rows[0].exact,true);
 assert.deepEqual(result.counts,[0,3]);
});
test('cash totals sum separate envelopes rather than decomposing the grand total',()=>{
 const result=breakdown([1500,1500],[2000,1000,500]);
 assert.deepEqual(result.counts,[0,2,2]);
 assert.equal(result.coveredCents,3000);
 assert.equal(result.pieces,4);
});
test('impossible payments stay unresolved without rounding or overpaying',()=>{
 const result=breakdown([250,300],[100]);
 assert.equal(result.rows[0].exact,false);
 assert.equal(result.rows[0].counts,null);
 assert.deepEqual(result.counts,[3]);
 assert.equal(result.exactCount,1);
 assert.equal(result.coveredCents,300);
});
test('zero requires no cash and no selected denominations',()=>{
 const result=breakdown([0,100],[]);
 assert.equal(result.rows[0].exact,true);
 assert.equal(result.rows[1].exact,false);
 assert.equal(result.pieces,0);
});
test('minimal-piece solution and reconstructions preserve exact totals',()=>{
 const result=breakdown([1500,950,800,250,250],[2000,1000,500,100,25,10,5,1]);
 for(const row of result.rows) {
  assert.equal(row.exact,true);
  assert.equal(row.counts.reduce((sum,n,i)=>sum+n*result.denominations[i],0),row.amount);
 }
 assert.equal(result.coveredCents,3750);
 assert.equal(result.counts[0],0);
});
test('nonstandard selection minimizes piece count',()=>{
 const result=breakdown([6],[4,3,1]);
 assert.deepEqual(result.counts,[0,2,0]);
 assert.equal(result.pieces,2);
});
test('large inputs fail clearly without allocating excessive memory',()=>{
 const result=breakdown([1000001,10],[1]);
 assert.equal(result.rows[0].reason,'Amount exceeds calculator limit');
 assert.equal(result.rows[1].exact,true);
});
test('round up uses exact increments and keeps existing multiples unchanged',()=>{
 const {roundUp}=require('./cash.js');
 assert.equal(roundUp(251,10),260);
 assert.equal(roundUp(251,25),275);
 assert.equal(roundUp(250,25),250);
 assert.equal(roundUp(1,100),100);
 assert.equal(roundUp(0,25),0);
 assert.equal(roundUp(null,10),null);
 assert.equal(roundUp(-10,25),null);
 assert.equal(roundUp(100,0),null);
});
