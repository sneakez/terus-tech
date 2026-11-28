"use client";

import type { ComponentProps } from "react";

export const formValues = (form: HTMLFormElement) => Object.fromEntries(Array.from(new FormData(form), ([name, value]) => [name, String(value).trim()]));

export function Feedback({ message, error }: { message: string; error: boolean }) {
  return message ? <p className={`form-message${error ? " form-error" : " form-success"}`} role={error ? "alert" : "status"}>{message}</p> : null;
}

export function Field({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return <label>{label}<input {...props} /></label>;
}
