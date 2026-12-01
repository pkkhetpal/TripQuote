export async function GET() {
  return Response.json({
    pixabayConfigured: Boolean(process.env.PIXABAY_API_KEY),
    imageStorageConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
    neonConfigured: Boolean(process.env.DATABASE_URL),
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}

