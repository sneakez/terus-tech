"use client";

import { useRef, useState } from "react";
import type { Action, FormResult } from "../lib/forms";

export function useFormSubmission() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const submitting = useRef(false);

  async function submit(action: Action, input: object) {
    if (submitting.current) return null;
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/forms/" + action, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      });
      const result: FormResult = await response.json();
      setError(!response.ok);
      setMessage(result.message);
      return response.ok ? result : null;
    } catch {
      setError(true);
      setMessage("Chưa gửi được yêu cầu. Vui lòng thử lại.");
      return null;
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  return { busy, message, error, submit };
}
