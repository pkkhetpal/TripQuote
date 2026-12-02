import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const types = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

function getStorage() {
  const { AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION, TRIPQUOTE_IMAGE_BUCKET } = process.env;
  if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY || !AWS_ENDPOINT_URL_S3 || !AWS_REGION || !TRIPQUOTE_IMAGE_BUCKET) return null;
  return {
    bucket: TRIPQUOTE_IMAGE_BUCKET,
    client: new S3Client({
      region: AWS_REGION,
      endpoint: AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      credentials: { accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY },
    }),
  };
}

export async function POST(request) {
  const storage = getStorage();
  if (!storage) return Response.json({ error: "Neon photo storage is not configured for this deployment." }, { status: 503 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid image upload." }, { status: 400 }); }

  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ""));
  if (!match) return Response.json({ error: "Upload a JPEG, PNG, or WebP image." }, { status: 415 });
  if (match[2].length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8) return Response.json({ error: "Image is too large. Choose a photo under 3 MB." }, { status: 413 });

  try {
    const bytes = Buffer.from(match[2], "base64");
    if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return Response.json({ error: "Image is empty or larger than 3 MB." }, { status: 413 });
    const country = String(body.country || "Unsorted").normalize("NFKD").replace(/[^a-zA-Z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "Unsorted";
    const extension = match[1] === "jpeg" ? "jpg" : match[1];
    const key = `countries/${country}/${crypto.randomUUID()}.${extension}`;
    await storage.client.send(new PutObjectCommand({
      Bucket: storage.bucket,
      Key: key,
      Body: bytes,
      ContentType: types[match[1]],
      CacheControl: "private, max-age=300",
    }));
    return Response.json({ key, src: `/api/images/read?key=${encodeURIComponent(key)}` }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Image could not be saved to the private Neon photo library." }, { status: 502 });
  }
}

