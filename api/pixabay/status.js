export async function GET() {
  const configured = Boolean(process.env.PIXABAY_API_KEY);
  const imageStorageConfigured = Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_REGION && process.env.TRIPQUOTE_IMAGE_BUCKET);

  return Response.json({
    provider: "Pixabay",
    configured,
    imageStorageConfigured,
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}

