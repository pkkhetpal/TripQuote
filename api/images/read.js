import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export async function GET(request) {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION, TRIPQUOTE_IMAGE_BUCKET } = process.env;
  if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY || !AWS_ENDPOINT_URL_S3 || !AWS_REGION || !TRIPQUOTE_IMAGE_BUCKET) {
    return Response.json({ error: "Neon photo storage is not configured." }, { status: 503 });
  }
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!/^countries\/[a-zA-Z0-9_-]{1,60}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key)) {
    return Response.json({ error: "Invalid photo reference." }, { status: 400 });
  }
  try {
    const client = new S3Client({ region: AWS_REGION, endpoint: AWS_ENDPOINT_URL_S3, forcePathStyle: true,
      credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY } });
    const url = await getSignedUrl(client, new GetObjectCommand({ Bucket: TRIPQUOTE_IMAGE_BUCKET, Key: key }), { expiresIn: 900 });
    return Response.redirect(url, 302);
  } catch {
    return Response.json({ error: "Photo could not be loaded from Neon storage." }, { status: 502 });
  }
}

