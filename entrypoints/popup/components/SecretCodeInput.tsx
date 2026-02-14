import { useState } from "react";

interface Props {
  onConnect: (code: string) => Promise<{ success: boolean; error?: string }>;
}

export function SecretCodeInput({ onConnect }: Props) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError("");

    const result = await onConnect(code.trim());

    if (!result.success) {
      setError(result.error || "Invalid secret code");
    }

    setLoading(false);
  };

  return (
    <div className="space-y-3">
      <div className="bg-slate-800 rounded-lg p-3">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-red-500" />
          <span className="text-sm text-red-400 font-medium">Disconnected</span>
        </div>
        <p className="text-xs text-slate-400">
          Enter your secret code from the dashboard to connect this extension to
          your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-2">
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Enter your secret code"
          className="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          disabled={loading}
        />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={loading || !code.trim()}
          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-700 disabled:text-slate-500 text-white text-sm font-medium rounded-lg transition-colors"
        >
          {loading ? "Connecting..." : "Connect"}
        </button>
      </form>
    </div>
  );
}
