export async function GET() {
  return Response.json({
    pixabayConfigured: Boolean(process.env.PIXABAY_API_KEY),
    imageStorageConfigured: Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_ENDPOINT_URL_S3 && process.env.AWS_REGION && process.env.TRIPQUOTE_IMAGE_BUCKET),
    neonConfigured: Boolean(process.env.DATABASE_URL),
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}

