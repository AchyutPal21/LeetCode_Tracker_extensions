/**
 * Background service worker — central hub for the extension.
 * Manages connection state, forwards submissions, and handles revision sessions.
 */
import {
  getConnectionState,
  setToken,
  setUserInfo,
  setConnected,
  clearConnectionState,
  getRevisionState,
  setRevisionState,
  clearRevisionState,
  setPendingNote,
  clearPendingNote,
} from "@/lib/storage";
import {
  validateSecretCode,
  submitQuestion,
  addNoteToQuestion,
  startRevisionSession,
  updateRevisionProgress,
  endRevisionSession,
} from "@/lib/api";
import { fetchQuestionData } from "@/lib/scraper";
import type { MessageType, RevisionSessionState } from "@/lib/types";

export default defineBackground(() => {
  // Listen for messages from popup and content scripts
  browser.runtime.onMessage.addListener(
    (message: unknown, _sender, sendResponse) => {
      handleMessage(message as MessageType).then(sendResponse);
      return true; // Keep message channel open for async response
    }
  );

  // Alarm listener for time-based revision
  browser.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name === "revision-timer") {
      const state = await getRevisionState();
      if (state.active && state.sessionId) {
        // Time's up — end the revision
        await endRevisionSession(state.sessionId);
        await clearRevisionState();
      }
    }
  });
});

async function handleMessage(message: MessageType): Promise<unknown> {
  switch (message.type) {
    case "GET_CONNECTION_STATE":
      return await getConnectionState();

    case "CONNECT":
      return await handleConnect(message.secretCode);

    case "DISCONNECT":
      return await handleDisconnect();

    case "SUBMISSION_DETECTED":
      return await handleSubmissionDetected(message.data);

    case "SUBMIT_QUESTION":
      return await handleSubmitQuestion(message.data);

    case "ADD_NOTE":
      return await handleAddNote(message.questionId, message.note);

    case "CLEAR_PENDING_NOTE":
      await clearPendingNote();
      browser.action.setBadgeText({ text: "" });
      return { success: true };

    case "GET_REVISION_STATE":
      return await getRevisionState();

    case "START_REVISION":
      return await handleStartRevision(
        message.mode,
        message.count,
        message.timeLimit
      );

    case "END_REVISION":
      return await handleEndRevision();

    default:
      return { error: "Unknown message type" };
  }
}

async function handleConnect(secretCode: string) {
  console.log("[BG] Connecting with secret code...");
  let result;
  try {
    result = await validateSecretCode(secretCode);
  } catch (err) {
    console.error("[BG] Network error during connect:", err);
    return { success: false, error: `Network error: ${String(err)}` };
  }
  console.log("[BG] Validate result:", result);
  if ("error" in result) {
    return { success: false, error: result.error };
  }

  await setToken(result.token);
  await setUserInfo(result.user);
  await setConnected(true);

  return { success: true, user: result.user };
}

async function handleDisconnect() {
  await clearConnectionState();
  await clearRevisionState();
  await browser.alarms.clearAll();
  return { success: true };
}

