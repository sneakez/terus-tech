import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminConsole } from "../../../features/admin/console";
import { screens, type Filters, type Screen } from "../../../features/admin/model";
import { cmsAdminUrl } from "../../../services/cms";
import "../../../styles/admin.css";

export const metadata: Metadata = { title: "Quản trị cửa hàng", robots: { index: false, follow: false } };

export default async function AdminPage({ params, searchParams }: {
  params: Promise<{ section?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [route, query] = await Promise.all([params, searchParams]);
  const section = route.section ?? [];
  const requested = section[0] ?? "overview";
  if (section.length > 1 || requested !== "login" && !Object.hasOwn(screens, requested)) notFound();
  const filters: Filters = {};
  for (const key of ["q", "status", "order", "branch"] as const) {
    if (typeof query[key] === "string") filters[key] = query[key].slice(0, 120);
  }
  return <AdminConsole screen={requested === "login" ? "overview" : requested as Screen} filters={filters} loginRoute={requested === "login"} cms={cmsAdminUrl()} />;
}
