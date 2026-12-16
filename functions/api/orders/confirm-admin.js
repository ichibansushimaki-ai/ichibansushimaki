function authorized(request, env) {
  const header = request.headers.get("Authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  return !!env.ADMIN_TOKEN && !!supplied && supplied === env.ADMIN_TOKEN;
}

function jsonError(message, status = 400) {
  return Response.json({ error: message }, { status });
}

export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) {
    return jsonError("No autorizado", 401);
  }

  try {
    const body = await request.json();
    const id = String(body.id || "");
    const deliveryFee = Number(body.delivery_fee);

    if (!id) return jsonError("Falta el identificador del pedido.");
    if (!Number.isSafeInteger(deliveryFee) || deliveryFee < 0) {
      return jsonError("El costo de delivery no es válido.");
    }

    const order = await env.DB.prepare(`
      SELECT id, status, fulfillment_method, subtotal
      FROM orders
      WHERE id = ?
    `).bind(id).first();

    if (!order) return jsonError("Pedido no encontrado.", 404);
    if (order.status !== "pendiente") {
      return jsonError("El pedido ya fue confirmado o dejó de estar pendiente.", 409);
    }
    if (order.fulfillment_method === "pickup" && deliveryFee !== 0) {
      return jsonError("El retiro en local no tiene costo de delivery.");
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

    const total = order.subtotal + deliveryFee;
    const updated = await env.DB.prepare(`
      UPDATE orders
      SET status = 'confirmado',
          delivery_fee = ?,
          total = ?,
          updated_at = datetime('now')
      WHERE id = ? AND status = 'pendiente'
      RETURNING id
    `).bind(deliveryFee, total, id).first();

    if (!updated) {
      return jsonError("El pedido ya fue confirmado por otra sesión.", 409);
    }

    await env.DB.prepare(`
      INSERT OR IGNORE INTO print_jobs (id, order_id, status)
      VALUES (?, ?, 'pending')
    `).bind(crypto.randomUUID(), id).run();

    return Response.json({
      success: true,
      message: "Pedido confirmado y enviado a impresión."
    });
  } catch {
    return jsonError("No se pudo confirmar el pedido.", 500);
  }
}
