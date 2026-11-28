import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isAction, successMessages, validateForm } from "../../../../lib/forms";

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!isAction(action)) return NextResponse.json({ message: "Không tìm thấy biểu mẫu." }, { status: 404 });
  let data: unknown;
  try { data = await request.json(); }
  catch { return NextResponse.json({ message: "Dữ liệu biểu mẫu không hợp lệ." }, { status: 400 }); }
  if (!data || typeof data !== "object" || Array.isArray(data)) return NextResponse.json({ message: "Dữ liệu biểu mẫu không hợp lệ." }, { status: 400 });
  const backend = process.env.TERUS_API_URL?.trim();
  const error = validateForm(action, data as Record<string, unknown>, !!backend);
  if (error) return NextResponse.json({ message: error }, { status: 400 });

  if (backend) {
    try {
      const url = new URL("/api/forms/" + action, backend);
      const response = await fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
        cache: "no-store", signal: AbortSignal.timeout(5000),
      });
      if (response.ok || response.status === 400 || response.status === 409) return NextResponse.json(await response.json(), { status: response.status });
    } catch { /* The form displays when the configured backend is unavailable. */ }
    return NextResponse.json({ message: "Máy chủ demo đang gián đoạn. Vui lòng thử lại." }, { status: 503 });
  }

  const prefix = action === "checkout" ? "TT" : action === "support" ? "HT" : "";
  return NextResponse.json({
    message: successMessages[action], mode: "mock", reference: prefix ? prefix + randomUUID().slice(0, 8).toUpperCase() : undefined,
  });
}
