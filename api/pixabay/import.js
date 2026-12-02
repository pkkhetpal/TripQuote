export async function POST() {
  return Response.json({
    error: "Pixabay photos are previews only. To keep a photo in TripQuote, manually upload it to the country folder in Data Bank.",
  }, { status: 410, headers: { "Cache-Control": "no-store" } });
}

