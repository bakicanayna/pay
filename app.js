'use strict';
const $ = id => document.getElementById(id);
if (/Mac|iPhone|iPad/.test(navigator.platform || '')) {
  for (const modifier of document.querySelectorAll('[data-modifier]')) modifier.textContent = '⌘';
}
const columns = ['label', 'code', 'status', 'payoff', 'total'];
const defaultNames = {label:'Label', code:'Code', status:'Status', payoff:'Payoff (bonus)', total:'Total'};
let names = {...defaultNames};
let participants = [];
let sessionInfo = {config:'', code:''};
let clipboardHTML = '';
const highlights = new Set(['label', 'total']);
const sample = `oTree\nDemo   Sessions   Rooms   Data   Server Check
Public Goods: session '123abc' (demo)
Session
Session config\tpublic_goods
Session code\t123abc
Participation fee\t$2.50
Participants
Code\tLabel\tProgress\tStatus\tPayoff (bonus)\tTotal
i1qujqz5\t10\t15/15\tCompleted\t$7.00\t$9.50
yztkak31\t2\t15/15\tCompleted\t$12.50\t$15.00
n8vg4c8k\t1\t8/15\tIn progress\t$0.00\t$2.50
a3bv6md2\t3\t15/15\tCompleted\t$5.50\t$8.00
q7mc9vp4\t\t0/15\t\t$0.00\t$2.50
Summary
Total payments\t$37.50
Mean payment\t$7.50`;
function ordered() { return ParticipantParser.sort(participants, $('sort-key').value, $('sort-direction').value); }
function message(text, type = '') { $('message').textContent = text; $('message').className = 'message ' + type; }
function amount(value) {
  const currency = participants.find(row => /[$€£₺]/.test(row.total))?.total.match(/[$€£₺]/)?.[0] || '';
  return currency + value.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
}
function render() {
  for (const key of columns) {
    const th = document.querySelector('th[data-key="' + key + '"]');
    th.querySelector('div > span').textContent = names[key];
    th.querySelector('input').setAttribute('aria-label', 'Highlight ' + names[key] + ' column');
    th.querySelector('label').title = 'Highlight ' + names[key] + ' column';
    $('sort-key').querySelector('option[value="' + key + '"]').textContent = names[key];
  }
  $('session-config').textContent = sessionInfo.config || '—';
  $('session-config').title = sessionInfo.config || 'No session imported';
  $('session-code').textContent = sessionInfo.code || '—';
  const fragment = document.createDocumentFragment();
  for (const row of ordered()) {
    const tr = document.createElement('tr');
    for (const key of columns) {
      const td = document.createElement('td');
      td.dataset.key = key;
      td.textContent = row[key] || '—';
      td.classList.toggle('highlight', highlights.has(key));
      td.classList.toggle('number', key === 'payoff' || key === 'total');
      td.classList.toggle('blank', !row[key]);
      tr.append(td);
    }
    fragment.append(tr);
  }
  $('rows').replaceChildren(fragment);
  for (const th of document.querySelectorAll('th[data-key]')) {
    th.classList.toggle('highlight', highlights.has(th.dataset.key));
    if (th.dataset.key === $('sort-key').value) th.setAttribute('aria-sort', $('sort-direction').value === 'asc' ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  }
  $('empty').hidden = participants.length > 0;
  $('count').textContent = participants.length || '—';
  $('bonus').textContent = participants.length ? amount(participants.reduce((sum, row) => sum + ParticipantParser.money(row.payoff), 0)) : '—';
  $('total').textContent = participants.length ? amount(participants.reduce((sum, row) => sum + ParticipantParser.money(row.total), 0)) : '—';
  $('row-count').textContent = participants.length + ' participants';
  $('table-caption').textContent = participants.length ? participants.length + ' imported' : 'No data imported';
  $('sort-description').textContent = names[$('sort-key').value] + ' · ' + ($('sort-direction').value === 'asc' ? 'Ascending' : 'Descending');
  $('export').disabled = !participants.length;
  $('clear').disabled = !$('source').value && !participants.length;
}
function process() {
  sessionInfo = ParticipantParser.session($('source').value, clipboardHTML, DOMParser);
  if (!$('source').value.trim() && !clipboardHTML) { participants = []; render(); message('Paste your oTree Payments page first.'); return; }
  try {
    const page = ParticipantParser.parsePage($('source').value, clipboardHTML, DOMParser);
    participants = page.rows;
    names = page.headings;
    render();
    const blank = participants.filter(row => !row.label).length;
    message(participants.length + ' participants imported.' + (blank ? ' ' + blank + (blank === 1 ? ' row has an empty Label.' : ' rows have an empty Label.') : ''), 'success');
  } catch (error) { participants = []; render(); message(error.message, 'error'); }
}
$('source').addEventListener('paste', event => {
  const text = event.clipboardData?.getData('text/plain') || '';
  const html = event.clipboardData?.getData('text/html') || '';
  if (!text && !html) return;
  event.preventDefault();
  // Each paste replaces the previous page, avoiding accidental duplicate participants.
  $('source').value = text || new DOMParser().parseFromString(html, 'text/html').body.textContent;
  clipboardHTML = html;
  process();
});
let inputTimer;
$('source').addEventListener('input', () => { clipboardHTML = ''; clearTimeout(inputTimer); inputTimer = setTimeout(process, 350); });
$('process').addEventListener('click', () => { clearTimeout(inputTimer); process(); });
function loadSample() { clearTimeout(inputTimer); clipboardHTML = ''; $('source').value = sample; process(); }
$('sample').addEventListener('click', loadSample);
$('empty-sample').addEventListener('click', loadSample);
$('clear').addEventListener('click', () => { clearTimeout(inputTimer); $('source').value = ''; clipboardHTML = ''; participants = []; names = {...defaultNames}; sessionInfo = {config:'', code:''}; render(); message('Pasting imports the table automatically.'); $('source').focus(); });
for (const id of ['sort-key', 'sort-direction']) $(id).addEventListener('change', render);
for (const input of document.querySelectorAll('[data-highlight]')) input.addEventListener('change', () => { input.checked ? highlights.add(input.dataset.highlight) : highlights.delete(input.dataset.highlight); render(); });
$('export').addEventListener('click', () => {
  const escape = value => '"' + String(/^[=+@-]/.test(value) ? "'" + value : value).replace(/"/g, '""') + '"';
  const csv = [columns.map(key => names[key]), ...ordered().map(row => columns.map(key => row[key] || ''))].map(row => row.map(escape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], {type:'text/csv;charset=utf-8;'}));
  const link = document.createElement('a'); link.href = url; link.download = 'otree-participants.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
render();
