function authorizedPrinter(request, env) {
  const expected = env.PRINT_TOKEN;
  const header = request.headers.get("Authorization") || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  return !!expected && !!supplied && supplied === expected;
}

export async function onRequestPost({ request, env }) {
  if (!authorizedPrinter(request, env)) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!body.id || !["printed", "retry"].includes(body.result)) {
      return Response.json({ error: "Confirmación no válida" }, { status: 400 });
    }

    const job = await env.DB.prepare(`
      SELECT id, status, attempts
      FROM print_jobs
      WHERE id = ?
    `).bind(String(body.id)).first();

    if (!job) return Response.json({ error: "Comanda no encontrada" }, { status: 404 });
    if (job.status === "printed") return Response.json({ success: true, already_printed: true });
    if (job.status !== "processing") {
      return Response.json({ error: "La comanda no está en proceso" }, { status: 409 });
    }

    if (body.result === "printed") {
      await env.DB.prepare(`
        UPDATE print_jobs
        SET status = 'printed', lease_until = NULL, last_error = NULL,
            updated_at = datetime('now')
        WHERE id = ?
      `).bind(job.id).run();
      return Response.json({ success: true, status: "printed" });
    }

    const message = String(body.error || "No se pudo imprimir").slice(0, 500);
    const delaySeconds = Math.min(300, 15 * Math.max(1, Number(job.attempts) || 1));
    const next = Number(job.attempts) >= 8 ? "failed" : "pending";

    await env.DB.prepare(`
      UPDATE print_jobs
      SET status = ?,
          lease_until = NULL,
          last_error = ?,
          next_attempt_at = datetime('now', ?),
          updated_at = datetime('now')
      WHERE id = ?
    `).bind(next, message, `+${delaySeconds} seconds`, job.id).run();

    return Response.json({ success: true, status: next });
  } catch {
    return Response.json({ error: "No se pudo actualizar la comanda" }, { status: 500 });
  }
}
