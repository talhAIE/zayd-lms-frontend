import type { SparkQuestion } from "@/services/sparkScienceService";
import {
  answerSelection,
  answerString,
  type ScienceAnswer,
} from "./scienceQuizAnswers";

export function ScienceQuizControls({
  question: q,
  answer: a,
  onChange,
}: {
  question: SparkQuestion;
  answer: ScienceAnswer;
  onChange: (a: ScienceAnswer) => void;
}) {
  const toggle = (
    field: string,
    value: string,
    defaults: ScienceAnswer = {},
  ) => {
    const old = answerSelection(a[field]);
    onChange({
      ...defaults,
      ...a,
      [field]: old.includes(value)
        ? old.filter((id) => id !== value)
        : [...old, value],
    });
  };
  if (q.componentType === "multi_select")
    return (
      <fieldset className="space-y-2">
        <legend>Select all answers that apply</legend>
        {q.options.map((o) => (
          <label key={o.id} className="flex gap-3 rounded border p-3">
            <input
              type="checkbox"
              checked={answerSelection(a.optionIds).includes(o.id)}
              onChange={() => toggle("optionIds", o.id)}
            />
            <span>
              {o.label}. {o.text}
            </span>
          </label>
        ))}
      </fieldset>
    );
  if (q.componentType === "categorization")
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {q.categories?.map((category) => (
          <fieldset key={category.id} className="space-y-3 rounded border p-3">
            <legend>{category.label}</legend>
            {q.choices?.map((o) => (
              <label key={o.id} className="flex gap-3">
                <input
                  type="checkbox"
                  checked={answerSelection(a[category.id]).includes(o.id)}
                  onChange={() => {
                    const updated = Object.fromEntries(
                      (q.categories ?? []).map((c) => [
                        c.id,
                        c.id === category.id
                          ? answerSelection(a[c.id])
                          : answerSelection(a[c.id]).filter(
                              (id) => id !== o.id,
                            ),
                      ]),
                    );
                    const old = answerSelection(a[category.id]);
                    onChange({
                      ...updated,
                      [category.id]: old.includes(o.id)
                        ? old.filter((id) => id !== o.id)
                        : [...old, o.id],
                    });
                  }}
                />
                <span>{o.text}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
    );
  if (q.componentType === "matching")
    return (
      <div className="space-y-4">
        {q.leftItems?.map((item) => (
          <label className="block" key={item.id}>
            {item.text}
            <select
              className="mt-2 block w-full rounded border p-3"
              value={answerString(a[item.id])}
              onChange={(e) =>
                onChange({
                  ...Object.fromEntries(
                    (q.leftItems ?? []).map((left) => [
                      left.id,
                      answerString(a[left.id]),
                    ]),
                  ),
                  [item.id]: e.target.value,
                })
              }
            >
              <option value="">Choose a match</option>
              {q.rightItems?.map((right) => (
                <option key={right.id} value={right.id}>
                  {right.text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    );
  return null;
}