async function handleSubmissionDetected(data: {
  slug: string;
  questionId?: number | string | null;
  title?: string;
  difficulty?: string;
  topics?: string[];
  description?: string;
  imageUrls?: string[];
}) {
  const connectionState = await getConnectionState();
  if (!connectionState.connected || !connectionState.token) {
    console.log("[BG] Not connected, ignoring submission");
    return { ignored: true, reason: "Not connected" };
  }

  console.log("[BG] Submission detected for slug:", data.slug, "questionId:", data.questionId);

  // Use data from message if we have title+difficulty, otherwise fetch from GraphQL
  let questionData;
  if (data.title && data.difficulty) {
    questionData = {
      questionId: data.questionId ? Number(data.questionId) : 0,
      slug: data.slug,
      title: data.title,
      difficulty: (data.difficulty as "Easy" | "Medium" | "Hard") || "Medium",
      topics: data.topics || [],
      description: data.description || "",
      imageUrls: data.imageUrls || [],
      url: `https://leetcode.com/problems/${data.slug}/`,
    };
  } else {
    // Fallback: fetch from LeetCode GraphQL (may fail without page cookies)
    questionData = await fetchQuestionData(data.slug);
    if (!questionData) {
      console.error("[BG] Failed to fetch question data for slug:", data.slug);
      return { success: false, error: "Failed to fetch question data" };
    }
  }

  console.log("[BG] Submitting to backend:", questionData.title, questionData.difficulty);

  // Submit to our backend
  const result = await submitQuestion(questionData);

  // Store pending note in storage so popup can read it when opened
  // Also set the badge so user knows there's a pending action
  await setPendingNote({
    questionId: questionData.questionId,
    title: questionData.title,
    slug: questionData.slug,
  });
  browser.action.setBadgeText({ text: "✓" });
  browser.action.setBadgeBackgroundColor({ color: "#10b981" }); // emerald-500

  // Check if this is a revision question
  const revisionState = await getRevisionState();
  if (revisionState.active && revisionState.sessionId) {
    const assignedIds = revisionState.questionsAssigned.map(
      (q) => q.questionId
    );
    if (assignedIds.includes(questionData.questionId)) {
      // Mark as solved in revision
      await updateRevisionProgress(
        revisionState.sessionId,
        questionData.questionId
      );

      const newSolved = [
        ...revisionState.questionsSolved,
        questionData.questionId,
      ];
      const newIndex = revisionState.currentIndex + 1;

      if (newIndex >= revisionState.questionsAssigned.length) {
        // All questions solved — end revision
        const timeTaken = Date.now() - (revisionState.startedAt || Date.now());
        await clearRevisionState();
        await browser.alarms.clear("revision-timer");
        return {
          ...result,
          revisionComplete: true,
          revisionSummary: {
            assigned: revisionState.questionsAssigned.length,
            solved: newSolved.length,
            timeTaken,
          },
        };
      }

      // Move to next question
      const updatedState: RevisionSessionState = {
        ...revisionState,
        questionsSolved: newSolved,
        currentIndex: newIndex,
      };
      await setRevisionState(updatedState);

      // Open next question
      const nextQ = revisionState.questionsAssigned[newIndex];
      await browser.tabs.create({
        url: `https://leetcode.com/problems/${nextQ.slug}/`,
        active: true,
      });

      return { ...result, revisionNext: nextQ };
    }
  }

  return result;
}

async function handleSubmitQuestion(data: {
  questionId: number;
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  topics: string[];
  description: string;
  imageUrls: string[];
  url: string;
  note?: string;
}) {
  const connectionState = await getConnectionState();
  if (!connectionState.connected) {
    return { success: false, error: "Not connected" };
  }

  return await submitQuestion(data);
}

async function handleAddNote(questionId: number, note: string) {
  const connectionState = await getConnectionState();
  if (!connectionState.connected) {
    return { success: false, error: "Not connected" };
  }

  return await addNoteToQuestion(questionId, note);
}

async function handleStartRevision(
  mode: string,
  count: number,
  timeLimit?: number
) {
  const connectionState = await getConnectionState();
  if (!connectionState.connected) {
    return { success: false, error: "Not connected" };
  }

  const result = await startRevisionSession(mode, count, timeLimit);
  if (!result.success || !result.questions || !result.sessionId) {
    return result;
  }

  const state: RevisionSessionState = {
    active: true,
    sessionId: result.sessionId,
    mode: mode as "fixed" | "custom" | "time-based",
    questionsAssigned: result.questions,
    currentIndex: 0,
    questionsSolved: [],
    timeLimit: timeLimit ?? null,
    startedAt: Date.now(),
  };

  await setRevisionState(state);

  // Set up timer alarm for time-based mode
  if (mode === "time-based" && timeLimit) {
    await browser.alarms.create("revision-timer", {
      delayInMinutes: timeLimit,
    });
  }

  // Open first question
  const firstQ = result.questions[0];
  await browser.tabs.create({
    url: `https://leetcode.com/problems/${firstQ.slug}/`,
    active: true,
  });

  return { success: true, state };
}

async function handleEndRevision() {
  const state = await getRevisionState();
  if (!state.active || !state.sessionId) {
    return { success: false, error: "No active revision" };
  }

  const timeTaken = Date.now() - (state.startedAt || Date.now());

  await endRevisionSession(state.sessionId);
  await clearRevisionState();
  await browser.alarms.clear("revision-timer");

  return {
    success: true,
    summary: {
      assigned: state.questionsAssigned.length,
      solved: state.questionsSolved.length,
      timeTaken,
    },
  };
}
