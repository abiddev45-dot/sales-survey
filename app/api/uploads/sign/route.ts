import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { getAuthUser, unauthorized, forbidden } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getAuthUser(req);
  if (!user) return unauthorized();
  if (user.role !== "FIELD") return forbidden();

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: "Cloudinary is not configured on the server" },
      { status: 500 },
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `survey_audio/${user.id}_${timestamp}`;

  // Only the params that the browser sends in the upload form get signed.
  // Do NOT include resource_type, file, api_key or cloud_name.
  const paramsToSign: Record<string, string | number> = {
    public_id: publicId,
    timestamp,
  };

  const signature = createHash("sha1")
    .update(
      Object.keys(paramsToSign)
        .sort()
        .map((k) => `${k}=${paramsToSign[k]}`)
        .join("&") + apiSecret,
    )
    .digest("hex");

  return NextResponse.json({
    cloudName,
    apiKey,
    timestamp,
    publicId,
    signature,
    resourceType: "video",
  });
}
