# usaco-problems

`problems.json` has all problems of USACO's contests since November 2011: contest, division, name, samples, input and output files, time limit, the name of the zip with the test data, and links to the statement and the official solution. [ProblemData.ts](ProblemData.ts) describes the fields. USACO Guide, its IDE and its judge use the file.

## Test data

`testData` is only a file name and not a link, so that no program downloads from usaco.org by accident. It's a small site. The zips are in the Modal volume `judge-test-data` (workspace `cpinitiative`, environment `claude`), and judges should read them there. Only the [update of our judge](https://github.com/cpinitiative/online-judge-modal/blob/main/update.py) gets them from usaco.org: each one once, and again if USACO corrects it.

## How it stays up to date

USACO Guide's workflow [Fetch from usaco-problems](https://github.com/cpinitiative/usaco-guide/actions/workflows/update-usaco.yml) does everything:

1. It starts [Update](https://github.com/cpinitiative/usaco-problems/actions/workflows/update.yml) here, which runs `update.ts` and commits the new problems. The script goes through USACO's [list of contests](https://usaco.org/index.php?page=training), newest first, until it finds one without new problems.
2. It runs `add_problems.ts` and opens a pull request in USACO Guide if problems are missing there.

A schedule belongs in that workflow and not here, because GitHub turns schedules off in repositories without commits for 60 days. If there is nothing new, an update takes two requests. usaco.org is a small site, so please don't ask it more than once a day, or faster.

If usaco.org refuses a request or a page doesn't look as expected, for example because a solution is still missing, the update stops at once, `problems.json` stays as it was and both workflows fail.

## By hand

Start the workflow in USACO Guide, or use Node 24:

```sh
node update.ts        # adds new problems
node update.ts --all  # reads the old ones again too: 800 requests in 20 minutes
node --test
```

Corrections that you make in `problems.json` stay there unless somebody uses `--all`.
