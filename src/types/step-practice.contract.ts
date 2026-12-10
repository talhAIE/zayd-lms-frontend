/** STEP practice DTOs. Keys stay server-side; feedback is scoped to checked choices. */
import type {
  StepInProgressAttempt,
  StepResult,
  StepTopicState,
} from './step.contract';
export interface StepPracticeFeedback {
  questionId: string;
  optionId: string;
  isCorrect: boolean;
  revision: number;
  responseId: string;
  /** Supplied source explanation, only for this checked choice. Absent if not authored. */
  explanation?: string;
  correctOptionId?: string;
}
export interface StepPracticeGroup {
  id: string;
  title: string;
  questionIds: string[];
  checkedCount: number;
  state: 'not_started' | 'in_progress' | 'completed';
  result: { earnedMarks: number; totalMarks: number } | null;
}
export interface StepPracticeTopic {
  topicId: string;
  sectionId: string;
  title: string;
  state: StepTopicState;
  attemptId: string | null;
  attemptNumber?: number;
  maxAttempts?: number;
  bestGrade?: { earnedMarks: number; totalMarks: number } | null;
  groups: StepPracticeGroup[];
}
export interface StepPracticeView {
  attempt: StepInProgressAttempt;
  groups: StepPracticeGroup[];
  feedback: StepPracticeFeedback[];
  result: StepResult | null;
}
export type StepPracticeAttemptView = StepPracticeView | StepResult;
