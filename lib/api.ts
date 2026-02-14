import { getToken } from "./storage";
import type { SubmissionPayload, UserInfo } from "./types";

// Set WXT_API_BASE in app_extension/.env to override (e.g. http://localhost:3001)
const API_BASE = import.meta.env.WXT_API_BASE ?? "http://localhost:3001";

async function fetchWithAuth(path: string, options: RequestInit = {}) {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  return response;
}

export async function validateSecretCode(
  secretCode: string
): Promise<{ token: string; user: UserInfo } | { error: string }> {
  const response = await fetch(`${API_BASE}/api/extension/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secretCode }),
  });

  const data = await response.json();

  if (!response.ok) {
    return { error: data.error || "Validation failed" };
  }

  return {
    token: data.token,
    user: {
      userId: data.userId,
      name: data.name,
      leetcodeHandle: data.leetcodeHandle,
    },
  };
}

export async function submitQuestion(
  payload: SubmissionPayload
): Promise<{ success: boolean; submissionCount?: number; error?: string }> {
  const response = await fetchWithAuth("/api/extension/submission", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    return { success: false, error: data.error || "Submission failed" };
  }

  return { success: true, submissionCount: data.submissionCount };
}

export async function addNoteToQuestion(
  questionId: number,
  note: string
): Promise<{ success: boolean }> {
  const response = await fetchWithAuth("/api/extension/submission", {
    method: "PATCH",
    body: JSON.stringify({ questionId, note }),
  });

  return { success: response.ok };
}

export async function startRevisionSession(
  mode: string,
  count: number,
  timeLimit?: number
): Promise<{
  success: boolean;
  sessionId?: string;
  questions?: Array<{
    questionId: number;
    slug: string;
    title: string;
    difficulty: "Easy" | "Medium" | "Hard";
  }>;
  error?: string;
}> {
  const response = await fetchWithAuth("/api/revision/start", {
    method: "POST",
    body: JSON.stringify({ mode, count, timeLimit }),
  });

  const data = await response.json();
  if (!response.ok) {
    return { success: false, error: data.error || "Failed to start revision" };
  }

  return {
    success: true,
    sessionId: data.sessionId,
    questions: data.questions,
  };
}

export async function updateRevisionProgress(
  sessionId: string,
  questionId: number
): Promise<{ success: boolean }> {
  const response = await fetchWithAuth(`/api/revision/${sessionId}/progress`, {
    method: "PUT",
    body: JSON.stringify({ questionId, solved: true }),
  });

  return { success: response.ok };
}

export async function endRevisionSession(
  sessionId: string
): Promise<{ success: boolean }> {
  const response = await fetchWithAuth(`/api/revision/${sessionId}/progress`, {
    method: "PUT",
    body: JSON.stringify({ abandon: true }),
  });

  return { success: response.ok };
}
