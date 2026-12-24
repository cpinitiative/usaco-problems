// Adds the problems of USACO's new contests to problems.json.
//
//   node update.ts        reads only what problems.json doesn't have yet
//   node update.ts --all  reads all problems again, which are about 800 pages
import { readFileSync, writeFileSync } from 'node:fs';
import type { ProblemData } from './ProblemData.ts';

const SITE = 'https://usaco.org/';
const FILE = `${import.meta.dirname}/problems.json`;

/** Reads a page and then waits a second. If usaco.org refuses, the update ends. */
async function read(page: string) {
  console.log(page);
  const response = await fetch(`${SITE}index.php?page=${page}`, {
    headers: { 'User-Agent': 'test-data-scraper/1.0' },
  });
  if (!response.ok)
    throw new Error(
      `usaco.org answered with status ${response.status}, so problems.json stays as it was`
    );
  const html = await response.text();
  if (!html.includes('</html>')) throw new Error('This page is incomplete');
  await new Promise(resolve => setTimeout(resolve, 1000));
  return html.replaceAll('\r', '');
}

/** Finds something that all pages have. If it's missing, the update ends too. */
function find(html: string, pattern: RegExp) {
  const match = html.match(pattern);
  if (!match) throw new Error(`Nothing on this page matches ${pattern}`);
  return match;
}

/** The pages of all contests, newest first. */
function parseTraining(html: string) {
  const [list] = find(html, /Historical Contest Problems.+\?page=\w.+/s);
  return Array.from(list.matchAll(/\?page=(\w+)/g), link => link[1]);
}

/** Where the problems of a contest are from, and their links. */
function parseContest(html: string) {
  const problems = html.split('<h2>').flatMap(section => {
    const [heading] = section.split('</h2>');
    const [, ...rows] = section.split('viewproblem2&cpid=');
    return rows.map(row => {
      const [, year, name] = find(heading, /USACO (\d{4}) ([^,]*\w)/);
      // "December Contest" is just "December" here, but "First Contest" stays
      const contest = name.replace(
        /^(November|December|January|February|March|US Open) Contest$/,
        '$1'
      );
      // The 2026 US Open doesn't name its division, but shows medal_platinum.png
      const [medal] = find(heading, /bronze|silver|gold|platinum/i);
      const division = medal[0].toUpperCase() + medal.slice(1);
      // Two interactive problems have no test data
      const [, id, testData, solution] = find(
        row,
        /^(\d+)'>View problem<\/a>(?:[^<]*<a href='([^']+)'>Test data<\/a>)?[^<]*<a href='([^']+)'>Solution<\/a>/
      );
      return {
        id: Number(id),
        source: {
          sourceString: `${year} ${contest} ${division}`,
          year: Number(year),
          contest,
          division,
        },
        testData: testData && new URL(testData, SITE).href,
        solution: new URL(solution, SITE).href,
      };
    });
  });
  if (!problems.length) throw new Error('There are no problems on this page');
  return problems;
}

/** What the page of a problem says. */
function parseProblem(html: string) {
  const [, place, name] = find(html, /<h2> Problem (\d+)\. (.+) <\/h2>/);
  const [, statement] = find(html, /id="probtext-text"(.+)/s);

  // Statements from before February 2015 are plain text
  const pattern = statement.includes('<h4>SAMPLE')
    ? /SAMPLE INPUT:<\/h4>\s*<pre.*?>\s*(.*?)\n?<\/pre>.*?SAMPLE OUTPUT:<\/h4>\s*<pre.*?>\s*(.*?)\n?<\/pre>/gs
    : /SAMPLE INPUT.*?\n\s*\n(.*?)\n\s*\n.*?SAMPLE OUTPUT.*?\n\s*\n(.*?)\n\s*(?:\n|<)/gs;
  const samples = Array.from(statement.matchAll(pattern), match => ({
    input: decode(match[1]) + '\n',
    output: decode(match[2]) + '\n',
  }));
  if (samples.length !== statement.split('SAMPLE INPUT').length - 1)
    throw new Error("Can't read the samples");

  // "INPUT FORMAT (file trapped.in):" or "INPUT FORMAT (input arrives from the
  // terminal / stdin):". Interactive problems have neither, but one of them
  // mentions stdout.
  const file = statement.match(/(\w+)\.in\)/)?.[1];
  const standard = /stdin|stdout/.test(statement);
  if (!file && !standard && statement.includes('INPUT FORMAT'))
    throw new Error("Can't tell where the input comes from");

  return {
    submittable: html.includes('analysis mode'),
    title: { titleString: `${place}. ${name}`, place: Number(place), name },
    input: file ? `${file}.in` : standard ? 'stdin' : 'none',
    output: file ? `${file}.out` : standard ? 'stdout' : 'none',
    timeLimitMs: parseTimeLimit(statement),
    samples,
  };
}

function decode(html: string) {
  return html
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

/** The time limit for C++, if the statement names one. */
export function parseTimeLimit(statement: string) {
  const text = statement.replace(/\s+/g, ' ');
  // "The time limit for this problem is 3s, 1.5x the default" or "a time limit
  // of 6 seconds per test case (and twice that for Java and Python submissions)".
  // One problem has a limit just for Python.
  const seconds = text.match(
    /(?:time limit|time and memory limits|expanded limits)(?:(?! in Python|\. ).)*? ([\d.]+) ?s(?:econds)?\b/i
  )?.[1];
  if (seconds) return Number(seconds) * 1000;
  if (/time limit[^.]* is twice the default/i.test(text)) return 4000;
  if (/time limit[^.]* is 50 percent higher than the default/i.test(text))
    return 3000;
  if (/time (?:limit|and memory limits)[^.]* (?:is|are|default)\b/i.test(text))
    throw new Error("Can't read the time limit");
}

/** Reads the contests until one has no new problems, or all of them again. */
export async function update(
  problems: { [id: string]: ProblemData },
  all = false
) {
  for (const contest of parseTraining(await read('training'))) {
    let html = await read(contest);
    // Results from before December 2014 link to another page with the problems
    const problemsPage = html.match(/\?page=(\w+problems)/)?.[1];
    if (problemsPage) html = await read(problemsPage);

    // The test data may come later than the problem
    const wanted = parseContest(html).filter(
      ({ id }) => all || !problems[id]?.testData
    );
    if (!wanted.length) return;
    for (const { id, source, testData, solution } of wanted) {
      const link = `viewproblem2&cpid=${id}`;
      const { samples, ...rest } = parseProblem(await read(link));
      // Old entries keep their addresses, which start with http://www.usaco.org
      const url = problems[id]?.url ?? `${SITE}index.php?page=${link}`;
      problems[id] = { id, url, source, ...rest, testData, solution, samples };
    }
  }
}

if (import.meta.main) {
  const problems = JSON.parse(readFileSync(FILE, 'utf8'));
  await update(problems, process.argv.includes('--all'));
  writeFileSync(FILE, JSON.stringify(problems, null, 2));
}
