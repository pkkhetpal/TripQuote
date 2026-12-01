import { createHash } from "node:crypto";
import { put } from "@vercel/blob";

const ALLOWED_HOSTS = new Set(["pixabay.com", "cdn.pixabay.com"]);
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request) {
  if (!process.env.PIXABAY_API_KEY) {
    return Response.json({ error: "Pixabay is not configured for this deployment." }, { status: 503 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json({ error: "Image storage is not connected for this deployment." }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid photo selection." }, { status: 400 });
  }

  const id = String(body.id || "");
  let imageUrl;
  try {
    imageUrl = new URL(String(body.imageUrl || ""));
  } catch {
    return Response.json({ error: "Invalid Pixabay photo URL." }, { status: 400 });
  }

  if (!/^\d{3,20}$/.test(id) || imageUrl.protocol !== "https:" || !ALLOWED_HOSTS.has(imageUrl.hostname)) {
    return Response.json({ error: "The selected photo is not a valid Pixabay result." }, { status: 400 });
  }

  try {
    const upstream = await fetch(imageUrl, { signal: AbortSignal.timeout(20000) });
    if (!upstream.ok) {
      return Response.json({ error: "Pixabay photo could not be downloaded. Search again and choose another result." }, { status: 502 });
    }

    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].toLowerCase();
    if (!ALLOWED_TYPES.has(contentType)) {
      return Response.json({ error: "Pixabay returned an unsupported photo format." }, { status: 415 });
    }

    const declaredSize = Number(upstream.headers.get("content-length") || 0);
    if (declaredSize > MAX_IMAGE_BYTES) {
      return Response.json({ error: "The selected photo is too large to save." }, { status: 413 });
    }

    const bytes = Buffer.from(await upstream.arrayBuffer());
    if (bytes.length > MAX_IMAGE_BYTES) {
      return Response.json({ error: "The selected photo is too large to save." }, { status: 413 });
    }

    const extension = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const blob = await put(`tripquote/photos/${id}-${digest}.${extension}`, bytes, {
      access: "public",
      addRandomSuffix: true,
      contentType,
    });

    return Response.json({
      src: blob.url,
      id,
      user: String(body.user || ""),
      source: String(body.pageURL || "https://pixabay.com/"),
      tags: String(body.tags || ""),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The photo could not be saved to TripQuote image storage." }, { status: 502 });
  }
}
