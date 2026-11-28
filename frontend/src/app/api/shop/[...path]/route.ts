import { proxyCommerce } from "../../../../services/commerce-server";

async function handle(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyCommerce(request, "shop", (await params).path);
}

export { handle as GET, handle as POST };
