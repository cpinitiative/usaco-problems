// Adds the problems that USACO Guide doesn't have yet to its lists. USACO Guide's workflow
// update-usaco.yml checks out this repo inside its own, runs this and then formats the lists.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import type { ProblemData } from './ProblemData.ts';

process.chdir(import.meta.dirname);
const EXTRA_PROBLEMS = '../content/extraProblems.json';
const DIVISION_LIST = '../src/components/markdown/ProblemsList/DivisionList';
const DIV_TO_PROBS = `${DIVISION_LIST}/div_to_probs.json`;
const ID_TO_SOL = `${DIVISION_LIST}/id_to_sol.json`;

const read = (file: string) => readFileSync(file, 'utf8');
const problems: { [id: string]: ProblemData } = JSON.parse(
  read('problems.json')
);
const extraProblems = JSON.parse(read(EXTRA_PROBLEMS));
const divToProbs: { [division: string]: string[][] } = JSON.parse(
  read(DIV_TO_PROBS)
);
const idToSol: { [id: string]: string } = JSON.parse(read(ID_TO_SOL));
const guide = readdirSync('../content', { encoding: 'utf8', recursive: true })
  .filter(file => file.endsWith('.json'))
  .map(file => read(`../content/${file}`))
  .join();

let report = 'added problems:\n```\n';
for (const [id, { url, source, title, solution }] of Object.entries(problems)) {
  // USACO Guide's lists start in December 2015. 742 was withdrawn and has no solution.
  if (Number(id) < 567 || !solution) continue;

  if (!guide.includes(`"usaco-${id}"`)) {
    extraProblems.EXTRA_PROBLEMS.push({
      uniqueId: `usaco-${id}`,
      // usaco.org adds the division to names that appear in several of them
      name: title.name.replace(/ \((Bronze|Silver|Gold|Platinum)\)$/, ''),
      url,
      source: source.division,
      difficulty: 'N/A',
      isStarred: false,
      tags: [],
      solutionMetadata: { kind: 'USACO', usacoId: id },
    });
    // For example "id 1355: Haybale Distribution (#3 from 2023 December Gold)"
    report += `id ${id}: ${title.name} (#${title.place} from ${source.sourceString})\n`;
  }

  const list = divToProbs[source.division];
  if (!list.some(problem => problem[0] === id))
    list.push([id, `${source.year} ${source.contest}`, title.name]);

  idToSol[id] ??= basename(solution);
}
report += '```\n';

writeFileSync(EXTRA_PROBLEMS, JSON.stringify(extraProblems, null, 2));
writeFileSync(DIV_TO_PROBS, JSON.stringify(divToProbs, null, 2));
writeFileSync(ID_TO_SOL, JSON.stringify(idToSol, null, 2));
mkdirSync('out', { recursive: true });
writeFileSync('out/report.txt', report);
