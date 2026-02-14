import { useState } from "react";
import type { PendingNote } from "@/lib/storage";

interface Props {
  pendingNote: PendingNote | null;
  onDismiss: () => void;
}

type State = "prompt" | "saved" | "skipped";

export function NoteDialog({ pendingNote, onDismiss }: Props) {
  const [uiState, setUiState] = useState<State>("prompt");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  if (!pendingNote) return null;

  if (uiState === "saved") {
    return (
      <div className="bg-emerald-900/40 border border-emerald-500/40 rounded-lg p-3 flex items-center gap-2">
        <span className="text-emerald-400 text-base">✓</span>
        <div className="min-w-0">
          <p className="text-sm text-emerald-300 font-medium">Note saved!</p>
          <p className="text-xs text-slate-400 truncate">{pendingNote.title}</p>
        </div>
        <button
          className="ml-auto text-slate-500 hover:text-slate-300 text-xs"
          onClick={onDismiss}
        >
          ✕
        </button>
      </div>
    );
  }

  if (uiState === "skipped") {
    return (
      <div className="bg-slate-800 border border-slate-600 rounded-lg p-3 flex items-center gap-2">
        <span className="text-emerald-400 text-base">✓</span>
        <div className="min-w-0">
          <p className="text-sm text-white font-medium">Submission tracked!</p>
          <p className="text-xs text-slate-400 truncate">{pendingNote.title}</p>
        </div>
        <button
          className="ml-auto text-slate-500 hover:text-slate-300 text-xs"
          onClick={onDismiss}
        >
          ✕
        </button>
      </div>
    );
  }

  const handleSave = async () => {
    if (!note.trim()) return;
    setSaving(true);
    await browser.runtime.sendMessage({
      type: "ADD_NOTE",
      questionId: pendingNote.questionId,
      note: note.trim(),
    });
    setSaving(false);
    setUiState("saved");
    // Clear badge + storage
    browser.runtime.sendMessage({ type: "CLEAR_PENDING_NOTE" });
  };

  const handleSkip = () => {
    setUiState("skipped");
    // Clear badge + storage
    browser.runtime.sendMessage({ type: "CLEAR_PENDING_NOTE" });
  };

  return (
    <div className="bg-slate-800 rounded-lg p-3 border border-emerald-500/30 space-y-2">
      {/* Header */}
      <div className="flex items-center gap-2">
        <span className="text-emerald-400 text-lg">✓</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-white font-medium">Submission tracked!</p>
          <p className="text-xs text-slate-400 truncate">{pendingNote.title}</p>
        </div>
      </div>

      {/* Note textarea */}
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Add a note (approach, key insight…) — optional"
        className="w-full px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
        rows={3}
        autoFocus
      />

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={saving || !note.trim()}
          className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-700 disabled:text-slate-500 text-white text-xs font-medium rounded-lg transition-colors"
        >
          {saving ? "Saving…" : "Save Note"}
        </button>
        <button
          onClick={handleSkip}
          className="flex-1 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs font-medium rounded-lg transition-colors"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
