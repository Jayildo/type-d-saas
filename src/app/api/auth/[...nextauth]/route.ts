import { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";
import { checkRateLimitStrict, authLimiter } from "@/lib/rateLimit";

const { GET, POST: originalPost } = handlers;

async function POST(request: NextRequest) {
  const rateLimitResponse = await checkRateLimitStrict(request, authLimiter);
  if (rateLimitResponse) return rateLimitResponse;
  return originalPost(request);
}

export { GET, POST };
