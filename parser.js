(function (root) {
  'use strict';
  const fields = ['code', 'label', 'progress', 'status', 'payoff', 'total'];
  const defaultHeadings = {label:'Label', code:'Code', status:'Status', payoff:'Payoff (bonus)', total:'Total'};
  const clean = value => String(value ?? '').replace(/\u00a0/g, ' ').trim();
  function heading(value) {
    const s = clean(value).replace(/[*_`]/g, ' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    // Total takes precedence in names such as "Total payoff (including bonus)".
    if (/\b(total|overall|grand|final)\b/.test(s) || /^(amount due|amount payable|payment due)$/.test(s)) return 'total';
    if (/\b(payoff|bonus|earnings|winnings|reward|rewards|prize)\b/.test(s) || /^(task|experiment|experimental) (payment|pay)$/.test(s)) return 'payoff';
    return fields.includes(s) ? s : null;
  }
  function schema(cells) {
    const keys = cells.map(heading);
    if (!['code','label','status'].every(key => keys.includes(key))) return null;
    // Custom payment names are unambiguous in the original oTree layout:
    // Code / Label / [Progress] / Status / bonus amount / total amount.
    const prefix = cells.length === 6 ? ['code','label','progress','status'] : ['code','label','status'];
    if (cells.length === prefix.length + 2 && prefix.every((key, i) => keys[i] === key)) {
      const a = prefix.length, b = a + 1;
      if (!keys[a] && !keys[b]) { keys[a] = 'payoff'; keys[b] = 'total'; }
      else if (!keys[a] && ['payoff','total'].includes(keys[b])) keys[a] = keys[b] === 'total' ? 'payoff' : 'total';
      else if (!keys[b] && ['payoff','total'].includes(keys[a])) keys[b] = keys[a] === 'total' ? 'payoff' : 'total';
    }
    if (!['code','label','status','payoff','total'].every(key => keys.filter(k => k === key).length === 1)) return null;
    const headings = {...defaultHeadings};
    keys.forEach((key, i) => { if (key && key !== 'progress') headings[key] = clean(cells[i]).replace(/[*`]/g, ''); });
    return {keys, headings};
  }
  function isHeader(cells) {
    return !!schema(cells);
  }
  function fromGrid(grid) {
    const start = grid.findIndex(isHeader);
    if (start < 0) return {rows:[], headings:{...defaultHeadings}};
    const {keys, headings} = schema(grid[start]);
    const rows = [];
    for (const cells of grid.slice(start + 1)) {
      if (cells.every(cell => !clean(cell) || /^:?-+:?$/.test(clean(cell)))) continue;
      if (cells.length !== keys.length) break;
      const row = {};
      keys.forEach((key, i) => { if (key) row[key] = clean(cells[i]); });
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
    const pipe = lines.filter(line => line.includes('|')).map(line => {
      let s = line.trim();
      if (s.startsWith('|')) s = s.slice(1);
      if (s.endsWith('|')) s = s.slice(0, -1);
      return s.split('|').map(clean);
    });
    const markdown = fromGrid(pipe);
    if (markdown.rows.length) return markdown;
    const tabStart = lines.findIndex(line => isHeader(line.split('\t')));
    if (tabStart >= 0) {
      const grid = [];
      for (const line of lines.slice(tabStart)) {
        if (!line.trim()) continue;
        grid.push(line.split('\t'));
      }
      const page = fromGrid(grid);
      if (page.rows.length) return page;
    }
    // Some browser selections put the headers on separate lines, with tabular rows below.
    const participantStart = lines.findIndex(line => /^\s*(?:#{1,6}\s*)?participants\s*$/i.test(line));
    const section = participantStart < 0 ? lines : lines.slice(participantStart + 1);
    const end = section.findIndex(line => /^\s*(?:#{1,6}\s*)?summary\s*$/i.test(line));
    const body = end < 0 ? section : section.slice(0, end);
    const tabRows = body.filter(line => line.includes('\t')).map(line => line.split('\t'));
    // Preserve custom names when a browser places one header on each line.
    const headerStart = body.findIndex(line => heading(line) === 'code');
    const headerLines = headerStart < 0 ? [] : body.slice(headerStart).map(clean).filter(Boolean);
    const statusOffset = headerLines.slice(0, 4).findIndex(line => heading(line) === 'status');
    const vertical = statusOffset < 0 ? null : headerLines.slice(0, statusOffset + 3);
    const header = vertical && isHeader(vertical) ? vertical : ['Code', 'Label', 'Progress', 'Status', 'Payoff (bonus)', 'Total'];
    const page = fromGrid([header, ...tabRows]);
    if (page.rows.length) return page;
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
  const api = {parse, parsePage, parseText, parseHTML, sort, money, session};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ParticipantParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
