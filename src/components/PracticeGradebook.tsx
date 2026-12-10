import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { usePracticeOwner } from "@/components/nafs-practice/usePracticeOwner";
import { useStepOwner } from "@/components/step/StepSession";
import { nafsPracticeDiscoveryService } from "@/services/nafsPracticeDiscoveryService";
import { stepPracticeService } from "@/services/stepPracticeService";
import type { PracticeGradebookRow } from "@/types/practice-gradebook";

export function PracticeGradebook() {
  const nafsOwner = usePracticeOwner();
  const stepOwner = useStepOwner();
  const [data, setData] = useState<{
    owner: typeof nafsOwner;
    step: typeof stepOwner;
    rows: Array<PracticeGradebookRow & { mode: "NAFS" | "STEP"; path: string }>;
    hasError: boolean;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.allSettled([
      nafsOwner
        ? nafsPracticeDiscoveryService.gradebook(nafsOwner, signal)
        : { grades: [] },
      stepOwner?.region === "ROW"
        ? stepPracticeService.gradebook(stepOwner, signal)
        : { grades: [] },
    ]).then(([nafs, step]) => {
      if (signal.aborted) return;
      const rows = [
        ...(nafs.status === "fulfilled" ? nafs.value.grades : []).map((grade) => ({
          ...grade,
          mode: "NAFS" as const,
          path: "/student/nafs/practice/collections/" + grade.id,
        })),
        ...(step.status === "fulfilled" ? step.value.grades : []).map((grade) => ({
          ...grade,
          mode: "STEP" as const,
          path: "/student/step/topics/" + grade.id,
        })),
      ];
      rows.sort(
        (a, b) =>
          a.mode.localeCompare(b.mode) ||
          a.courseTitle.localeCompare(b.courseTitle) ||
          a.title.localeCompare(b.title, undefined, { numeric: true }),
      );
      setData({
        owner: nafsOwner,
        step: stepOwner,
        rows,
        hasError: [nafs, step].some((r) => r.status === "rejected"),
      });
    });
    return () => controller.abort();
  }, [nafsOwner, stepOwner]);

  if (!nafsOwner && !stepOwner) return null;
  const current =
    data && data.owner === nafsOwner && data.step === stepOwner ? data : undefined;
  return (
    <section className="mb-8 rounded-xl border p-5" aria-labelledby="practice-gradebook">
      <Link to="/student/courses" className="underline">
        Back to courses
      </Link>
      <h1 id="practice-gradebook" className="text-xl font-semibold my-3">
        Practice gradebook
      </h1>
      {!current && <p role="status">Loading practice grades...</p>}
      {current?.hasError && <p role="alert">Some practice grades could not load.</p>}
      {current && !current.rows.length && !current.hasError && (
        <p>No completed practice yet.</p>
      )}
      {!!current?.rows.length && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th scope="col" className="p-2 text-left">
                  Practice
                </th>
                <th scope="col" className="p-2 text-right">
                  Best score
                </th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map((row) => (
                <tr key={row.mode + row.id} className="border-t">
                  <th scope="row" className="p-2 text-left font-normal">
                    <Link to={row.path} className="underline">
                      {row.title}
                    </Link>
                    <div className="text-slate-600">
                      {row.mode} · {row.courseTitle}
                    </div>
                  </th>
                  <td className="p-2 text-right">
                    {row.earnedMarks} / {row.totalMarks}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
