import type {
  SparkQuestion,
  SparkQuizAttempt,
} from "@/services/sparkScienceService";

export type ScienceAnswer = SparkQuizAttempt["answers"][string];
export const answerString = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : "";
export const answerSelection = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value : [];

export function scienceQuestionAnswered(
  q: SparkQuestion,
  a: ScienceAnswer = {},
) {
  if (q.componentType === "mcq")
    return q.options.some((o) => o.id === a.optionId);
  if (q.componentType === "open_input") return !!answerString(a.text).trim();
  if (q.componentType === "multi_select")
    return answerSelection(a.optionIds).length > 0;
  if (q.componentType === "categorization")
    return (
      !!q.categories?.length &&
      q.categories.every((c) => answerSelection(a[c.id]).length > 0)
    );
  if (q.componentType === "matching")
    return (
      !!q.leftItems?.length &&
      q.leftItems.every((item) =>
        q.rightItems?.some((right) => right.id === a[item.id]),
      )
    );
  if (["fill_in_the_blank", "table_fill", "cloze"].includes(q.componentType))
    return (
      !!q.fields?.length &&
      q.fields.every((f) => {
        const value = answerString(a[f.id]);
        return (
          !!value.trim() &&
          (f.inputType === "text" ||
            q.componentType === "cloze" ||
            Number.isFinite(Number(value)))
        );
      })
    );
  return false;
}

export function scienceResponseText(q: SparkQuestion, a: ScienceAnswer = {}) {
  if (q.componentType === "mcq")
    return q.options.find((o) => o.id === a.optionId)?.text ?? "No answer";
  if (q.componentType === "multi_select")
    return q.options
      .filter((o) => answerSelection(a.optionIds).includes(o.id))
      .map((o) => o.text)
      .join(", ");
  if (q.componentType === "categorization")
    return (q.categories ?? [])
      .map(
        (c) =>
          `${c.label}: ${(q.choices ?? [])
            .filter((o) => answerSelection(a[c.id]).includes(o.id))
            .map((o) => o.text)
            .join(", ")}`,
      )
      .join("\n");
  if (q.componentType === "matching")
    return (q.leftItems ?? [])
      .map(
        (item) =>
          `${item.text}: ${q.rightItems?.find((right) => right.id === a[item.id])?.text ?? ""}`,
      )
      .join("\n");
  if (q.componentType === "open_input")
    return answerString(a.text) || "No answer";
  return (q.fields ?? [])
    .map((f) => `${f.label}: ${answerString(a[f.id])}`)
    .join("\n");
}
