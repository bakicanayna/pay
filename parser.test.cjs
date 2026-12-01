const {test} = require('node:test');
const assert = require('node:assert/strict');
const parser = require('./parser.js');
const markdown = `oTree
### Session
| Session code | 123abc |
### Participants
| Code | Label | Progress | Status | Payoff (bonus) | Total |
| --- | --- | --- | --- | --- | --- |
| i1qujqz5 | | 0/15 | | $0.00 | $2.50 |
| yztkak31 | | 0/15 | | $0.00 | $2.50 |
| n8vg4c8k | | 0/15 | | $0.00 | $2.50 |
### Summary
| Total payments | $7.50 |
| Mean payment | $2.50 |`;
test('user example: preserve empty cells and exclude session and summary', () => {
  const rows = parser.parse(markdown);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(r => [r.code, r.label, r.status, r.payoff, r.total]), [
    ['i1qujqz5', '', '', '$0.00', '$2.50'],
    ['yztkak31', '', '', '$0.00', '$2.50'],
    ['n8vg4c8k', '', '', '$0.00', '$2.50']
  ]);
  assert.deepEqual(parser.sort(rows).map(r => r.code), rows.map(r => r.code));
});
test('browser tab-separated selection preserves blanks', () => {
  const text = 'Session\nSession code\t123abc\nParticipants\nCode\tLabel\tProgress\tStatus\tPayoff (bonus)\tTotal\ni1qujqz5\t\t0/15\t\t$0.00\t$2.50\nyztkak31\t2\t15/15\tCompleted\t$10.00\t$12.50\n\nSummary\nTotal payments\t$15.00';
  const rows = parser.parse(text);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].label, '');
  assert.equal(rows[0].status, '');
  assert.equal(rows[1].status, 'Completed');
});
test('numeric labels, monetary sorting, stable ties and blanks last in both directions', () => {
  const rows = ['10','2','1','','3'].map((label, index) => ({label,index,total:['$9.50','$15.00','$2.50','$1,002.50','$8.00'][index]}));
  assert.deepEqual(parser.sort(rows).map(r => r.label), ['1','2','3','10','']);
  assert.deepEqual(parser.sort(rows, 'label', 'desc').map(r => r.label), ['10','3','2','1','']);
  assert.deepEqual(parser.sort(rows, 'total', 'desc').map(r => r.total), ['$1,002.50','$15.00','$9.50','$8.00','$2.50']);
});
test('whitespace row fallback handles missing label and status', () => {
  const rows = parser.parse('Participants\nCode Label Progress Status Payoff (bonus) Total\ni1qujqz5    0/15     $0.00   $2.50\nyztkak31  12  15/15  Completed  $4.00  $6.50\nSummary\nTotal payments $9.00');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].label, '');
  assert.equal(rows[0].status, '');
  assert.equal(rows[1].label, '12');
});
test('invalid input produces actionable error', () => {
  assert.throws(() => parser.parse('oTree Session code 123abc'), /No Participants table found/);
});
test('session metadata comes from Markdown, tab-separated and vertical copies', () => {
  for (const text of [
    '### Session\n| Session config | public_goods |\n| --- | --- |\n| Session code | 123abc |',
    'Session\nSession config\tpublic_goods\nSession code\t123abc',
    'Session\nSession config\npublic_goods\nSession code\n123abc'
  ]) assert.deepEqual(parser.session(text), {config:'public_goods', code:'123abc'});
  assert.deepEqual(parser.session('Participants\nCode\tLabel'), {config:'',code:''});
});
test('alternate payment names preserve source headings and monetary sorting', () => {
  for (const [bonus, total] of [['Bonus','Total payment'], ['Earnings (USD)','Final payout'], ['Reward','Amount due'], ['Experimental payment','Total earnings']]) {
    const text = markdown.replace('Payoff (bonus)', bonus).replace('| Total |', '| ' + total + ' |');
    const page = parser.parsePage(text);
    assert.equal(page.rows.length, 3);
    assert.equal(page.headings.payoff, bonus);
    assert.equal(page.headings.total, total);
    assert.equal(page.rows[0].total, '$2.50');
  }
});
test('arbitrary payment headings work in the original oTree layout', () => {
  const text = 'Participants\nCode\tLabel\tProgress\tStatus\tTask amount\tAmount to pay\ni1qujqz5\t10\t15/15\tCompleted\t$8.00\t$10.50\nyztkak31\t2\t15/15\tCompleted\t$10.00\t$12.50\nSummary\nTotal payments\t$23.00';
  const page = parser.parsePage(text);
  assert.equal(page.headings.payoff, 'Task amount');
  assert.equal(page.headings.total, 'Amount to pay');
  assert.deepEqual(parser.sort(page.rows, 'total', 'desc').map(row => row.total), ['$12.50', '$10.50']);
  assert.deepEqual(parser.sort(page.rows).map(row => row.label), ['2','10']);
});
test('recognized aliases can be reordered without swapping bonus and total', () => {
  const page = parser.parsePage('Label\tFinal payment\tStatus\tCode\tBonus\n4\t$14.50\tCompleted\ti1qujqz5\t$12.00');
  assert.equal(page.rows[0].payoff, '$12.00');
  assert.equal(page.rows[0].total, '$14.50');
  assert.equal(page.headings.total, 'Final payment');
});
test('vertical browser headers retain custom payment names', () => {
  const page = parser.parsePage('Participants\nCode\nLabel\nProgress\nStatus\nTask amount\nPayment\ni1qujqz5\t\t0/15\t\t$0.00\t$2.50');
  assert.equal(page.headings.payoff, 'Task amount');
  assert.equal(page.headings.total, 'Payment');
  assert.equal(page.rows[0].label, '');
});
test('default heading names return on the next standard import', () => {
  parser.parsePage(markdown.replace('Payoff (bonus)', 'Bonus'));
  assert.equal(parser.parsePage(markdown).headings.payoff, 'Payoff (bonus)');
});

