// The files in fixtures/ are cut from pages of usaco.org.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, mock, test } from 'node:test';
import type { ProblemData } from './ProblemData.ts';
import { parseTimeLimit, update } from './update.ts';

const fixture = (name: string) =>
  readFileSync(`${import.meta.dirname}/fixtures/${name}`, 'utf8');
const problemsJson = fixture('problems.json');

let problems: { [id: string]: ProblemData };
let requests: string[];
let answers: { [page: string]: Response };

beforeEach(() => {
  problems = JSON.parse(problemsJson);
  requests = [];
  answers = {};
});

mock.method(globalThis, 'fetch', async (url: string) => {
  const page = url.replace(/.*page=(viewproblem2&cpid=)?/, '');
  requests.push(page);
  return answers[page] ?? new Response(fixture(`${page}.html`));
});
const wait = mock.method(globalThis, 'setTimeout', (f: () => void) => f());
mock.method(console, 'log', () => {});

function assertUpdated(expectedRequests: string) {
  assert.equal(JSON.stringify(problems, null, 2), problemsJson);
  assert.equal(requests.join(' '), expectedRequests);
}

const EVERYTHING =
  'training season26open 1603 season26contest1results 1539 ' +
  'open15results 552 550 nov11results nov11problems 84';

test('reads all kinds of contests', async () => {
  problems = {};
  await update(problems);
  assertUpdated(EVERYTHING);
});

test('reads everything again', async () => {
  problems[1539].samples = [];
  await update(problems, true);
  assertUpdated(EVERYTHING);
});

test('needs two requests on a day without news', async () => {
  wait.mock.resetCalls();
  await update(problems);
  assertUpdated('training season26open');
  const pauses = wait.mock.calls.map(call => call.arguments[1]);
  assert.deepEqual(pauses, [1000, 1000]);
});

test('adds a new contest', async () => {
  delete problems[1603];
  await update(problems);
  assertUpdated('training season26open 1603 season26contest1results');
});

test('adds test data that was missing', async () => {
  delete problems[1603].testData;
  await update(problems);
  assertUpdated('training season26open 1603 season26contest1results');
});

test('reads samples exactly', async () => {
  delete problems[1603];
  const page = fixture('1603.html')
    .replace('15 1 3\n', '15 1 3\n\n')
    .replace('29 155 21', '1 &lt; 2 &amp; 3');
  answers['1603'] = new Response(page.replaceAll('\n', '\r\n'));
  await update(problems);
  const [{ input, output }] = problems[1603].samples;
  assert.match(input, /^2\n3\n[^]*\n15 1 3\n\n$/);
  assert.equal(output, '1 < 2 & 3\n73 328 50\n');
});

test('knows that interactive problems have no files', async () => {
  delete problems[1603];
  const page = fixture('1603.html').replace(/INPUT FORMAT|stdin|stdout/g, '');
  answers['1603'] = new Response(page);
  await update(problems);
  assert.equal(problems[1603].input, 'none');
  assert.equal(problems[1603].output, 'none');
});

for (const page of ['training', 'season26open', '1603'])
  test(`stops when usaco.org refuses ${page}`, async () => {
    answers[page] = new Response(fixture(`${page}.html`), { status: 403 });
    await assert.rejects(update(problems, true), /status 403/);
    assert.equal(requests.at(-1), page);
  });

const MISSING: [string, RegExp][] = [
  ['training', /<\/html>/],
  ['training', /Historical/],
  ['training', /<p>.+<\/p>/s],
  ['season26open', /USACO 2026/g],
  ['season26open', /platinum/],
  ['season26open', /current\/data/],
  ['season26open', /Solution/],
  ['season26contest1results', /viewproblem2/],
  ['1603', /<\/html>/],
  ['1603', /Problem 2/],
  ['1603', /SAMPLE OUTPUT/],
  ['1603', /stdin|stdout/g],
];
for (const [page, piece] of MISSING)
  test(`stops when ${page} lacks ${piece}`, async () => {
    answers[page] = new Response(fixture(`${page}.html`).replace(piece, ''));
    await assert.rejects(update(problems, true));
    assert.equal(requests.at(-1), page);
  });

test('understands time limits', () => {
  // Every wording so far
  const statements = `
    2500 The time limit for this problem is 2.5s.
    3000 The time limit for this problem is 3s, 1.5x the default.
    4000 the time and memory limits for this problem are 4s and 512MB, twice the defaults.
    3000 The time limit and memory limit for this problem are 3s and 512MB, which are 1.5x and 2x the normal amount, respectively.
    4000 the time limit for this problem is slightly larger than the default: 4 seconds for C/C++/Pascal, and 8 seconds for Java/Python.
    3000 the standard time limit is increased to 3 seconds per test case (6 seconds per case for Java and Python).
    6000 this problem has a time limit of 6 seconds per test case (and twice that for Java and Python submissions).
    5000 This problem has expanded limits: 5 seconds per test case (10 for Python and Java), and 512 MB of memory.
    4000 at most 70,000 queries, and a running time limit of 4 seconds (8 for Java or Python).
    2000 The time limit for this problem in Python is 15s.  Other languages have the default time limit of 2s.
    4000 the time limit per test case on this problem is twice the default.
    3000 The time limit for this problem is 50 percent higher than the default, and the memory limit is 512MB, twice the default.
    none she does not take longer than the 3 hour (180 minute) time limit for the contest.
    none will not run within the time limit, so it would not receive full credit.`;
  for (const [, limit, text] of statements.matchAll(/(\d{4}|none) (.+)/g))
    assert.equal(String(parseTimeLimit(text) ?? 'none'), limit, text);
  assert.throws(() =>
    parseTimeLimit('The time limit is ten times the default.')
  );
});
