import { useState } from "react";
import type { RevisionSessionState } from "@/lib/types";
import { RevisionTimer } from "./RevisionTimer";

interface Props {
  revisionState: RevisionSessionState;
  onStart: (
    mode: string,
    count: number,
    timeLimit?: number
  ) => Promise<{ success: boolean; error?: string }>;
  onEnd: () => Promise<{ success: boolean; summary?: { assigned: number; solved: number; timeTaken: number } }>;
}

export function RevisionPanel({ revisionState, onStart, onEnd }: Props) {
  const [mode, setMode] = useState<"fixed" | "custom" | "time-based">("fixed");
  const [count, setCount] = useState(5);
  const [timeLimit, setTimeLimit] = useState(45);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<{
    assigned: number;
    solved: number;
    timeTaken: number;
  } | null>(null);

  const handleStart = async () => {
    setLoading(true);
    setError("");

    const result = await onStart(
      mode,
      mode === "fixed" ? 5 : count,
      mode === "time-based" ? timeLimit : undefined
    );

    if (!result.success) {
      setError(result.error || "Failed to start revision");
    }

    setLoading(false);
  };

  const handleEnd = async () => {
    const result = await onEnd();
    if (result.summary) {
      setSummary(result.summary);
    }
  };

  // Show active revision state
  if (revisionState.active) {
    const current = revisionState.questionsAssigned[revisionState.currentIndex];
    const progress =
      revisionState.questionsAssigned.length > 0
        ? (revisionState.questionsSolved.length /
            revisionState.questionsAssigned.length) *
          100
        : 0;

    return (
      <div className="bg-slate-800 rounded-lg p-3 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Revision Active</h3>
          <span className="text-xs text-slate-400 capitalize">
            {revisionState.mode} mode
          </span>
        </div>

        {/* Progress bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-400">
            <span>
              {revisionState.questionsSolved.length} /{" "}
              {revisionState.questionsAssigned.length} solved
            </span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Current question */}
        {current && (
          <div className="bg-slate-900 rounded-lg p-2">
            <p className="text-xs text-slate-400 mb-1">Current:</p>
            <p className="text-sm text-white">{current.title}</p>
            <span
              className={`text-xs px-1.5 py-0.5 rounded mt-1 inline-block ${
                current.difficulty === "Easy"
                  ? "bg-emerald-500/20 text-emerald-400"
                  : current.difficulty === "Medium"
                  ? "bg-yellow-500/20 text-yellow-400"
                  : "bg-red-500/20 text-red-400"
              }`}
            >
              {current.difficulty}
            </span>
          </div>
        )}

        {/* Timer for time-based mode */}
        {revisionState.mode === "time-based" &&
          revisionState.timeLimit &&
          revisionState.startedAt && (
            <RevisionTimer
              startedAt={revisionState.startedAt}
              timeLimitMinutes={revisionState.timeLimit}
            />
          )}

        <button
          onClick={handleEnd}
          className="w-full py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          End Revision
        </button>
      </div>
    );
  }

  // Show summary after revision ends
  if (summary) {
    const minutes = Math.floor(summary.timeTaken / 60000);
    return (
      <div className="bg-slate-800 rounded-lg p-3 space-y-3">
        <h3 className="text-sm font-semibold text-white">Revision Complete</h3>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-900 rounded-lg p-2">
            <p className="text-lg font-bold text-white">{summary.assigned}</p>
            <p className="text-xs text-slate-400">Assigned</p>
          </div>
          <div className="bg-slate-900 rounded-lg p-2">
            <p className="text-lg font-bold text-emerald-400">
              {summary.solved}
            </p>
            <p className="text-xs text-slate-400">Solved</p>
          </div>
          <div className="bg-slate-900 rounded-lg p-2">
            <p className="text-lg font-bold text-white">{minutes}m</p>
            <p className="text-xs text-slate-400">Time</p>
          </div>
        </div>
        <button
          onClick={() => setSummary(null)}
          className="w-full py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium rounded-lg transition-colors"
        >
          Close
        </button>
      </div>
    );
  }

  // Show revision starter
  return (
    <div className="bg-slate-800 rounded-lg p-3 space-y-3">
      <h3 className="text-sm font-semibold text-white">Take Revision</h3>

      {/* Mode selector */}
      <div className="flex gap-1">
        {(["fixed", "custom", "time-based"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              mode === m
                ? "bg-emerald-600 text-white"
                : "bg-slate-700 text-slate-400 hover:text-white"
            }`}
          >
            {m === "fixed" ? "Fixed (5)" : m === "custom" ? "Custom" : "Timed"}
          </button>
        ))}
      </div>

      {/* Mode-specific inputs */}
      {mode === "custom" && (
        <div>
          <label className="text-xs text-slate-400 block mb-1">
            Number of questions
          </label>
          <input
            type="number"
            min={1}
            max={20}
            value={count}
            onChange={(e) => setCount(parseInt(e.target.value) || 1)}
            className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>
      )}

      {mode === "time-based" && (
        <div className="space-y-2">
          <div>
            <label className="text-xs text-slate-400 block mb-1">
              Number of questions
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(parseInt(e.target.value) || 1)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="text-xs text-slate-400 block mb-1">
              Time limit (minutes)
            </label>
            <input
              type="number"
              min={5}
              max={180}
              value={timeLimit}
              onChange={(e) => setTimeLimit(parseInt(e.target.value) || 5)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>
        </div>
      )}

      {/* Difficulty distribution preview */}
      <div className="bg-slate-900 rounded-lg p-2">
        <p className="text-xs text-slate-400 mb-1">Difficulty distribution:</p>
        <div className="flex gap-2 text-xs">
          <span className="text-emerald-400">
            Easy {mode === "time-based" ? "10%" : "20%"}
          </span>
          <span className="text-yellow-400">
            Medium {mode === "time-based" ? "70%" : "50%"}
          </span>
          <span className="text-red-400">
            Hard {mode === "time-based" ? "20%" : "30%"}
          </span>
        </div>
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}

      <button
        onClick={handleStart}
        disabled={loading}
        className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-700 text-white text-sm font-medium rounded-lg transition-colors"
      >
        {loading ? "Starting..." : "Start Revision"}
      </button>
    </div>
  );
}
