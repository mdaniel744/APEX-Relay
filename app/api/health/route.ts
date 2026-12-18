import { snapshot } from "../../../lib/storage";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json({
    ready: !!(await snapshot()).products.length,
    service: "apex-relay",
    version: 3,
  });
}
