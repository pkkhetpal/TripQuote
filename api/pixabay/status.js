export async function GET() {
  const configured = Boolean(process.env.PIXABAY_API_KEY);
  const imageStorageConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  return Response.json({
    provider: "Pixabay",
    configured,
    imageStorageConfigured,
  }, {
    headers: { "Cache-Control": "no-store" },
  });
}
