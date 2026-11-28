import { proxyCommerce } from "../../../../services/commerce-server";

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyCommerce(request, "admin", (await params).path);
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH };
