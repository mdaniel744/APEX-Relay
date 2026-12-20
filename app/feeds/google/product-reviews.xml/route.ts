import { reviewFeedResponse } from "../../../../lib/review-feed";
import { snapshot } from "../../../../lib/storage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return reviewFeedResponse(request, snapshot);
}
