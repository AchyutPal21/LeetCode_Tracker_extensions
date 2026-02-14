export interface QuestionData {
  questionId: number;
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topics: string[];
  description: string;
  imageUrls: string[];
  url: string;
}

export interface SubmissionPayload extends QuestionData {
  note?: string;
}

export interface UserInfo {
  userId: string;
  name: string;
  leetcodeHandle: string;
}

export interface ConnectionState {
  connected: boolean;
  token: string | null;
  user: UserInfo | null;
}

export interface RevisionSessionState {
  active: boolean;
  sessionId: string | null;
  mode: "fixed" | "custom" | "time-based" | null;
  questionsAssigned: RevisionQuestion[];
  currentIndex: number;
  questionsSolved: number[];
  timeLimit: number | null;
  startedAt: number | null;
}

export interface RevisionQuestion {
  questionId: number;
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
}

// Messages between content script / injected / background
export type MessageType =
  | { type: "SUBMISSION_DETECTED"; data: QuestionData }
  | { type: "GET_CONNECTION_STATE" }
  | { type: "CONNECTION_STATE"; data: ConnectionState }
  | { type: "CONNECT"; secretCode: string }
  | { type: "DISCONNECT" }
  | { type: "CONNECT_RESULT"; success: boolean; error?: string }
  | { type: "SUBMIT_QUESTION"; data: SubmissionPayload }
  | { type: "SUBMIT_RESULT"; success: boolean; submissionCount?: number }
  | { type: "GET_REVISION_STATE" }
  | { type: "REVISION_STATE"; data: RevisionSessionState }
  | { type: "START_REVISION"; mode: string; count: number; timeLimit?: number }
  | { type: "REVISION_STARTED"; data: RevisionSessionState }
  | { type: "END_REVISION" }
  | { type: "REVISION_ENDED"; data: { assigned: number; solved: number; timeTaken: number } }
  | { type: "ADD_NOTE"; questionId: number; note: string }
  | { type: "NOTE_ADDED"; success: boolean }
  | { type: "PROMPT_NOTE"; questionId: number; title: string; slug: string }
  | { type: "CLEAR_PENDING_NOTE" }
  | { type: "CHECK_REVISION_QUESTION" };

// Message from injected script to content script via window.postMessage
export interface InjectedMessage {
  source: "leetcode-tracker-injected";
  type: "SUBMISSION_ACCEPTED";
  data: {
    questionId: number | string | null;
    slug: string;
    title: string;
    titleSlug: string;
    difficulty?: string;
    topics?: string[];
    description?: string;
    imageUrls?: string[];
  };
}
