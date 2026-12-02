import { neon } from "@neondatabase/serverless";

const WORKSPACE_ID = "prime-holidays";
const MAX_STATE_BYTES = 3 * 1024 * 1024;
const EMPTY_STATE = {
  tripquoteDataBank: [],
  tripquoteItineraryPlans: [],
  tripquoteQuoteVersions: {},
  tripquoteQuotes: [],
  tripquoteClients: [],
  tripquoteVouchers: [],
  tripquoteSettings: {},
  tripquoteSyncMeta: { updatedAt: {}, tombstones: {} },
};

function rejectCrossOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

function responseError(message, status) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request) {
  if (rejectCrossOrigin(request)) return responseError("Cross-origin access is not allowed.", 403);
  if (!process.env.DATABASE_URL) return responseError("Neon cloud storage is not configured.", 503);

  try {
    const sql = neon(process.env.DATABASE_URL);
    const rows = await sql`SELECT state, version, updated_at FROM tripquote_workspace_state WHERE workspace_id = ${WORKSPACE_ID} LIMIT 1`;
    const row = rows[0];
    return Response.json({
      state: row?.state || EMPTY_STATE,
      version: Number(row?.version || 0),
      updatedAt: row?.updated_at || null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return responseError("Neon is not ready. Apply the TripQuote schema, then try again.", 503);
  }
}

export async function PUT(request) {
  if (rejectCrossOrigin(request)) return responseError("Cross-origin access is not allowed.", 403);
  if (!process.env.DATABASE_URL) return responseError("Neon cloud storage is not configured.", 503);

  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_STATE_BYTES + 100_000) return responseError("Workspace is too large to save. Store photos in cloud image storage first.", 413);

  let body;
  try {
    body = await request.json();
  } catch {
    return responseError("Invalid workspace data.", 400);
  }

  const state = body?.state;
  const expectedVersion = Number(body?.expectedVersion);
  if (!state || typeof state !== "object" || Array.isArray(state) || !Number.isInteger(expectedVersion) || expectedVersion < 0) {
    return responseError("Workspace data or version is invalid.", 400);
  }

  const allowedKeys = new Set(Object.keys(EMPTY_STATE));
  if (Object.keys(state).some((key) => !allowedKeys.has(key))) return responseError("Workspace contains an unsupported data section.", 400);
  for (const key of ["tripquoteDataBank", "tripquoteItineraryPlans", "tripquoteQuotes", "tripquoteClients", "tripquoteVouchers"]) {
    if (state[key] !== undefined && !Array.isArray(state[key])) return responseError("Workspace records are invalid.", 400);
  }
  for (const key of ["tripquoteQuoteVersions", "tripquoteSettings", "tripquoteSyncMeta"]) {
    if (state[key] !== undefined && (!state[key] || typeof state[key] !== "object" || Array.isArray(state[key]))) {
      return responseError("Workspace settings are invalid.", 400);
    }
  }
  const serialized = JSON.stringify({ ...EMPTY_STATE, ...state });
  if (Buffer.byteLength(serialized, "utf8") > MAX_STATE_BYTES) {
    return responseError("Workspace is too large to save. Store photos in cloud image storage first.", 413);
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    let rows;
    if (expectedVersion === 0) {
      rows = await sql`
        INSERT INTO tripquote_workspace_state (workspace_id, version, state, updated_at)
        VALUES (${WORKSPACE_ID}, 1, ${serialized}::jsonb, now())
        ON CONFLICT (workspace_id) DO NOTHING
        RETURNING version
      `;
    } else {
      rows = await sql`
        UPDATE tripquote_workspace_state
        SET state = ${serialized}::jsonb, version = version + 1, updated_at = now()
        WHERE workspace_id = ${WORKSPACE_ID} AND version = ${expectedVersion}
        RETURNING version
      `;
    }

    if (!rows.length) {
      const current = await sql`SELECT version FROM tripquote_workspace_state WHERE workspace_id = ${WORKSPACE_ID} LIMIT 1`;
      return Response.json({ error: "Cloud data changed in another session. Load the cloud copy before saving again.", version: Number(current[0]?.version || 0) }, {
        status: 409,
        headers: { "Cache-Control": "no-store" },
      });
    }

    return Response.json({ saved: true, version: Number(rows[0].version) }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return responseError("Workspace could not be saved. Check the Neon setup and try again.", 503);
  }
}