// Captured from the public_goods demo's Summary payments screen on 2026-12-01.
// All 43 readymade demos used this eight-column layout during the audit.
const currentHeader = ['#','Code','Label','Progress','stopped_at','Status','Payoff (bonus)','Total'];
const currentRows = [
  ['P1','3gbe5u0j','','0/3','','','$0.00','$0.00'],
  ['P2','71tkflds','','0/3','','','$0.00','$0.00'],
  ['P3','kfsqw6fr','','0/3','','','$0.00','$0.00']
];
const currentSession = 'Session\nSession config\tpublic_goods\nSession code\ti4hidqsp\nParticipation fee\t$0.00\nTotal payments\t$0.00\nMean payment\t$0.00\n\nParticipants\n';
test('current oTree demo: extra columns and summary above participants preserve alignment', () => {
  const text = currentSession + [currentHeader,...currentRows].map(row=>row.join('\t')).join('\n');
  const page = parser.parsePage(text);
  assert.deepEqual(page.rows.map(row=>[row.code,row.label,row.progress,row.status,row.payoff,row.total]), currentRows.map(row=>[row[1],row[2]||row[0],row[3],row[5],row[6],row[7]]));
  assert.deepEqual(parser.session(text), {config:'public_goods',code:'i4hidqsp'});
});
test('linked Markdown headings from current oTree remain readable', () => {
  const header = currentHeader.map(name=>`[${name}](https://demo.on.otree.org/SessionPayments/i4hidqsp#)`);
  const text = [header,header.map(()=>'---'),...currentRows].map(row=>'| '+row.join(' | ')+' |').join('\n');
  const page = parser.parsePage(text);
  assert.equal(page.rows.length,3);
  assert.equal(page.headings.code,'Code');
  assert.equal(page.headings.payoff,'Payoff (bonus)');
  assert.equal(page.headings.total,'Total');
});
test('vertical headings support participant numbers and stopped_at without shifting blank cells', () => {
  const text = currentSession + currentHeader.join('\n') + '\n' + currentRows.map(row=>row.join('\t')).join('\n');
  assert.equal(parser.parsePage(text).rows.length,3);
  assert.equal(parser.parsePage(text).rows[0].label,'P1');
});
test('custom money headings work with the new auxiliary columns and non-empty stopped_at', () => {
  const header = currentHeader.map(name=>name==='Payoff (bonus)'?'Task amount':name==='Total'?'Amount to pay':name);
  const row = ['P1','3gbe5u0j','12','3/3','public_goods.Results','Completed','$8.00','$10.50'];
  for (const separator of ['\t','\n']) {
    const page = parser.parsePage('Participants\n'+header.join(separator)+'\n'+row.join('\t'));
    assert.equal(page.rows[0].code,'3gbe5u0j');
    assert.equal(page.rows[0].label,'12');
    assert.equal(page.rows[0].status,'Completed');
    assert.equal(page.rows[0].payoff,'$8.00');
    assert.equal(page.rows[0].total,'$10.50');
    assert.equal(page.headings.total,'Amount to pay');
  }
});

