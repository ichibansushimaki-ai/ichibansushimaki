
async function authorized(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.replace("Bearer ", "");

  return !!token && token === env.ADMIN_TOKEN;
}

function jsonError(message, status = 400) {
  return Response.json({ error: message }, { status });
}

function cleanConfig(config) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return {};
  }

  const serialized = JSON.stringify(config);

  if (serialized.length > 12000) {
    throw new Error("Las opciones del pedido son demasiado extensas.");
  }

  return JSON.parse(serialized);
}

function parseObject(value) {
  try {
    const parsed = typeof value === "string"
      ? JSON.parse(value || "{}")
      : value;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    return parsed;
  } catch {
    return {};
  }
}
function getChileWeekday() {
  const day = new Intl.DateTimeFormat("es-CL", {
    timeZone: "America/Santiago",
    weekday: "long"
  }).format(new Date());

  return day.charAt(0).toLocaleUpperCase("es-CL") + day.slice(1);
}

export async function onRequestGet({ request, env }) {
  if (!await authorized(request, env)) {
    return new Response("No autorizado", { status: 401 });
  }

  try {
    const url = new URL(request.url);
    const start = url.searchParams.get("start");
    const end = url.searchParams.get("end");

    let query = `
      SELECT *
      FROM orders
    `;

    let statement;

    if (start && end) {
      query += `
        WHERE datetime(created_at) >= datetime(?)
          AND datetime(created_at) < datetime(?)
      `;

      query += " ORDER BY created_at DESC";

      statement = env.DB.prepare(query).bind(start, end);

    } else {
      query += " ORDER BY created_at DESC";
      statement = env.DB.prepare(query);
    }

    const { results } = await statement.all();

    return Response.json(results.map(order => ({
      ...order,
      items: JSON.parse(order.items_json || "[]")
    })));

  } catch (error) {
    return jsonError("No se pudieron consultar los pedidos.", 500);
  }
}


