const PAGE_SIZE = 18;
const MAX_PAGE = 20;

export async function GET(request) {
  const apiKey = process.env.PIXABAY_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "Pixabay is not configured for this deployment." }, { status: 503 });
  }

  const requestUrl = new URL(request.url);
  const query = (requestUrl.searchParams.get("q") || "").trim().slice(0, 100);
  const page = Number.parseInt(requestUrl.searchParams.get("page") || "1", 10);

  if (!query) {
    return Response.json({ error: "Enter a city, hotel, or attraction to search." }, { status: 400 });
  }
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
    return Response.json({ error: `Page must be between 1 and ${MAX_PAGE}.` }, { status: 400 });
  }

  const pixabayUrl = new URL("https://pixabay.com/api/");
  pixabayUrl.searchParams.set("key", apiKey);
  pixabayUrl.searchParams.set("q", query);
  pixabayUrl.searchParams.set("image_type", "photo");
  pixabayUrl.searchParams.set("category", "travel");
  pixabayUrl.searchParams.set("safesearch", "true");
  pixabayUrl.searchParams.set("per_page", String(PAGE_SIZE));
  pixabayUrl.searchParams.set("page", String(page));
  pixabayUrl.searchParams.set("order", "popular");

  try {
    const upstream = await fetch(pixabayUrl, { signal: AbortSignal.timeout(15000) });
    if (!upstream.ok) {
      return Response.json({ error: "Pixabay search could not be completed. Check the API connection in Settings." }, { status: 502 });
    }

    const result = await upstream.json();
    const hits = (result.hits || []).map((hit) => ({
      id: hit.id,
      pageURL: hit.pageURL,
      previewURL: hit.previewURL,
      webformatURL: hit.webformatURL,
      largeImageURL: hit.largeImageURL,
      user: hit.user,
      tags: hit.tags,
      width: hit.webformatWidth,
      height: hit.webformatHeight,
    }));

    return Response.json({
      total: result.total || 0,
      page,
      perPage: PAGE_SIZE,
      hits,
    }, {
      // Pixabay requires API results to be cached for 24 hours.
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600" },
    });
  } catch {
    return Response.json({ error: "Pixabay is temporarily unavailable. Try again shortly." }, { status: 502 });
  }
}
