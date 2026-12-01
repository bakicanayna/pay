'use strict';
const $ = id => document.getElementById(id);
if (/Mac|iPhone|iPad/.test(navigator.platform || '')) {
  for (const modifier of document.querySelectorAll('[data-modifier]')) modifier.textContent = '⌘';
}
const columns = ['label', 'code', 'status', 'payoff', 'total'];
const defaultNames = {label:'Label', code:'Code', status:'Status', payoff:'Payoff (bonus)', total:'Total'};
const denominations = [10000,5000,2000,1000,500,200,100,50,25,10,5,1];
const visibleColumns = new Set(columns);
const selectedDenominations = new Set(denominations);
const storageKey = 'otree-payments-tab-v2';
let names = {...defaultNames};
let participants = [];
let isFocused = false;
let sessionInfo = {config:'', code:''};
let clipboardHTML = '';
let inputTimer;
let cashCacheKey = '', cashCache = null;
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
const dollars = cents => '$' + (cents / 100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const denominationLabel = cents => cents >= 100 ? '$' + cents / 100 : cents + '¢';
function saveState() {
  try {
    if (!participants.length && !$('source').value.trim()) { sessionStorage.removeItem(storageKey); return; }
    sessionStorage.setItem(storageKey, JSON.stringify({version:2,participants,names,sessionInfo,source:$('source').value,html:clipboardHTML,focused:isFocused,columns:[...visibleColumns],denominations:[...selectedDenominations],sort:$('sort-key').value,direction:$('sort-direction').value,cash:$('cash-enable').checked,round:$('round-enable').checked,step:$('round-step').value}));
  } catch { message('This browser could not keep the current state for refresh. You can still use and export the table.','error'); }
}
function restoreState() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (!saved || saved.version !== 2 || !Array.isArray(saved.participants)) return;
    if (!saved.participants.every(row => row && typeof row.code === 'string' && typeof row.total === 'string' && typeof row.payoff === 'string')) throw new Error('Invalid state');
    participants = saved.participants.map((row,index) => ({code:row.code,label:String(row.label || ''),status:String(row.status || ''),progress:String(row.progress || ''),payoff:row.payoff,total:row.total,index}));
    for (const key of columns) names[key] = typeof saved.names?.[key] === 'string' ? saved.names[key] : defaultNames[key];
    sessionInfo = {config:String(saved.sessionInfo?.config || ''),code:String(saved.sessionInfo?.code || '')};
    $('source').value = typeof saved.source === 'string' ? saved.source : '';
    clipboardHTML = typeof saved.html === 'string' ? saved.html : '';
    isFocused = !!saved.focused;
    const shown = Array.isArray(saved.columns) ? saved.columns.filter(key => columns.includes(key)) : columns;
    visibleColumns.clear(); for (const key of shown.length ? shown : columns) visibleColumns.add(key);
    if (Array.isArray(saved.denominations)) { selectedDenominations.clear(); for(const d of saved.denominations) if(denominations.includes(d)) selectedDenominations.add(d); }
    $('sort-key').value = columns.includes(saved.sort) ? saved.sort : 'label';
    $('sort-direction').value = saved.direction === 'desc' ? 'desc' : 'asc';
    $('cash-enable').checked = !!saved.cash;
    $('round-enable').checked = !!saved.round;
    if ([5,10,25,50,100,500,1000,2000].includes(Number(saved.step))) $('round-step').value = saved.step;
    if (participants.length) message(participants.length + ' participants restored in this tab.');
  } catch { try { sessionStorage.removeItem(storageKey); } catch {} }
}
function renderFocus() {
  if (!participants.length) isFocused = false;
  const activeInSource = $('source-panel').contains(document.activeElement);
  $('source-panel').hidden = isFocused;
  $('workspace').classList.toggle('is-focused', isFocused);
  $('focus-toggle').hidden = !participants.length;
  $('focus-toggle').textContent = isFocused ? 'Edit source' : 'Focus view';
  $('focus-toggle').setAttribute('aria-expanded', String(!isFocused));
  if (isFocused && activeInSource) $('focus-toggle').focus({preventScroll:true});
}
function cashPlan() {
  if (!$('cash-enable').checked) return null;
  const original = participants.map(row => CashCalculator.toCents(row.total));
  const rounded = original.map(value => $('round-enable').checked ? CashCalculator.roundUp(value,Number($('round-step').value)) : value);
  const key = JSON.stringify([rounded,[...selectedDenominations].sort((a,b)=>b-a)]);
  if (key !== cashCacheKey) { cashCache = CashCalculator.breakdown(rounded,[...selectedDenominations]); cashCacheKey = key; }
  return {...cashCache,original};
}
function cashDescription(plan,index) {
  const row = plan.rows[index];
  if (!row.exact) return row.reason;
  const pieces = row.counts.map((count,i)=> count ? count + ' × ' + denominationLabel(plan.denominations[i]) : '').filter(Boolean);
  return pieces.join(' + ') || 'No cash needed';
}
function renderCash(plan) {
  const enabled = $('cash-enable').checked;
  $('cash-panel').hidden = !enabled;
  $('round-step').disabled = !$('round-enable').checked;
  $('round-note').hidden = !$('round-enable').checked;
  for (const input of document.querySelectorAll('[data-denomination]')) input.checked = selectedDenominations.has(Number(input.value));
  $('notes-count').textContent = denominations.filter(d=>d>=100 && selectedDenominations.has(d)).length + ' / 7';
  $('coins-count').textContent = denominations.filter(d=>d<100 && selectedDenominations.has(d)).length + ' / 5';
  if (!enabled) return;
  const status = $('cash-status');
  status.className = 'cash-status';
  if (!participants.length) { status.textContent = 'Import participants to calculate a cash breakdown.'; return; }
  if (participants.some(row=>/[€£₺]/.test(row.total))) { status.textContent = 'Cash breakdown uses dollar denominations. No currency conversion is applied.'; status.classList.add('warning'); return; }
  if (!selectedDenominations.size) { status.textContent = 'Select at least one denomination from Notes or Coins.'; status.classList.add('warning'); return; }
  const failed = participants.length - plan.exactCount;
  if (failed) {
    status.textContent = failed + ' of ' + participants.length + ' payments cannot be prepared exactly. Change the available denominations. No amounts are rounded unless Round up is enabled.';
    status.classList.add('warning');
  } else {
    status.textContent = plan.exactCount + ' payments ready · ' + plan.pieces + ' notes and coins · ' + dollars(plan.coveredCents); status.classList.add('ready');
  }
  if ($('round-enable').checked) {
    const extra = plan.rows.reduce((sum,row,i)=>sum+(Number.isSafeInteger(row.amount) && plan.original[i] !== null ? row.amount-plan.original[i] : 0),0);
    $('round-note').textContent = 'Rounds each payment upward to ' + denominationLabel(Number($('round-step').value)) + '. Adds ' + dollars(extra) + ' in total. Original Total stays unchanged.';
  }

}
function attachLabelTooltip(cell,row,key,heading) {
  const text=cell.textContent;
  const value=document.createElement('span');value.className='payment-value';value.tabIndex=0;value.textContent=text;
  const label=row.label ? 'Label '+row.label : 'No label · '+row.code;
  value.setAttribute('aria-label',heading+' '+text+'. '+label);
  if (key === 'total' && columns.find(key=>visibleColumns.has(key)) === 'total' && $('cash-enable').checked) value.classList.add('tooltip-to-right');
  const tooltip=document.createElement('span');tooltip.className='payment-tooltip';tooltip.id='label-tooltip-'+key+'-'+row.index;tooltip.setAttribute('role','tooltip');
  const strong=document.createElement('strong');strong.textContent=label;tooltip.append(strong);value.append(tooltip);
  cell.replaceChildren(value);
}
function attachPaymentTooltip(cell,row,plan) {
  const rounded=!!plan && $('round-enable').checked;
  const heading=rounded?'Cash total (rounded)':names.total;
  const payment=rounded?(plan.rows[row.index].amount===null?'—':dollars(plan.rows[row.index].amount)):row.total;
  const value=document.createElement('span');value.className='payment-value tooltip-to-right';value.tabIndex=0;value.textContent=row.label||'—';
  value.setAttribute('aria-label','Label '+(row.label||'not set')+'. '+heading+' '+payment);
  const tooltip=document.createElement('span');tooltip.className='payment-tooltip';tooltip.setAttribute('role','tooltip');
  const caption=document.createElement('span');caption.className='tooltip-caption';caption.textContent=heading;
  const amount=document.createElement('strong');amount.className='tooltip-amount';amount.textContent=payment;
  tooltip.append(caption,amount);value.append(tooltip);cell.replaceChildren(value);
}
function render() {
  const plan = cashPlan();
  const cashEnabled = !!plan;
  for (const key of columns) {
    const th = document.querySelector('#participants th[data-key="' + key + '"]');
    th.querySelector('span').textContent = names[key];
    th.hidden = !visibleColumns.has(key);
    $('sort-key').querySelector('option[value="' + key + '"]').textContent = names[key];
    const option = document.querySelector('[data-column="' + key + '"]');
    option.checked = visibleColumns.has(key);
    option.disabled = option.checked && visibleColumns.size === 1;
    option.nextElementSibling.textContent = names[key];
    option.setAttribute('aria-label','Show ' + names[key] + ' column');
    if (key === $('sort-key').value) th.setAttribute('aria-sort',$('sort-direction').value === 'asc' ? 'ascending' : 'descending');
    else th.removeAttribute('aria-sort');
  }
  document.querySelector('th[data-key="cash"]').hidden = !cashEnabled;
  document.querySelector('th[data-key="cash-total"]').hidden = !cashEnabled || !$('round-enable').checked;
  $('column-count').textContent = visibleColumns.size + ' / 5';
  const columnWidths = {label:130,code:180,status:170,payoff:190,total:150};
  const tableWidth = columns.filter(key=>visibleColumns.has(key)).reduce((sum,key)=>sum+Math.max(columnWidths[key],names[key].length*7+30),0) + (cashEnabled?340:0) + (cashEnabled&&$('round-enable').checked?185:0);
  const dataWidth = visibleColumns.size === columns.length ? '100%' : Math.max(380,tableWidth) + 'px';
  document.querySelector('.table-surface').style.width = dataWidth;
  document.querySelector('.results').style.setProperty('--data-width',dataWidth);
  $('session-config').textContent = sessionInfo.config || '—';
  $('session-config').title = sessionInfo.config || 'No session imported';
  $('session-code').textContent = sessionInfo.code || '—';
  const fragment = document.createDocumentFragment();
  for (const row of ordered()) {
    const tr = document.createElement('tr');
    for (const key of columns) {
      if (!visibleColumns.has(key)) continue;
      const td = document.createElement('td'); td.dataset.key = key; td.textContent = row[key] || '—';
      if (key === 'total') attachLabelTooltip(td,row,key,names[key]);
      if (key === 'label') attachPaymentTooltip(td,row,plan);
      td.classList.toggle('number',key === 'payoff' || key === 'total'); td.classList.toggle('blank',!row[key]); tr.append(td);
    }
    if (cashEnabled && $('round-enable').checked) {
      const td = document.createElement('td'); td.dataset.key = 'cash-total'; td.className = 'number cash-total-cell';
      td.textContent = plan.rows[row.index].amount === null ? '—' : dollars(plan.rows[row.index].amount);
      attachLabelTooltip(td,row,'cash-total','Cash total (rounded)');
      tr.append(td);
    }
    if (cashEnabled) {
      const td = document.createElement('td'); td.dataset.key = 'cash'; td.className = 'cash-cell';
      const cashRow = plan.rows[row.index];
      if (!cashRow.exact) { td.classList.add('cash-issue'); td.textContent = cashRow.reason; }
      else if (cashRow.amount === 0) td.textContent = 'No cash needed';
      else cashRow.counts.forEach((count,i)=>{
        if (!count) return;
        const piece=document.createElement('span'); piece.className='cash-piece '+(plan.denominations[i]>=100?'is-note':'is-coin');
        piece.textContent=count+' × '+denominationLabel(plan.denominations[i]);td.append(piece);
      });
      tr.append(td);
    }
    fragment.append(tr);
  }
  $('rows').replaceChildren(fragment);
  $('empty').hidden = participants.length > 0;
  $('count').textContent = participants.length || '—';
  $('bonus').textContent = participants.length ? amount(participants.reduce((sum,row)=>sum+ParticipantParser.money(row.payoff),0)) : '—';
  $('total').textContent = participants.length ? amount(participants.reduce((sum,row)=>sum+ParticipantParser.money(row.total),0)) : '—';
  $('row-count').textContent = participants.length + ' participants';
  $('table-caption').textContent = participants.length ? participants.length + ' imported' : 'No data imported';
  $('sort-description').textContent = names[$('sort-key').value] + ' · ' + ($('sort-direction').value === 'asc' ? 'Ascending' : 'Descending');
  $('export').disabled = !participants.length;
  $('clear').disabled = !$('source').value && !participants.length;
  renderCash(plan); renderFocus(); saveState();
}
function process({enterFocus = false} = {}) {
  sessionInfo = ParticipantParser.session($('source').value,clipboardHTML,DOMParser);
  if (!$('source').value.trim() && !clipboardHTML) { participants=[]; render(); message('Paste your oTree Payments page first.'); return; }
  try {
    const page = ParticipantParser.parsePage($('source').value,clipboardHTML,DOMParser);
    participants=page.rows; names=page.headings;
    if (enterFocus) isFocused=true;
    render(); if(enterFocus) $('focus-toggle').focus({preventScroll:true});
    const blank=participants.filter(row=>!row.label).length;
    message(participants.length+' participants imported.'+(blank?' '+blank+(blank===1?' row has an empty Label.':' rows have an empty Label.') : ''),'success');
  } catch(error) { participants=[]; render(); message(error.message,'error'); }
}
function clearAll() {
  clearTimeout(inputTimer); $('source').value=''; clipboardHTML=''; participants=[]; names={...defaultNames}; sessionInfo={config:'',code:''}; isFocused=false;
  visibleColumns.clear(); for(const key of columns) visibleColumns.add(key);
  selectedDenominations.clear(); for(const d of denominations) selectedDenominations.add(d);
  $('cash-enable').checked=false; $('round-enable').checked=false; $('round-step').value='10'; $('sort-key').value='label'; $('sort-direction').value='asc';
  cashCacheKey=''; cashCache=null;
  render(); message('Pasting imports the table automatically.'); $('source').focus();
}
$('source').addEventListener('paste',event=>{
  const text=event.clipboardData?.getData('text/plain')||'', html=event.clipboardData?.getData('text/html')||'';
  if(!text&&!html)return;
  event.preventDefault(); $('source').value=text||new DOMParser().parseFromString(html,'text/html').body.textContent; clipboardHTML=html;
  clearTimeout(inputTimer); process({enterFocus:true});
});
$('source').addEventListener('input',()=>{clipboardHTML='';clearTimeout(inputTimer);inputTimer=setTimeout(process,350);});
$('process').addEventListener('click',()=>{clearTimeout(inputTimer);process({enterFocus:true});});
function loadSample(){clearTimeout(inputTimer);clipboardHTML='';$('source').value=sample;process({enterFocus:true});}
$('sample').addEventListener('click',loadSample); $('empty-sample').addEventListener('click',loadSample);
$('clear').addEventListener('click',clearAll);
$('focus-toggle').addEventListener('click',()=>{isFocused=!isFocused;renderFocus();saveState();if(!isFocused)$('source').focus();});
for(const id of ['sort-key','sort-direction','cash-enable','round-enable','round-step']) $(id).addEventListener('change',render);
for(const input of document.querySelectorAll('[data-column]')) input.addEventListener('change',()=>{
  if(input.checked)visibleColumns.add(input.dataset.column); else if(visibleColumns.size>1)visibleColumns.delete(input.dataset.column); render();
});
$('columns-all').addEventListener('click',()=>{for(const key of columns)visibleColumns.add(key);render();});
$('columns-payment').addEventListener('click',()=>{visibleColumns.clear();visibleColumns.add('label');visibleColumns.add('total');render();});
for(const value of denominations){
  const label=document.createElement('label'); const input=document.createElement('input'); input.type='checkbox'; input.value=value; input.dataset.denomination=''; input.checked=true;
  input.setAttribute('aria-label',denominationLabel(value));
  const span=document.createElement('span');span.textContent=denominationLabel(value);label.append(input,span);$(value>=100?'cash-notes':'cash-coins').append(label);
  input.addEventListener('change',()=>{input.checked?selectedDenominations.add(value):selectedDenominations.delete(value);render();});
}
$('cash-reset').addEventListener('click',()=>{for(const d of denominations)selectedDenominations.add(d);render();});
document.addEventListener('click',event=>{for(const menu of document.querySelectorAll('.column-picker,.denom-picker'))if(menu.open&&!menu.contains(event.target))menu.open=false;});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){for(const menu of document.querySelectorAll('.column-picker,.denom-picker'))if(menu.open){menu.open=false;menu.querySelector('summary').focus();}}
  const key=event.key.toLowerCase();
  if(((event.ctrlKey||event.metaKey)&&event.shiftKey&&key==='r')||(event.ctrlKey&&key==='f5')||(event.metaKey&&event.altKey&&key==='r')){
    try{sessionStorage.removeItem(storageKey);}catch{}
  }
});
$('export').addEventListener('click',()=>{
  const plan=cashPlan(), keys=columns.filter(key=>visibleColumns.has(key));
  const headings=keys.map(key=>names[key]);
  if(plan&&$('round-enable').checked)headings.push('Cash total (rounded)'); if(plan)headings.push('Cash breakdown');
  const escape=value=>'"'+String(/^[=+@-]/.test(value)?"'"+value:value).replace(/"/g,'""')+'"';
  const rows=ordered().map(row=>{const cells=keys.map(key=>row[key]||'');if(plan&&$('round-enable').checked)cells.push(plan.rows[row.index].amount===null?'':dollars(plan.rows[row.index].amount));if(plan)cells.push(cashDescription(plan,row.index));return cells;});
  const csv=[headings,...rows].map(row=>row.map(escape).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}));const link=document.createElement('a');link.href=url;link.download='otree-participants.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
restoreState(); render();