export async function onRequestPost({ request, env }) {
  try {
    const rawBody = await request.text();

    if (rawBody.length > 50000) {
      return jsonError("El pedido es demasiado extenso.");
    }

    const body = JSON.parse(rawBody);
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS store_operation (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      hours_enabled INTEGER NOT NULL DEFAULT 1,
      manual_closed INTEGER NOT NULL DEFAULT 0,
      closed_message TEXT NOT NULL DEFAULT 'En estos momentos tenemos cerrado. Pronto volveremos a nuestro horario habitual.'
    )`).run();
    const operation = await env.DB.prepare("SELECT hours_enabled, manual_closed, closed_message FROM store_operation WHERE id = 1").first();
    if (operation?.manual_closed === 1) {
      return jsonError(operation.closed_message || "La tienda se encuentra cerrada temporalmente.", 403);
    }
    if (operation?.hours_enabled !== 0) {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Santiago",
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).formatToParts(new Date());
      const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
      const day = values.weekday;
      const minutes = Number(values.hour) * 60 + Number(values.minute);
      const closing = day === "Fri" || day === "Sat" ? 1440 : 1380;
      if (!["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].includes(day) || minutes < 780 || minutes >= closing) {
        return jsonError("Recuerda nuestro horarios de atención Lunes a jueves de 13:00 a 23:00 y viernes y sábado de 13:00 a 00:00 te esperamos", 403);
      }
    }

    if (!Array.isArray(body.items) ||
        body.items.length === 0 ||
        body.items.length > 30) {
      return jsonError("El pedido no contiene productos válidos.");
    }

    if (!["delivery", "pickup"].includes(body.fulfillment_method)) {
      return jsonError("Modalidad de entrega no válida.");
    }
if (!["debit_credit", "cash", "transfer"].includes(body.payment_method)) {
  return jsonError("Selecciona un método de pago válido.");
}
    if (
      body.fulfillment_method === "delivery" &&
      (!body.address || !String(body.address).trim())
    ) {
      return jsonError("La dirección es obligatoria para delivery.");
    }

    const address = body.address
      ? String(body.address).trim().slice(0, 500)
      : null;

    const reference = body.reference
      ? String(body.reference).trim().slice(0, 500)
      : null;

const settingsRow = await env.DB.prepare(`
  SELECT gohan_config, weekly_promos
  FROM store_settings
  WHERE id = 1
`).first();

const gohanSettings = parseObject(settingsRow?.gohan_config);
let weeklyPromos = [];

try {
  const parsedPromos = typeof settingsRow?.weekly_promos === "string"
    ? JSON.parse(settingsRow.weekly_promos || "[]")
    : settingsRow?.weekly_promos;

  weeklyPromos = Array.isArray(parsedPromos)
    ? parsedPromos
    : [];
} catch {
  weeklyPromos = [];
}

    const activeVegetables = (gohanSettings.vegetables || [])
      .filter(item => item && item.active && item.name)
      .map(item => String(item.name));

    const activeProteins = (gohanSettings.proteins || [])
      .filter(item => item && item.active && item.name)
      .map(item => ({
        name: String(item.name),
        surcharge: Number(item.surcharge) || 0
      }));

    let subtotal = 0;
    const validatedItems = [];

    for (const item of body.items) {
            const config = cleanConfig(item.config);

      const isWeeklyPromo = item.product_type === "weekly_promo";

      let weeklyPromo = null;

      if (isWeeklyPromo) {
        weeklyPromo = weeklyPromos.find(
          promo => String(promo.id) === String(config.weeklyPromo?.promoId)
        );

              const today = new Intl.DateTimeFormat("es-CL", {
          timeZone: "America/Santiago",
          weekday: "long"
        }).format(new Date());

        const todayName =
          today.charAt(0).toUpperCase() + today.slice(1);

        if (
          !weeklyPromo ||
          weeklyPromo.active === false ||
          weeklyPromo.day !== todayName
        ) {
          return jsonError(
            "La promoción semanal ya no está disponible hoy."
          );
        }
      }
      if (!item.id) {
        return jsonError("Falta el identificador de un producto.");
      }

      const quantity = Number(item.quantity);

      if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) {
        return jsonError("Cantidad de producto no válida.");
      }

      const product = isWeeklyPromo
        ? {
            id: String(item.id),
            name: weeklyPromo.name,
            price: Number(weeklyPromo.price),
            available: 1,
            product_type: "weekly_promo",
            options: "{}"
          }
        : await env.DB.prepare(`
            SELECT id, name, price, available, product_type, options
            FROM products
            WHERE id = ?
          `).bind(String(item.id)).first();

      if (!product) {
        return jsonError("Uno de los productos ya no existe.");
      }

      let price = Number(product.price);
            let weeklySurcharge = 0;

      if (isWeeklyPromo) {
        const weeklyConfig = config.weeklyPromo;
        const components = weeklyPromo.components || {};

        if (!weeklyConfig || typeof weeklyConfig !== "object") {
          return jsonError("La personalización de la promoción no es válida.");
        }
        if (weeklyConfig.offerType !== weeklyPromo.offer_type) {
          return jsonError("El tipo de promoción no coincide con la configuración.");
        }
        const selectedVegetables = Array.isArray(weeklyConfig.vegetables)
          ? weeklyConfig.vegetables
          : [];

        if (weeklyPromo.offer_type === "handroll_combo") {
          const allowedProteins = components.handroll_proteins || [];
          const allowedVegetables = components.handroll_vegetables || [];

          if (
            weeklyConfig.protein &&
            !allowedProteins.includes(weeklyConfig.protein)
          ) {
            return jsonError("La proteína del handroll no está disponible.");
          }

          if (selectedVegetables.length > 1) {
            return jsonError("El handroll permite elegir un solo vegetal.");
          }

          if (selectedVegetables.some(v => !allowedVegetables.includes(v))) {
            return jsonError("Un vegetal del handroll no está disponible.");
          }
                    if (
            weeklyConfig.cheese === true &&
            components.handroll_cheese !== true
          ) {
            return jsonError("El queso crema no está disponible para este handroll.");
          }
        }

        if (weeklyPromo.offer_type === "sushi_burger_combo") {
          const allowedProteins = components.burger_proteins || [];
          const allowedVegetables = components.burger_vegetables || [];

          if (
            weeklyConfig.protein &&
            !allowedProteins.includes(weeklyConfig.protein)
          ) {
            return jsonError("La proteína de la Sushi Burger no está disponible.");
          }

          if (selectedVegetables.length > 2) {
            return jsonError("La Sushi Burger permite máximo 2 vegetales.");
          }

          if (selectedVegetables.some(v => !allowedVegetables.includes(v))) {
            return jsonError("Un vegetal de la Sushi Burger no está disponible.");
          }
                    if (
            weeklyConfig.cheese === true &&
            components.burger_cheese !== true
          ) {
            return jsonError("El queso crema no está disponible para esta Sushi Burger.");
          }

          if (weeklyConfig.protein === "Camarón") {
            weeklySurcharge = Number(components.burger_shrimp_extra) || 0;

            if (
              !Number.isSafeInteger(weeklySurcharge) ||
              weeklySurcharge < 0
            ) {
              return jsonError("El recargo de camarón no es válido.");
            }
          }
        }
      }
      price += weeklySurcharge;

      if (!Number.isSafeInteger(price) || price < 0) {
        return jsonError("Precio de producto no válido.", 500);
      }

const productOptions = parseObject(product.options);

const isGohan = product.product_type === "dish" &&
  productOptions.gohan_customizable === true;


      let gohanSurcharge = 0;

      if (isGohan) {
        if (
          !config.gohan ||
          typeof config.gohan !== "object" ||
          Array.isArray(config.gohan)
        ) {
          return jsonError("Debes completar la personalización del Gohan.");
        }

        const gohan = config.gohan;

        if (typeof gohan.creamCheese !== "boolean") {
          return jsonError("La selección de queso crema no es válida.");
        }

        if (typeof gohan.noVegetables !== "boolean") {
          return jsonError("La selección de vegetales no es válida.");
        }

        if (!Array.isArray(gohan.vegetables)) {
          return jsonError("La selección de vegetales no es válida.");
        }

        if (gohan.vegetables.length > 3) {
          return jsonError("Puedes elegir un máximo de 3 vegetales.");
        }

        const selectedVegetables = gohan.vegetables.map(String);

        if (new Set(selectedVegetables).size !== selectedVegetables.length) {
          return jsonError("No puedes repetir vegetales.");
        }

        if (
          gohan.noVegetables &&
          selectedVegetables.length > 0
        ) {
          return jsonError("No puedes combinar Sin vegetal con otros vegetales.");
        }

        for (const vegetable of selectedVegetables) {
          if (!activeVegetables.includes(vegetable)) {
            return jsonError(`El vegetal ${vegetable} ya no está disponible.`);
          }
        }

        const proteinName = String(gohan.protein || "");

        if (proteinName) {
          const selectedProtein = activeProteins.find(
            protein => protein.name === proteinName
          );

          if (!selectedProtein) {
            return jsonError("La proteína seleccionada ya no está disponible.");
          }

          if (
            !Number.isSafeInteger(selectedProtein.surcharge) ||
            selectedProtein.surcharge < 0
          ) {
            return jsonError("El recargo de la proteína no es válido.", 500);
          }

          gohanSurcharge = selectedProtein.surcharge;
        }

        config.gohan = {
          creamCheese: gohan.creamCheese,
          vegetables: selectedVegetables,
          noVegetables: gohan.noVegetables,
          protein: proteinName,
          proteinSurcharge: gohanSurcharge
        };

      } else if (config.gohan !== undefined) {
        return jsonError("La personalización Gohan no corresponde a este producto.");
      }

      let paidSaucesTotal = 0;
      const validatedPaidSauces = [];

      if (config.paidSauces !== undefined &&
          !Array.isArray(config.paidSauces)) {
        return jsonError("Las salsas adicionales no son válidas.");
      }

      for (const sauce of config.paidSauces || []) {
        const sauceQuantity = Number(sauce.quantity);

        if (
          !sauce.id ||
          !Number.isSafeInteger(sauceQuantity) ||
          sauceQuantity < 1 ||
          sauceQuantity > 50
        ) {
          return jsonError("Cantidad de salsa adicional no válida.");
        }

        const sauceProduct = await env.DB.prepare(`
          SELECT id, name, price, available, product_type
          FROM products
          WHERE id = ?
        `).bind(String(sauce.id)).first();

        if (
          !sauceProduct ||
          Number(sauceProduct.available) !== 1 ||
          sauceProduct.product_type !== "sauce"
        ) {
          return jsonError("Una salsa adicional no está disponible.");
        }

        const saucePrice = Number(sauceProduct.price);

        if (!Number.isSafeInteger(saucePrice) || saucePrice < 0) {
          return jsonError("Precio de salsa no válido.", 500);
        }

        const sauceTotal = saucePrice * sauceQuantity;

        paidSaucesTotal += sauceTotal;

        validatedPaidSauces.push({
          id: sauceProduct.id,
          name: sauceProduct.name,
          unit_price: saucePrice,
          quantity: sauceQuantity,
          total: sauceTotal
        });
      }

const productTotal = price * quantity;
const proteinTotal = gohanSurcharge * quantity;
const lineTotal = productTotal + proteinTotal + paidSaucesTotal;

      if (
        !Number.isSafeInteger(productTotal) ||
        !Number.isSafeInteger(proteinTotal) ||
        !Number.isSafeInteger(lineTotal)
      ) {
        return jsonError("El total del producto no es válido.");
      }

      subtotal += lineTotal;

      if (!Number.isSafeInteger(subtotal)) {
        return jsonError("El total del pedido no es válido.");
      }

      validatedItems.push({
        id: product.id,
        name: product.name,
        unit_price: price,
        quantity,
        product_type: product.product_type,
        config,
        paid_sauces: validatedPaidSauces,
        line_total: lineTotal
      });
    }

    const requestedChopsticks = Number(body.chopsticks ?? 0);
    if (!Number.isSafeInteger(requestedChopsticks) || requestedChopsticks < 0 || requestedChopsticks > 6) {
      return jsonError("La cantidad de palitos solicitada no es válida.");
    }
    if (validatedItems.length) {
      validatedItems[0].config = {
        ...validatedItems[0].config,
        requestedChopsticks
      };
    }

    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS order_confirmations (
        order_id TEXT PRIMARY KEY,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        confirmed_at TEXT
      )
    `).run();

    const id = crypto.randomUUID();
    const tokenBytes = new Uint8Array(32);
    crypto.getRandomValues(tokenBytes);
    const confirmationToken = Array.from(tokenBytes, byte => byte.toString(16).padStart(2, "0")).join("");
    const tokenDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(confirmationToken));
    const tokenHash = Array.from(new Uint8Array(tokenDigest), byte => byte.toString(16).padStart(2, "0")).join("");

    const orderInsert = env.DB.prepare(`
      INSERT INTO orders (
        id, fulfillment_method, payment_method, address, reference,
        items_json, subtotal, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente')
    `).bind(
      id,
      body.fulfillment_method,
      body.payment_method,
      address,
      reference,
      JSON.stringify(validatedItems),
      subtotal
    );
    const confirmationInsert = env.DB.prepare(`
      INSERT INTO order_confirmations (order_id, token_hash, expires_at)
      VALUES (?, ?, datetime('now', '+24 hours'))
    `).bind(id, tokenHash);

    await env.DB.batch([orderInsert, confirmationInsert]);
    const confirmationUrl = new URL(`/confirmar-pedido.html?token=${confirmationToken}`, request.url).toString();

    return Response.json({
      success: true,
      id,
      subtotal,
      confirmation_url: confirmationUrl,
      message: "Pedido registrado. Pendiente de confirmación de la tienda."
    });

  } catch (error) {
    return jsonError(
      "No se pudo registrar el pedido.",
      500
    );
  }
}

