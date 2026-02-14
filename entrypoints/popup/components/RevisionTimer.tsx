import { useState, useEffect } from "react";

interface Props {
  startedAt: number;
  timeLimitMinutes: number;
}

export function RevisionTimer({ startedAt, timeLimitMinutes }: Props) {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    const endTime = startedAt + timeLimitMinutes * 60 * 1000;

    const update = () => {
      const diff = Math.max(0, endTime - Date.now());
      setRemaining(diff);
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [startedAt, timeLimitMinutes]);

  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  const isLow = remaining < 5 * 60 * 1000; // Less than 5 minutes

  return (
    <div
      className={`text-center p-2 rounded-lg ${
        isLow ? "bg-red-500/20" : "bg-slate-900"
      }`}
    >
      <p className="text-xs text-slate-400 mb-0.5">Time Remaining</p>
      <p
        className={`text-2xl font-mono font-bold ${
          isLow ? "text-red-400" : "text-white"
        }`}
      >
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </p>
    </div>
  );
}