// Actual text/plain clipboard from Select all → Copy on the reported session.
const headerlessClipboard = `Demo
Sessions
Rooms
Data
crazy_eights: Card game (crazy eights): session 'uczci81x' (demo)
Summary
PayPal / Venmo (0)
Amazon Gift Cards (0)
Session
Session config\tcrazy_eights
Session code\tuczci81x
Participation fee\t$0.00
Total payments\t$0.00
Mean payment\t$0.00

Participants
P1\tg7307l69\t\t0/3\t\t\t$0.00\t$0.00
P2\t8wda7oq3\t\t0/3\t\t\t$0.00\t$0.00
`;
test('reported crazy_eights clipboard: sortable headers are absent from text/plain', () => {
  const page = parser.parsePage(headerlessClipboard);
  assert.deepEqual(page.rows.map(r=>[r.code,r.label,r.progress,r.status,r.payoff,r.total]),[
    ['g7307l69','P1','0/3','','$0.00','$0.00'],
    ['8wda7oq3','P2','0/3','','$0.00','$0.00']
  ]);
  assert.deepEqual(parser.session(headerlessClipboard),{config:'crazy_eights',code:'uczci81x'});
});
test('headerless current rows preserve labels, stopped_at alignment and nonzero amounts', () => {
  const rows = parser.parse('Participants\nP2\tg7307l69\t10\t3/3\tcrazy_eights.Results\tCompleted\t$7.25\t$9.75\nP1\t8wda7oq3\t2\t1/3\tcrazy_eights.Play\tIn progress\t$1.00\t$3.50');
  assert.deepEqual(parser.sort(rows).map(r=>[r.label,r.status,r.payoff,r.total]),[
    ['2','In progress','$1.00','$3.50'],['10','Completed','$7.25','$9.75']
  ]);
});
test('headerless current table-only copy works without page navigation or metadata', () => {
  const rows = parser.parse('P1\tg7307l69\t\t0/3\t\t\t$0.00\t$0.00');
  assert.equal(rows.length,1);
  assert.equal(rows[0].code,'g7307l69');
});
test('headerless inference rejects malformed or ambiguous current layouts as a whole', () => {
  for (const text of [
    'Participants\nP1\tg7307l69\t\t0/3\t\t\t$0.00\t$0.00\nP2\t8wda7oq3\t\t0/3\t\t$0.00\t$0.00',
    'Participants\nP1\tinvalid-code\t\t0/3\t\t\t$0.00\t$0.00',
    'Participants\nP1\tg7307l69\t\tunknown\t\t\t$0.00\t$0.00',
    'Participants\nP1\tg7307l69\t\t0/3\t\t\t$0.00\tunknown'
  ]) assert.throws(()=>parser.parsePage(text),/No Participants table found/);
});
test('participant-number labels sort naturally and stay paired with their payments', () => {
  const text = [currentHeader,
    ['P10','3gbe5u0j','','3/3','','Completed','$7.25','$9.75'],
    ['P2','71tkflds','','3/3','','Completed','$1.00','$3.50'],
    ['P1','kfsqw6fr','','0/3','','','$0.00','$2.50']
  ].map(row=>row.join('\t')).join('\n');
  const rows = parser.parse(text);
  assert.deepEqual(parser.sort(rows).map(row=>[row.label,row.total]),[['P1','$2.50'],['P2','$3.50'],['P10','$9.75']]);
  assert.deepEqual(parser.sort(rows,'label','desc').map(row=>row.label),['P10','P2','P1']);
});
test('explicit labels take precedence over participant numbers, including zero', () => {
  const text = [currentHeader,
    ['P1','3gbe5u0j','Terminal 12','3/3','','Completed','$8.00','$10.50'],
    ['P2','71tkflds','0','0/3','','','$0.00','$2.50'],
    ['P3','kfsqw6fr',' ','0/3','','','$0.00','$2.50']
  ].map(row=>row.join('\t')).join('\n');
  assert.deepEqual(parser.parse(text).map(row=>row.label),['Terminal 12','0','P3']);
});
test('participant-number fallback follows the # heading when columns are reordered', () => {
  const rows = parser.parse('Total\t#\tLabel\tStatus\tCode\tBonus\n$10.50\tP4\t\tCompleted\t3gbe5u0j\t$8.00');
  assert.equal(rows[0].label,'P4');
  assert.equal(rows[0].total,'$10.50');
});
const banditMarkdown = require('node:fs').readFileSync(require('node:path').join(__dirname,'fixtures/bandit-empty-headings.md'),'utf8');
test('reported bandit Markdown with empty column headings imports all six participant identifiers', () => {
  const page = parser.parsePage(banditMarkdown);
  assert.deepEqual(page.rows.map(r=>[r.label,r.code,r.status,r.payoff,r.total]),[
    ['P1','8p89c0r2','','$0.00','$0.00'],
    ['P2','5vvsqfbr','','$0.00','$0.00'],
    ['P3','z1xum44u','','$0.00','$0.00'],
    ['P4','furv9cey','','$0.00','$0.00'],
    ['P5','zs30k3m2','','$0.00','$0.00'],
    ['P6','wgaz3gzz','','$0.00','$0.00']
  ]);
  assert.deepEqual(parser.session(banditMarkdown),{config:'bandit',code:'ud7z5xk5'});
});
test('empty-heading Markdown keeps explicit labels and excludes a following Summary', () => {
  const text = banditMarkdown.replace('| P1 | 8p89c0r2 |   |','| P1 | 8p89c0r2 | Terminal 12 |')+'\n### Summary\n| Total payments | $0.00 |';
  const rows=parser.parse(text);
  assert.equal(rows.length,6);
  assert.equal(rows[0].label,'Terminal 12');
  assert.equal(rows[1].label,'P2');
});
test('empty-heading Markdown rejects a damaged payment row without silently truncating the list', () => {
  assert.throws(()=>parser.parse(banditMarkdown.replace('| P6 | wgaz3gzz |   | 0/3 |   |   | $0.00 | $0.00 |','| P6 | wgaz3gzz |   | 0/3 |   | $0.00 | $0.00 |')),/No Participants table found/);
});
