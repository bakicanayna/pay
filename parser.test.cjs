const {test} = require('node:test');
const assert = require('node:assert/strict');
const parser = require('./parser.js');
const markdown = `oTree
### Session
| Session code | hvjcd1dg |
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
  const text = 'Session\nSession code\thvjcd1dg\nParticipants\nCode\tLabel\tProgress\tStatus\tPayoff (bonus)\tTotal\ni1qujqz5\t\t0/15\t\t$0.00\t$2.50\nyztkak31\t2\t15/15\tCompleted\t$10.00\t$12.50\n\nSummary\nTotal payments\t$15.00';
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
  assert.throws(() => parser.parse('oTree Session code hvjcd1dg'), /No Participants table found/);
});
test('session metadata comes from Markdown, tab-separated and vertical copies', () => {
  for (const text of [
    '### Session\n| Session config | short_estimation_2_engineering_bill_only |\n| --- | --- |\n| Session code | hvjcd1dg |',
    'Session\nSession config\tshort_estimation_2_engineering_bill_only\nSession code\thvjcd1dg',
    'Session\nSession config\nshort_estimation_2_engineering_bill_only\nSession code\nhvjcd1dg'
  ]) assert.deepEqual(parser.session(text), {config:'short_estimation_2_engineering_bill_only', code:'hvjcd1dg'});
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
