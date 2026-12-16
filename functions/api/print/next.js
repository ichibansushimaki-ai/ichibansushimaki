function authorizedPrinter(request, env) {
  const expected = env.PRINT_TOKEN;
  const header = request.headers.get("Authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  return !!expected && !!supplied && supplied === expected;
}

function unauthorized() {
  return Response.json({ error: "No autorizado" }, { status: 401 });
}

export async function onRequestGet({ request, env }) {
  if (!authorizedPrinter(request, env)) return unauthorized();

  try {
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

    const claimed = await env.DB.prepare(`
      UPDATE print_jobs
      SET status = 'processing',
          attempts = attempts + 1,
          lease_until = datetime('now', '+3 minutes'),
          updated_at = datetime('now')
      WHERE id = (
        SELECT id
        FROM print_jobs
        WHERE (
          (
            status = 'pending'
            AND next_attempt_at <= datetime('now')
          ) OR (
            status = 'processing'
            AND lease_until < datetime('now')
          )
        )
        AND EXISTS (
          SELECT 1
          FROM orders
          WHERE orders.id = print_jobs.order_id
            AND orders.status = 'confirmado'
        )
        ORDER BY created_at ASC
        LIMIT 1
      )
      RETURNING id, order_id, attempts
    `).first();

    if (!claimed) return Response.json({ job: null });

    const order = await env.DB.prepare(`
      SELECT id, created_at, fulfillment_method, payment_method,
             address, reference, items_json, subtotal, delivery_fee,
             total, status
      FROM orders
      WHERE id = ?
    `).bind(claimed.order_id).first();

    if (!order) {
      await env.DB.prepare(`
        UPDATE print_jobs
        SET status = 'failed', last_error = 'Pedido asociado no encontrado',
            lease_until = NULL, updated_at = datetime('now')
        WHERE id = ?
      `).bind(claimed.id).run();
      return Response.json({ error: "Pedido no encontrado" }, { status: 500 });
    }

    return Response.json({
      job: {
        id: claimed.id,
        attempts: claimed.attempts,
        order: {
          ...order,
          items: JSON.parse(order.items_json || "[]")
        }
      }
    });
  } catch {
    return Response.json({ error: "No se pudo consultar la cola de impresión" }, { status: 500 });
  }
}