export async function onRequestPatch({ request, env }) {
  if (!await authorized(request, env)) {
    return new Response("No autorizado", { status: 401 });
  }

  try {
    const body = await request.json();

    const allowedStatuses = [
      "pendiente",
      "confirmado",
      "preparando",
      "listo",
      "entregado",
      "cancelado"
    ];

    if (!body.id || !allowedStatuses.includes(body.status)) {
      return jsonError("Pedido o estado no válido.");
    }

    const order = await env.DB.prepare(`
      SELECT id, fulfillment_method, subtotal, delivery_fee
      FROM orders
      WHERE id = ?
    `).bind(body.id).first();

    if (!order) {
      return jsonError("Pedido no encontrado.", 404);
    }

    let deliveryFee = body.delivery_fee === undefined
      ? order.delivery_fee
      : Number(body.delivery_fee);

    if (order.fulfillment_method === "pickup") {
      if (deliveryFee !== null && deliveryFee !== 0) {
        return jsonError("El retiro en local no tiene costo de delivery.");
      }

      deliveryFee = 0;
    }

    if (
      deliveryFee !== null &&
      (!Number.isSafeInteger(deliveryFee) || deliveryFee < 0)
    ) {
      return jsonError("Costo de delivery no válido.");
    }

    if (
      order.fulfillment_method === "delivery" &&
      body.status !== "pendiente" &&
      body.status !== "cancelado" &&
      deliveryFee === null
    ) {
      return jsonError(
        "Debes registrar el costo de delivery antes de confirmar el pedido."
      );
    }

    const total = body.status === "cancelado"
      ? null
      : deliveryFee === null
        ? null
        : order.subtotal + deliveryFee;

    await env.DB.prepare(`
      UPDATE orders
      SET status = ?,
          delivery_fee = ?,
          total = ?,
          updated_at = datetime('now')
      WHERE id = ?
    `).bind(
      body.status,
      deliveryFee,
      total,
      body.id
    ).run();

    return Response.json({
      success: true,
      message: "Pedido actualizado correctamente."
    });

  } catch (error) {
    return jsonError("No se pudo actualizar el pedido.", 500);
  }
}
