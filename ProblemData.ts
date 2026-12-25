export type Sample = {
  input: string;
  output: string;
};

export type ProblemData = {
  id: number;
  url: string;
  source: {
    sourceString: string;
    year: number;
    contest: string;
    division: string;
  };
  submittable: boolean;
  title: {
    titleString: string;
    place: number;
    name: string;
  };
  input: string; // a file name, 'stdin' or, for interactive problems, 'none'
  output: string;
  timeLimitMs?: number; // for C++. Java and Python get twice as much. The default is 2000
  testData?: string; // the name of a zip in our Modal volume, see README.md
  solution?: string;
  samples: Sample[];
};
