import { useState, useEffect } from "react";
import { storage } from "wxt/storage";
import type { ConnectionState, RevisionSessionState, UserInfo } from "@/lib/types";
import type { PendingNote } from "@/lib/storage";
import { SecretCodeInput } from "./components/SecretCodeInput";
import { ConnectionStatus } from "./components/ConnectionStatus";
import { RevisionPanel } from "./components/RevisionPanel";
import { NoteDialog } from "./components/NoteDialog";

export default function App() {
  const [connectionState, setConnectionState] = useState<ConnectionState>({
    connected: false,
    token: null,
    user: null,
  });
  const [revisionState, setRevisionState] = useState<RevisionSessionState>({
    active: false,
    sessionId: null,
    mode: null,
    questionsAssigned: [],
    currentIndex: 0,
    questionsSolved: [],
    timeLimit: null,
    startedAt: null,
  });
  const [loading, setLoading] = useState(true);
  const [pendingNote, setPendingNoteState] = useState<PendingNote | null>(null);

  useEffect(() => {
    Promise.all([
      browser.runtime.sendMessage({ type: "GET_CONNECTION_STATE" }),
      browser.runtime.sendMessage({ type: "GET_REVISION_STATE" }),
      // Read pending note directly from storage (works even if popup was closed)
      storage.getItem<PendingNote>("local:pending_note"),
    ]).then(([conn, rev, note]) => {
      setConnectionState(conn as ConnectionState);
      setRevisionState(rev as RevisionSessionState);
      setPendingNoteState(note ?? null);
      setLoading(false);
    });
  }, []);

  const handleConnect = async (
    secretCode: string
  ): Promise<{ success: boolean; error?: string }> => {
    const result = (await browser.runtime.sendMessage({
      type: "CONNECT",
      secretCode,
    })) as { success: boolean; error?: string; user?: UserInfo };

    if (result.success) {
      setConnectionState({
        connected: true,
        token: "set",
        user: result.user ?? null,
      });
    }

    return result;
  };

  const handleDisconnect = async () => {
    await browser.runtime.sendMessage({ type: "DISCONNECT" });
    setConnectionState({ connected: false, token: null, user: null });
    setRevisionState({
      active: false,
      sessionId: null,
      mode: null,
      questionsAssigned: [],
      currentIndex: 0,
      questionsSolved: [],
      timeLimit: null,
      startedAt: null,
    });
  };

  const handleStartRevision = async (
    mode: string,
    count: number,
    timeLimit?: number
  ): Promise<{ success: boolean; error?: string }> => {
    const result = (await browser.runtime.sendMessage({
      type: "START_REVISION",
      mode,
      count,
      timeLimit,
    })) as { success: boolean; error?: string; state?: RevisionSessionState };

    if (result.success && result.state) {
      setRevisionState(result.state);
    }

    return result;
  };

  const handleEndRevision = async (): Promise<{
    success: boolean;
    summary?: { assigned: number; solved: number; timeTaken: number };
  }> => {
    const result = (await browser.runtime.sendMessage({
      type: "END_REVISION",
    })) as {
      success: boolean;
      summary?: { assigned: number; solved: number; timeTaken: number };
    };

    if (result.success) {
      setRevisionState({
        active: false,
        sessionId: null,
        mode: null,
        questionsAssigned: [],
        currentIndex: 0,
        questionsSolved: [],
        timeLimit: null,
        startedAt: null,
      });
    }
    return result;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="text-slate-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2 pb-2 border-b border-slate-700">
        <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
          LC
        </div>
        <div>
          <h1 className="text-lg font-semibold text-white">LeetCode Tracker</h1>
          <p className="text-xs text-slate-400">Track & improve your progress</p>
        </div>
      </div>

      {/* Connection Section */}
      {connectionState.connected ? (
        <>
          <ConnectionStatus
            user={connectionState.user!}
            onDisconnect={handleDisconnect}
          />
          <RevisionPanel
            revisionState={revisionState}
            onStart={handleStartRevision}
            onEnd={handleEndRevision}
          />
          <NoteDialog
            pendingNote={pendingNote}
            onDismiss={() => {
              setPendingNoteState(null);
              browser.runtime.sendMessage({ type: "CLEAR_PENDING_NOTE" });
            }}
          />
        </>
      ) : (
        <SecretCodeInput onConnect={handleConnect} />
      )}
    </div>
  );
}
