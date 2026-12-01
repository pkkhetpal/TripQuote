import { put } from "@vercel/blob";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export async function POST(request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json({ error: "Cloud photo storage is not configured." }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid image upload." }, { status: 400 });
  }

  const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ""));
  if (!match) {
    return Response.json({ error: "Upload a JPEG, PNG, or WebP image." }, { status: 415 });
  }
  if (match[2].length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8) {
    return Response.json({ error: "Image is too large. Choose a smaller photo." }, { status: 413 });
  }

  try {
    const bytes = Buffer.from(match[2], "base64");
    if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) {
      return Response.json({ error: "Image is empty or too large. Choose a smaller photo." }, { status: 413 });
    }

    const extension = match[1] === "jpeg" ? "jpg" : match[1];
    const blob = await put(`tripquote/uploads/${crypto.randomUUID()}.${extension}`, bytes, {
      access: "public",
      contentType: `image/${match[1]}`,
      addRandomSuffix: false,
    });

    return Response.json({ src: blob.url }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Image could not be saved to TripQuote photo storage." }, { status: 502 });
  }
}

