import type { UserInfo } from "@/lib/types";

interface Props {
  user: UserInfo;
  onDisconnect: () => void;
}

export function ConnectionStatus({ user, onDisconnect }: Props) {
  return (
    <div className="bg-slate-800 rounded-lg p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-sm text-emerald-400 font-medium">Connected</span>
        </div>
        <button
          onClick={onDisconnect}
          className="text-xs text-slate-400 hover:text-red-400 transition-colors"
        >
          Disconnect
        </button>
      </div>
      <div className="space-y-1">
        <p className="text-sm text-white">{user.name}</p>
        <p className="text-xs text-slate-400">@{user.leetcodeHandle}</p>
      </div>
    </div>
  );
}
