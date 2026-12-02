(function (root) {
  'use strict';
  const fields = ['code', 'label', 'progress', 'status', 'payoff', 'total'];
  const defaultHeadings = {label:'Label', code:'Code', status:'Status', payoff:'Payoff (bonus)', total:'Total'};
  const clean = value => String(value ?? '').replace(/\u00a0/g, ' ').trim();
  // Current oTree headings are sortable links; Markdown copies retain those links.
  const headingText = value => clean(value).replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1').replace(/[*`]/g, '');
  function heading(value) {
    const text = headingText(value);
    if (text === '#') return 'number';
    const s = text.replace(/_/g, ' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (s === 'stopped at') return 'stoppedAt';
    // Total takes precedence in names such as "Total payoff (including bonus)".
    if (/\b(total|overall|grand|final)\b/.test(s) || /^(amount due|amount payable|payment due)$/.test(s)) return 'total';
    if (/\b(payoff|bonus|earnings|winnings|reward|rewards|prize)\b/.test(s) || /^(task|experiment|experimental) (payment|pay)$/.test(s)) return 'payoff';
    return fields.includes(s) ? s : null;
  }
  function schema(cells) {
    const keys = cells.map(heading);
    if (!['code','label','status'].every(key => keys.includes(key))) return null;
    // Both legacy and current oTree layouts end in bonus / total. Only infer
    // custom names when the preceding columns match the known oTree structure.
    const prefix = keys.slice(0, -2);
    const core = prefix.filter(key => !['number','progress','stoppedAt'].includes(key));
    if (core.join(',') === 'code,label,status' && prefix.every(Boolean)) {
      const a = cells.length - 2, b = a + 1;
      if (!keys[a] && !keys[b]) { keys[a] = 'payoff'; keys[b] = 'total'; }
      else if (!keys[a] && ['payoff','total'].includes(keys[b])) keys[a] = keys[b] === 'total' ? 'payoff' : 'total';
      else if (!keys[b] && ['payoff','total'].includes(keys[a])) keys[b] = keys[a] === 'total' ? 'payoff' : 'total';
    }
    if (!['code','label','status','payoff','total'].every(key => keys.filter(k => k === key).length === 1)) return null;
    const headings = {...defaultHeadings};
    keys.forEach((key, i) => { if (Object.hasOwn(headings, key)) headings[key] = headingText(cells[i]); });
    return {keys, headings};
  }
  function isHeader(cells) {
    return !!schema(cells);
  }
  function fromGrid(grid) {
    const start = grid.findIndex(isHeader);
    if (start < 0) {
      // Sortable headings may disappear from text, Markdown, or HTML copies.
      // Infer only the complete current oTree layout, validating every data row.
      const data = grid.filter(cells => !cells.every(cell => !clean(cell) || /^:?-+:?$/.test(clean(cell))));
      if (data.length && data.every(cells =>
        cells.length === 8 && /^P[1-9]\d*$/i.test(clean(cells[0])) &&
        /^[a-z0-9]{8}$/i.test(clean(cells[1])) &&
        /^\d+\s*\/\s*\d+$/.test(clean(cells[3])) &&
        money(cells[6]) !== null && money(cells[7]) !== null
      )) return fromGrid([['#','Code','Label','Progress','stopped_at','Status','Payoff (bonus)','Total'], ...data]);
      return {rows:[], headings:{...defaultHeadings}};
    }
    const {keys, headings} = schema(grid[start]);
    const rows = [];
    for (const cells of grid.slice(start + 1)) {
      if (cells.every(cell => !clean(cell) || /^:?-+:?$/.test(clean(cell)))) continue;
      if (cells.length !== keys.length) break;
      const row = {};
      keys.forEach((key, i) => { if (fields.includes(key)) row[key] = clean(cells[i]); });
      // Use oTree's visible participant identifier when no custom Label is set.
      const numberIndex = keys.indexOf('number');
      if (!row.label && numberIndex >= 0) row.label = clean(cells[numberIndex]);
      if (!row.code || /^(?:summary|total payments|mean payment)$/i.test(row.code)) break;
      if (money(row.payoff) === null || money(row.total) === null) break;
      row.index = rows.length;
      rows.push(row);
    }
    return {rows, headings};
  }
  function money(value) {
    const s = clean(value).replace(/[$€£₺\s]/g, '').replace(/,/g, '');
    return /^-?\d+(?:\.\d+)?$/.test(s) ? Number(s) : null;
  }
  function textPage(text) {
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    // Keep session/summary tables out of inference for a headerless participant table.
    const participantStart = lines.findIndex(line => /^\s*(?:#{1,6}\s*)?participants\s*$/i.test(line));
    const section = participantStart < 0 ? lines : lines.slice(participantStart + 1);
    const end = section.findIndex(line => /^\s*(?:#{1,6}\s*)?summary\s*$/i.test(line));
    const body = end < 0 ? section : section.slice(0, end);
    const pipe = body.filter(line => line.includes('|')).map(line => {
      let s = line.trim();
      if (s.startsWith('|')) s = s.slice(1);
      if (s.endsWith('|')) s = s.slice(0, -1);
      return s.split('|').map(clean);
    });
    const markdown = fromGrid(pipe);
    if (markdown.rows.length) return markdown;
    const tabStart = body.findIndex(line => isHeader(line.split('\t')));
    if (tabStart >= 0) {
      const grid = [];
      for (const line of body.slice(tabStart)) {
        if (!line.trim()) continue;
        grid.push(line.split('\t'));
      }
      const page = fromGrid(grid);
      if (page.rows.length) return page;
    }
    // Some browser selections put the headers on separate lines, with tabular rows below.
    const tabRows = body.filter(line => line.includes('\t')).map(line => line.split('\t'));
    // Preserve custom names when a browser places one header on each line.
    const nonempty = body.map(clean).filter(Boolean);
    let headerStart = nonempty.findIndex(line => heading(line) === 'code');
    if (headerStart > 0 && heading(nonempty[headerStart - 1]) === 'number') headerStart--;
    const headerLines = headerStart < 0 ? [] : nonempty.slice(headerStart, headerStart + 12);
    let header = ['Code', 'Label', 'Progress', 'Status', 'Payoff (bonus)', 'Total'];
    for (let length = 5; length <= headerLines.length; length++) {
      const candidate = headerLines.slice(0, length);
      if (candidate.some(line => line.includes('\t'))) break;
      if (isHeader(candidate)) { header = candidate; break; }
    }
    const page = fromGrid([header, ...tabRows]);
    if (page.rows.length) return page;
    if (headerStart < 0) {
      const inferred = fromGrid(tabRows);
      if (inferred.rows.length) return inferred;
    }
    // Whitespace copies retain a progress marker and two payment amounts as row anchors.
    const output = [];
    for (const line of body) {
      const match = line.match(/^\s*([a-z0-9]{8})\s+(.*?)\s*(\d+\s*\/\s*\d+)\s+(.*?)\s*([$€£₺]?\s*-?\d[\d,]*\.\d{2})\s+([$€£₺]?\s*-?\d[\d,]*\.\d{2})\s*$/i);
      if (match) output.push({code:match[1],label:clean(match[2]),progress:match[3],status:clean(match[4]),payoff:clean(match[5]),total:clean(match[6]),index:output.length});
    }
    return {rows:output, headings:schema(header).headings};
  }
  function htmlPage(html, DOMParserClass) {
    if (!html || !DOMParserClass) return {rows:[], headings:{...defaultHeadings}};
    const doc = new DOMParserClass().parseFromString(html, 'text/html');
    for (const table of doc.querySelectorAll('table')) {
      const grid = Array.from(table.rows, row => Array.from(row.cells, cell => clean(cell.textContent)));
      const page = fromGrid(grid);
      if (page.rows.length) return page;
    }
    return {rows:[], headings:{...defaultHeadings}};
  }
  function parsePage(text, html, DOMParserClass) {
    html=html || (/<table[\s>]/i.test(String(text))?text:'');
    const page = htmlPage(html, DOMParserClass);
    const result = page.rows.length ? page : textPage(text);
    if (!result.rows.length) throw new Error('No Participants table found. Copy and paste the entire oTree Payments page, or the participant table with its column headers.');
    return result;
  }
  function parseText(text) { return textPage(text).rows; }
  function parseHTML(html, DOMParserClass) { return htmlPage(html, DOMParserClass).rows; }
  function parse(text, html, DOMParserClass) { return parsePage(text, html, DOMParserClass).rows; }
  const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
  function sort(rows, key = 'label', direction = 'asc') {
    return [...rows].sort((a, b) => {
      const av = clean(a[key]), bv = clean(b[key]);
      if (!av && bv) return 1;
      if (av && !bv) return -1;
      const delta = ['payoff', 'total'].includes(key) ? (money(av) ?? 0) - (money(bv) ?? 0) : collator.compare(av, bv);
      return (direction === 'desc' ? -delta : delta) || a.index - b.index;
    });
  }
  function session(text, html, DOMParserClass) {
    html=html || (/<table[\s>]/i.test(String(text))?text:'');
    const result = {config:'', code:''};
    const assign = (key, value) => {
      const field = clean(key).replace(/[*_`]/g, '').toLowerCase();
      if (field === 'session config') result.config = clean(value);
      if (field === 'session code') result.code = clean(value);
    };
    if (html && DOMParserClass) {
      const doc = new DOMParserClass().parseFromString(html, 'text/html');
      for (const row of doc.querySelectorAll('table tr')) {
        const cells = Array.from(row.cells, cell => clean(cell.textContent));
        if (cells.length === 2) assign(cells[0], cells[1]);
      }
    }
    for (const [i, line] of String(text).replace(/\r\n?/g, '\n').split('\n').entries()) {
      const match = line.match(/^\s*\|?\s*(?:\*\*)?(Session (?:config|code))(?:\*\*)?\s*(?:\||\t|:| {2,})\s*(.*?)\s*\|?\s*$/i);
      if (match) assign(match[1], match[2]);
    }
    const lines = String(text).replace(/\r\n?/g, '\n').split('\n').map(clean).filter(Boolean);
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^Session (?:config|code)$/i.test(lines[i]) && !/^Session |^Participation fee$|^Participants$/i.test(lines[i + 1])) assign(lines[i], lines[i + 1]);
    }
    return result;
  }
  // Manual mapping uses the same cell grids for every clipboard format.
  function describeTable(table, hasHeader = table.hasHeader) {
    const grid = table.grid.filter(row => !row.every(cell => !clean(cell) || /^:?-+:?$/.test(clean(cell))));
    const width = hasHeader && grid.length ? grid[0].length : Math.max(0, ...grid.map(row => row.length));
    return {
      headers: Array.from({length:width}, (_, i) => hasHeader ? headingText(grid[0]?.[i]) || 'Column '+(i+1) : 'Column '+(i+1)),
      rows: grid.slice(hasHeader ? 1 : 0).map(row => row.map(clean)), width
    };
  }
  function delimitedRows(text, delimiter) {
    const rows = []; let row = [], cell = '', quoted = false;
    for (let i=0; i<text.length; i++) {
      const char=text[i];
      if (char==='"') {
        if (quoted && text[i+1]==='"') {cell+='"';i++;}
        else if (quoted || !cell.trim()) quoted=!quoted;
        else cell+=char;
      } else if (char===delimiter && !quoted) {row.push(cell);cell='';}
      else if (char==='\n' && !quoted) {row.push(cell);rows.push(row);row=[];cell='';}
      else cell+=char;
    }
    if (cell || row.length) {row.push(cell);rows.push(row);}
    return rows;
  }
  function discoverTables(text, html, DOMParserClass) {
    const candidates=[];
    const add=(grid,format)=>{
      grid=grid.filter(row=>!row.every(cell=>!clean(cell)||/^:?-+:?$/.test(clean(cell)))).map(row=>row.map(clean));
      if (!grid.length || Math.max(...grid.map(row=>row.length))<2) return;
      if (candidates.some(table=>JSON.stringify(table.grid)===JSON.stringify(grid))) return;
      const first=grid[0], next=grid[1];
      const hasHeader=!!schema(first) || !!(next && first.some(cell=>/[a-z]/i.test(cell)) && !first.some(cell=>money(cell)!==null) && next.some(cell=>money(cell)!==null));
      const table={grid,format,hasHeader};
      const view=describeTable(table);
      const metadata=/^(session config|session code|participation fee|total payments|mean payment)$/i.test(first[0]);
      const known=!!schema(first), numbered=/^P\d+$/i.test(first[0]);
      table.score=(metadata?-10000:0)+(known?10000:0)+(numbered?5000:0)+view.rows.length*Math.min(view.width,10);
      candidates.push(table);
    };
    const sourceHTML=html || (/<table[\s>]/i.test(String(text)) ? text : '');
    if (sourceHTML && DOMParserClass) {
      const doc=new DOMParserClass().parseFromString(sourceHTML,'text/html');
      for (const table of doc.querySelectorAll('table')) add(Array.from(table.rows,row=>Array.from(row.cells,cell=>cell.textContent)),'HTML');
      if (candidates.length) return candidates.sort((a,b)=>b.score-a.score);
    }
    const normalized=String(text).replace(/\r\n?/g,'\n');
    const blocks=(rows,format)=>{
      let grid=[];
      const flush=()=>{if(grid.length)add(grid,format);grid=[];};
      for(const row of rows) {if(row.length>=2 && row.some(cell=>clean(cell)))grid.push(row);else flush();}
      flush();
    };
    const lines=normalized.split('\n');
    const pipes=lines.map(line=>{
      if(!line.includes('|'))return [];
      let value=line.trim();if(value.startsWith('|'))value=value.slice(1);if(value.endsWith('|'))value=value.slice(0,-1);
      return value.split('|').map(clean);
    });
    const hasMarkdownSeparator=pipes.some(row=>row.length>=2&&row.every(cell=>/^:?-+:?$/.test(cell)));
    if(hasMarkdownSeparator || lines.filter(line=>/^\s*\|.*\|\s*$/.test(line)).length>=2)blocks(pipes,'Markdown');
    if (candidates.length) return candidates.sort((a,b)=>b.score-a.score);
    for(const delimiter of ['\t',',',';']) {
      const before=candidates.length;
      blocks(delimitedRows(normalized,delimiter),delimiter==='\t'?'Text · tabs':delimiter===','?'Text · CSV':'Text · semicolons');
      // Tabs preserve empty cells and take precedence over other text delimiters.
      if(delimiter==='\t' && candidates.length>before)return candidates.sort((a,b)=>b.score-a.score);
    }
    if(!candidates.length) blocks(lines.map(line=>line.trim().split(/ {2,}/)),'Text · aligned columns');
    return candidates.sort((a,b)=>b.score-a.score);
  }
  function suggestMapping(table, hasHeader=table.hasHeader) {
    const view=describeTable(table,hasHeader);
    const mapping={label:null,fallback:null,code:null,status:null,payoff:null,total:null};
    const keys=hasHeader?(schema(view.headers)?.keys || view.headers.map(heading)):[];
    for(const key of ['label','code','status','payoff','total']) {
      const matches=keys.map((value,i)=>value===key?i:-1).filter(i=>i>=0);
      if(matches.length===1)mapping[key]=matches[0];
    }
    const unique=(pattern)=>{const matches=view.headers.map((name,i)=>pattern.test(name)?i:-1).filter(i=>i>=0);return matches.length===1?matches[0]:null;};
    if(hasHeader) {
      if(mapping.label===null)mapping.label=unique(/^(seat|terminal|station|participant|participant id|participant label|subject|subject id)$/i);
      if(mapping.code===null)mapping.code=unique(/^(pid|participant code|subject code|reference|id)$/i);
      if(mapping.total===null)mapping.total=unique(/^(payment|payout|amount|amount to pay|cash payment)$/i);
      mapping.fallback=keys.indexOf('number')>=0?keys.indexOf('number'):null;
    }
    // The known headerless eight-column oTree layout is already strictly checked.
    if(!hasHeader && fromGrid(table.grid).rows.length && view.width===8) {
      Object.assign(mapping,{label:2,fallback:0,code:1,status:5,payoff:6,total:7});
    }
    if(mapping.label===null && mapping.fallback!==null) {mapping.label=mapping.fallback;mapping.fallback=null;}
    return mapping;
  }
  function mapTable(table, {hasHeader=table.hasHeader,mapping}={}) {
    const view=describeTable(table,hasHeader);
    if(!mapping || !view.rows.length)throw new Error('Choose a table with participant rows.');
    const validIndex=value=>Number.isInteger(value)&&value>=0&&value<view.width;
    for(const key of ['label','fallback','code','status','payoff','total']) {
      const value=mapping[key];
      if(value!==null && value!==undefined && !(key==='label'&&value==='row') && !validIndex(value))throw new Error('Choose valid source columns.');
    }
    if(!validIndex(mapping.total))throw new Error('Select the column containing the full payment amount.');
    if(mapping.label!=='row'&&!validIndex(mapping.label)&&!validIndex(mapping.code))throw new Error('Select a Label or Code column to identify participants.');
    if(['label','fallback','code','status','payoff'].some(key=>mapping[key]===mapping.total))throw new Error('The full payment amount must use its own column.');
    const rows=view.rows.map((cells,index)=>{
      if(cells.length!==view.width)throw new Error('Row '+(index+1)+' has a different number of cells. Copy a table with intact column separators.');
      const read=key=>validIndex(mapping[key])?cells[mapping[key]]:'';
      const row={label:mapping.label==='row'?String(index+1):read('label'),code:read('code'),status:read('status'),payoff:read('payoff'),total:read('total'),progress:'',index};
      row.label=row.label||read('fallback');
      if(!row.label&&!row.code)throw new Error('Row '+(index+1)+' has no Label or Code. Choose an identifier or Row number.');
      if(money(row.total)===null)throw new Error('Row '+(index+1)+' has an invalid payment amount. Check the amount column and header setting.');
      if(row.payoff && money(row.payoff)===null)throw new Error('Row '+(index+1)+' has an invalid bonus amount. Change or omit the Bonus column.');
      return row;
    });
    const headings={...defaultHeadings};
    if(hasHeader)for(const key of ['payoff','total'])if(validIndex(mapping[key]))headings[key]=view.headers[mapping[key]];
    return {rows,headings};
  }
  const api = {parse, parsePage, parseText, parseHTML, sort, money, session, discoverTables, describeTable, suggestMapping, mapTable};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ParticipantParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
