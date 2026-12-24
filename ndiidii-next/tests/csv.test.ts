import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, csvToRows } from '../src/lib/csv';

test('parseCsv handles quoted fields, embedded commas and escaped quotes', () => {
  const out = parseCsv('a,b,c\n"x,y",z,"q""q"');
  assert.deepEqual(out, [
    ['a', 'b', 'c'],
    ['x,y', 'z', 'q"q'],
  ]);
});

test('parseCsv handles CRLF line endings and a trailing newline', () => {
  const out = parseCsv('a,b\r\n1,2\r\n');
  assert.deepEqual(out, [['a', 'b'], ['1', '2']]);
});

test('parseCsv preserves embedded newlines inside quotes', () => {
  const out = parseCsv('a,b\n"line1\nline2",2');
  assert.deepEqual(out, [['a', 'b'], ['line1\nline2', '2']]);
});

test('csvToRows normalises headers and maps columns', () => {
  const rows = csvToRows('ID,Perfume Name,Top Notes\n1,Oud,oud\n2,Rose,"rose, bergamot"');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].first, '1');
  assert.equal(rows[0].cells.perfumename, 'Oud');
  assert.equal(rows[0].cells.topnotes, 'oud');
  assert.equal(rows[1].cells.topnotes, 'rose, bergamot');
});
