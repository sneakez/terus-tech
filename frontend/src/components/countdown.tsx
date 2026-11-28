"use client";

import { useEffect, useState } from "react";

function useCountdown(duration: number, endsAt?: string) {
  const [seconds, setSeconds] = useState(endsAt ? 0 : duration);
  useEffect(() => {
    const finish = endsAt ? Date.parse(endsAt) : Date.now() + duration * 1000;
    if (!Number.isFinite(finish)) return;
    const update = () => {
      const remaining = Math.max(0, Math.ceil((finish - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) clearInterval(timer);
    };
    const timer = setInterval(update, 1000);
    update();
    return () => clearInterval(timer);
  }, [duration, endsAt]);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
}

export function SaleCountdown({ endsAt }: { endsAt?: string }) {
  const values = useCountdown(7199, endsAt);
  return <div className="timer" role="timer" aria-label="Thời gian còn lại của ưu đãi">
    {["GIỜ", "PHÚT", "GIÂY"].map((label, index) => <div key={label} className="timer-segment"><strong>{values[index]}</strong><small>{label}</small></div>)}
  </div>;
}
