const {test}=require('node:test');
const assert=require('node:assert/strict');
const parser=require('./parser.js');
const choices={label:0,total:2,code:1,status:null,payoff:null,fallback:null};
test('unfamiliar Markdown maps chosen identifiers and payment amounts, preserving source order',()=>{
  const text='### Session\n| Session config | custom_task |\n| Session code | abc123 |\n\n### Participants\n| Workstation | Reference | Cash envelope | Notes |\n| --- | --- | --- | --- |\n| 10 | abc | $12.50 | cash |\n| 2 | def | $8.25 | cash |';
  const tables=parser.discoverTables(text);
  assert.equal(tables.length,2);
  assert.equal(tables[0].format,'Markdown');
  assert.equal(parser.suggestMapping(tables[0]).total,null);
  const page=parser.mapTable(tables[0],{mapping:choices});
  assert.equal(page.headings.total,'Cash envelope');
  assert.deepEqual(page.rows.map(row=>[row.label,row.code,row.total,row.payoff]),[['10','abc','$12.50',''],['2','def','$8.25','']]);
  assert.deepEqual(parser.sort(page.rows).map(row=>row.label),['2','10']);
});
test('tab-separated, CSV, semicolon and aligned text share the same mapping',()=>{
  for(const delimiter of ['\t',',',';','   ']){
    const table=parser.discoverTables([['Seat','Reference','Payment'],['10','abc','$12.50'],['2','def','$8.25']].map(row=>row.join(delimiter)).join('\n'))[0];
    assert.equal(table.hasHeader,true);
    const page=parser.mapTable(table,{mapping:choices});
    assert.deepEqual(page.rows.map(row=>row.total),['$12.50','$8.25']);
  }
});
test('quoted CSV preserves commas, escaped quotes and line breaks inside cells',()=>{
  const table=parser.discoverTables('Seat,Reference,Payment\n"Seat, A","ref ""one""","$1,200.50"\n"Seat\nB",two,$8.25')[0];
  const rows=parser.mapTable(table,{mapping:choices}).rows;
  assert.equal(rows[0].label,'Seat, A');assert.equal(rows[0].code,'ref "one"');
  assert.equal(parser.money(rows[0].total),1200.5);assert.equal(rows[1].label,'Seat\nB');
});
test('table selection retains separate tables and puts payment data before session metadata',()=>{
  const tables=parser.discoverTables('Session config\tcustom_task\nSession code\tabc123\n\nSeat\tPayment\n1\t$10.00\n2\t$12.00');
  assert.equal(tables.length,2);assert.deepEqual(parser.describeTable(tables[0]).headers,['Seat','Payment']);
});
test('header setting can preserve a first participant row when there are no headers',()=>{
  const table=parser.discoverTables('P1\ta\t$12.50\nP2\tb\t$8.25')[0];
  assert.equal(table.hasHeader,false);
  assert.equal(parser.mapTable(table,{hasHeader:false,mapping:choices}).rows.length,2);
  assert.equal(parser.mapTable(table,{hasHeader:true,mapping:choices}).rows.length,1);
});
test('known oTree columns suggest label fallback and keep custom payment headings',()=>{
  const table=parser.discoverTables('#\tCode\tLabel\tProgress\tstopped_at\tStatus\tTask amount\tAmount to pay\nP1\tabc12345\t\t0/3\t\t\t$1.00\t$3.50')[0];
  const mapping=parser.suggestMapping(table);
  assert.equal(mapping.total,7);assert.equal(mapping.payoff,6);assert.equal(mapping.fallback,0);
  assert.equal(parser.mapTable(table,{mapping}).rows[0].label,'P1');
  mapping.label=0;mapping.fallback=null;
  assert.equal(parser.mapTable(table,{mapping}).rows[0].total,'$3.50');
});
test('headerless full oTree rows can be remapped without losing participant numbers',()=>{
  const table=parser.discoverTables('P1\tabc12345\t\t0/3\t\t\t$1.00\t$3.50')[0];
  const rows=parser.mapTable(table,{mapping:parser.suggestMapping(table)}).rows;
  assert.equal(rows[0].label,'P1');assert.equal(rows[0].payoff,'$1.00');
});
test('optional code, status and bonus remain empty and row numbers require an explicit choice',()=>{
  const table=parser.discoverTables('Payment\tNotes\n$10.00\tCash\n$12.00\tCash')[0];
  const mapping={label:'row',total:0,code:null,status:null,payoff:null,fallback:null};
  const rows=parser.mapTable(table,{mapping}).rows;
  assert.deepEqual(rows.map(row=>[row.label,row.code,row.payoff]),[['1','',''],['2','','']]);
  assert.throws(()=>parser.mapTable(table,{mapping:{...mapping,label:null}}),/Label or Code/);
});
test('mapping refuses conflicting amount columns, invalid amounts and ragged rows',()=>{
  const valid=parser.discoverTables('Seat\tReference\tPayment\n1\tabc\t$12.50')[0];
  assert.throws(()=>parser.mapTable(valid,{mapping:{...choices,total:null}}),/full payment/);
  assert.throws(()=>parser.mapTable(valid,{mapping:{...choices,payoff:2}}),/own column/);
  assert.throws(()=>parser.mapTable(valid,{mapping:{...choices,label:20}}),/valid source columns/);
  const invalid=parser.discoverTables('Seat\tReference\tPayment\n1\tabc\t$12.50\n2\tdef\tunknown')[0];
  assert.throws(()=>parser.mapTable(invalid,{mapping:choices}),/Row 2.*invalid payment/);
  const ragged=parser.discoverTables('Seat\tReference\tPayment\n1\tabc\t$12.50\n2\t$8.25')[0];
  assert.throws(()=>parser.mapTable(ragged,{mapping:choices}),/different number/);
});
test('an empty custom Label uses the chosen fallback while explicit zero is preserved',()=>{
  const table=parser.discoverTables('Seat\tReference\tPayment\tParticipant\n\tabc\t$12.50\tP1\n0\tdef\t$8.25\tP2')[0];
  assert.deepEqual(parser.mapTable(table,{mapping:{...choices,fallback:3}}).rows.map(row=>row.label),['P1','0']);
});
test('unquoted CSV thousands separators cannot silently turn a payment into a smaller amount',()=>{
  const table=parser.discoverTables('Seat,Reference,Payment\n1,abc,$1,200.50')[0];
  assert.equal(table.hasHeader,true);
  assert.throws(()=>parser.mapTable(table,{mapping:choices}),/different number/);
});
test('a literal pipe inside a quoted CSV cell does not turn the CSV into a Markdown table',()=>{
  const table=parser.discoverTables('Seat,Reference,Payment\n"Desk | A",abc,$12.50\n"Desk | B",def,$8.25')[0];
  assert.equal(table.format,'Text · CSV');
  assert.deepEqual(parser.mapTable(table,{mapping:choices}).rows.map(row=>row.label),['Desk | A','Desk | B']);
});
