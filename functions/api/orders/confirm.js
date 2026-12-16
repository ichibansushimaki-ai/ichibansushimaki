function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}

function error(message, status = 400) {
  return json({ error: message }, status);
}

async function hashToken(token) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  );
  return Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}

function safeEqual(a, b) {
  a = String(a || "");
  b = String(b || "");
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function ensureTables(env) {
  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS order_confirmations (
      order_id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      confirmed_at TEXT
    )
  `).run();

  await env.DB.prepare(`
    CREATE TABLE IF NOT EXISTS print_jobs (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      lease_until TEXT,
      next_attempt_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run();
}

async function getConfirmation(env, tokenHash) {
  return env.DB.prepare(`
    SELECT c.order_id, c.expires_at, c.confirmed_at,
           o.created_at, o.fulfillment_method, o.payment_method,
           o.address, o.reference, o.items_json, o.subtotal, o.status
    FROM order_confirmations c
    JOIN orders o ON o.id = c.order_id
    WHERE c.token_hash = ?
  `).bind(tokenHash).first();
}

export async function onRequestGet({ request, env }) {
  try {
    const token = new URL(request.url).searchParams.get("token") || "";
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return error("El enlace de confirmación no es válido.", 400);
    }

    await ensureTables(env);
    const record = await getConfirmation(env, await hashToken(token));

    if (!record) return error("No encontramos este pedido o el enlace ya no existe.", 404);
    if (record.confirmed_at || record.status !== "pendiente") {
      return json({ success: true, already_confirmed: true, status: record.status });
    }
    if (new Date(record.expires_at.replace(" ", "T") + "Z").getTime() <= Date.now()) {
      return error("El enlace de confirmación venció. Solicita al cliente que envíe nuevamente su pedido.", 410);
    }

    let items = [];
    try { items = JSON.parse(record.items_json || "[]"); } catch {}

    return json({
      success: true,
      order: {
        id: record.order_id,
        created_at: record.created_at,
        fulfillment_method: record.fulfillment_method,
        payment_method: record.payment_method,
        address: record.address,
        reference: record.reference,
        subtotal: record.subtotal,
        items
      }
    });
  } catch {
    return error("No se pudo consultar el pedido.", 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const token = String(body.token || "");
    const pin = String(body.pin || "");

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return error("El enlace de confirmación no es válido.", 400);
    }
    if (!env.ADMIN_PASSWORD || !safeEqual(pin, env.ADMIN_PASSWORD)) {
      return error("Clave de administración incorrecta.", 401);
    }

    await ensureTables(env);
    const tokenHash = await hashToken(token);
    const record = await getConfirmation(env, tokenHash);

    if (!record) return error("No encontramos este pedido.", 404);
    if (record.confirmed_at || record.status !== "pendiente") {
      return json({ success: true, already_confirmed: true, message: "Este pedido ya fue confirmado." });
    }
    if (new Date(record.expires_at.replace(" ", "T") + "Z").getTime() <= Date.now()) {
      return error("El enlace de confirmación venció.", 410);
    }

    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS print_jobs (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'pending',
        attempts INTEGER NOT NULL DEFAULT 0,
        lease_until TEXT,
        next_attempt_at TEXT NOT NULL DEFAULT (datetime('now')),
        last_error TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();

    const jobId = crypto.randomUUID();
    const results = await env.DB.batch([
      env.DB.prepare(`
        UPDATE order_confirmations
        SET confirmed_at = datetime('now')
        WHERE order_id = ?
          AND token_hash = ?
          AND confirmed_at IS NULL
          AND expires_at > datetime('now')
      `).bind(record.order_id, tokenHash),

      env.DB.prepare(`
        UPDATE orders
        SET status = 'confirmado', updated_at = datetime('now')
        WHERE id = ? AND status = 'pendiente'
      `).bind(record.order_id),

      env.DB.prepare(`
        INSERT OR IGNORE INTO print_jobs (id, order_id, status)
        SELECT ?, o.id, 'pending'
        FROM orders o
        JOIN order_confirmations c ON c.order_id = o.id
        WHERE o.id = ?
          AND o.status = 'confirmado'
          AND c.token_hash = ?
          AND c.confirmed_at IS NOT NULL
      `).bind(jobId, record.order_id, tokenHash)
    ]);

    const changes = Number(results?.[0]?.meta?.changes || 0);
    if (!changes) {
      return error("Este pedido ya fue confirmado o el enlace venció.", 409);
    }

    return json({
      success: true,
      message: "Pedido confirmado. La comanda fue enviada a la cola de impresión."
    });
  } catch {
    return error("No se pudo confirmar el pedido. Inténtalo nuevamente.", 500);
  }
}
