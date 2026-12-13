import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { ACCEPTED_MEDIA_TYPES, getMediaUploadPrefix, MAX_UPLOAD_BYTES } from "@/lib/media-store";
import { getReadOnlyReason } from "@/lib/runtime-environment";

const UNAUTHORIZED = "Unauthorized";
const INVALID_LOCATION = "Invalid upload location";

/** Errors we raise ourselves and can show; anything else is logged, not echoed. */
class UploadRejectedError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function POST(request: Request) {
  const token = process.env.MEDIA_BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    return NextResponse.json({ error: "Media storage is not configured" }, { status: 503 });
  }
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Invalid upload request" }, { status: 400 });
  }

  try {
    const response = await handleUpload({
      request,
      body,
      token,
      onBeforeGenerateToken: async (pathname) => {
        const session = await auth();
        if (!session?.user) throw new UploadRejectedError(UNAUTHORIZED, 401);
        const readOnlyReason = getReadOnlyReason();
        if (readOnlyReason) {
          throw new UploadRejectedError(readOnlyReason.replace(/\.$/, ""), 400);
        }

        const allowedPrefixes = [getMediaUploadPrefix("shows"), getMediaUploadPrefix("merch")];
        const matchedPrefix = allowedPrefixes.find((prefix) => pathname.startsWith(prefix));
        const fileName = matchedPrefix ? pathname.slice(matchedPrefix.length) : "";
        if (
          !matchedPrefix ||
          !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-[a-z0-9._-]+$/i.test(
            fileName,
          )
        ) {
          throw new UploadRejectedError(INVALID_LOCATION, 400);
        }

        return {
          allowedContentTypes: [...ACCEPTED_MEDIA_TYPES],
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: true,
          allowOverwrite: false,
          cacheControlMaxAge: 31_536_000,
        };
      },
      onUploadCompleted: async () => undefined,
    });

    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof UploadRejectedError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[Upload] Upload request failed", error);
    return NextResponse.json({ error: "Upload request failed" }, { status: 400 });
  }
}
