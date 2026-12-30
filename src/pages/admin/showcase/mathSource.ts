export type MathBand = "on" | "dev" | "found" | "abs";

export type MathSource = {
  domains: string[];
  items: { q: number; domain: number; skill: string; correct: number }[];
  students: { name: string; id: string; answers: (number | null)[] | null; score: number | null; band: MathBand; domains: number[] }[];
  drills: { title: string; questions: number[]; teach: string; check: string }[];
  practice: string[];
};

const translations = {
  1: {
    domains: ["Number sense and counting", "Addition and subtraction", "Geometry", "Measurement"],
    skills: [
      "Subtract within 10 using a picture", "Skip-count by tens", "Compare object lengths",
      "Compose numbers 11–19 from a ten and ones", "Identify shapes with the same number of sides",
      "Count objects to 20", "Add within 10", "Identify circles", "Identify a sphere as a solid",
      "Solve a subtraction word problem", "Compare numbers and identify the greater number", "Make 10",
    ],
    practice: [
      "Model numbers with concrete groups. Count objects one at a time, then compare two groups and explain which is larger.",
      "Model addition and subtraction with counters. For an error making 10, use a ten-frame and ask for the missing part.",
      "Trace and count the sides of different shapes. For a solid-shape error, sort spheres, cubes, and cylinders.",
      "Align the starting points and compare the lengths of new objects. Use more than one example because the domain has one question.",
    ],
    drills: [
      { title: "Geometry: class priority", questions: [5, 9], teach: "Trace and count sides. Match shapes with equal numbers of sides and distinguish spheres, cubes, and cylinders.", check: "Use new shapes and solids and ask the learner to explain their choice." },
      { title: "Measurement: check first", questions: [3], teach: "Compare the lengths of physical objects and practise aligning their starting points.", check: "Give three new comparisons and ask how the learner identified the longer object." },
      { title: "Make 10", questions: [12], teach: "Use a ten-frame and counters to find the missing part of 10.", check: "Give new examples and ask the learner to model the missing part with counters." },
    ],
  },
  2: {
    domains: ["Number sense and place value", "Addition and subtraction", "Geometry", "Measurement and data"],
    skills: [
      "Read tens and ones on a ten-frame", "Find the missing subtrahend", "Measure length in nonstandard units (cubes)",
      "Partition a circle into equal parts", "Read and compare a tally chart", "Find the missing addend",
      "Tell time to the half hour", "Identify the correct equation", "Relate addition and subtraction facts",
      "Add three numbers within 20", "Count objects to 100", "Add tens using place-value blocks",
      "Mentally find 10 less", "Solve a subtraction word problem by taking away", "Use a doubles fact to subtract",
      "Identify solids with circular bases", "Solve a comparison word problem", "Compare lengths",
      "Decompose a number to make addition easier", "Complete a number sequence to 100",
    ],
    practice: [
      "Use tens and ones blocks to model a number and explain what changes when adding or subtracting ten.",
      "Use counters on both sides of an equation or draw a bar model for a subtraction problem. Try a new question on the hardest skill.",
      "Partition a circle using equal pieces or classify solids by the shape of their bases.",
      "Read tally marks and compare the counts, compare lengths with strips, or use a clock to show the half hour. Choose the task based on the missed question.",
    ],
    drills: [
      { title: "Measurement and data: class priority", questions: [5, 18, 7], teach: "Model reading and comparing a tally chart. Use length strips and set analogue and digital clocks to the half hour.", check: "Check each count and then the difference. Check the two clock tasks separately for feedback." },
      { title: "Equations and subtraction", questions: [8, 14, 19], teach: "Use counters to balance an equation and a bar model for subtraction. Decompose an addend to make 10.", check: "Ask the learner to explain a correct equation, draw a new subtraction problem, and record their decomposition." },
      { title: "Apply place value", questions: [13, 12, 1], teach: "Use tens and ones blocks to explain what changes when adding or subtracting ten.", check: "Give one example with blocks and one without. Check that the tens change while the ones stay the same." },
    ],
  },
};

type RawMath = {
  items?: { q: number; d: number }[];
  rows?: { name: string; n?: number; a?: (number | null)[] | null; s?: number | null; b?: string; ds?: number[] }[];
};

export function readMathSource(report: RawMath, grade: number): MathSource | undefined {
  const text = translations[grade as 1 | 2];
  if (!text || !report.rows || !report.items) return undefined;
  const students = report.rows.map((row, index) => {
    const band: MathBand = row.b === "on" || row.b === "dev" || row.b === "found" ? row.b : "abs";
    return {
      name: row.name, id: String(row.n ?? index + 1), answers: row.a ?? null, score: row.s ?? null,
      band, domains: row.ds ?? [],
    };
  });
  const items = report.items.map(({ q, d }) => ({
    q, domain: d, skill: text.skills[q - 1] ?? ("Question " + q),
    correct: students.filter((student) => student.band !== "abs" && student.answers?.[q - 1] === 1).length,
  }));
  return { domains: text.domains, drills: text.drills, practice: text.practice, students, items };
}

export const mathBandLabels: Record<MathBand, string> = {
  on: "On level", dev: "Developing", found: "Needs foundation support", abs: "Absent / not assessed",
};
