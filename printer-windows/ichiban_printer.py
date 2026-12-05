import json
import os
import sqlite3
import time
import textwrap
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import requests
import win32print

API_BASE = os.environ.get("ICHIBAN_API_BASE", "https://ichibansushimaki.com").rstrip("/")
PRINT_TOKEN = os.environ.get("ICHIBAN_PRINT_TOKEN", "")
PRINTER_NAME = os.environ.get("ICHIBAN_PRINTER_NAME", "POS 58")
POLL_SECONDS = 5
STATE_DB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ichiban_print_state.sqlite3")
WIDTH = 32
PRINTER_SCRIPT_VERSION = "2.2-SALSAS-ORDENADAS"

if not PRINT_TOKEN:
    raise SystemExit("Falta configurar la variable ICHIBAN_PRINT_TOKEN.")

session = requests.Session()
session.headers.update({"Authorization": f"Bearer {PRINT_TOKEN}", "Content-Type": "application/json"})


def init_state():
    with sqlite3.connect(STATE_DB) as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS printed_jobs (
                job_id TEXT PRIMARY KEY,
                printed_at TEXT NOT NULL
            )
        """)


def was_printed(job_id):
    with sqlite3.connect(STATE_DB) as db:
        return db.execute(
            "SELECT 1 FROM printed_jobs WHERE job_id = ?", (job_id,)
        ).fetchone() is not None


def remember_printed(job_id):
    with sqlite3.connect(STATE_DB) as db:
        db.execute(
            "INSERT OR IGNORE INTO printed_jobs(job_id, printed_at) VALUES (?, ?)",
            (job_id, datetime.now().isoformat(timespec="seconds"))
        )


def chile_datetime(value):
    if not value:
        return "No informada"
    try:
        raw = str(value).strip().replace("Z", "+00:00")
        parsed = datetime.fromisoformat(raw)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(ZoneInfo("America/Santiago")).strftime("%d-%m-%Y %H:%M")
    except (ValueError, TypeError):
        return str(value)


def config_label(key):
    labels = {
        "vegetable": "Vegetal", "vegetables": "Vegetales",
        "cheese": "Queso crema", "cheeses": "Queso crema",
        "creamCheese": "Queso crema", "cream_cheese": "Queso crema",
        "nori": "Alga nori", "noris": "Alga nori",
        "protein": "Proteína", "accompaniment": "Acompañamiento",
        "sauce": "Salsa", "soy": "Soya", "teriyaki": "Teriyaki",
        "quantity": "Cantidad", "size": "Tamaño", "rice": "Arroz",
        "covering": "Cobertura", "noVegetables": "Sin vegetales",
        "no_vegetables": "Sin vegetales"
    }
    return labels.get(str(key), str(key).replace("_", " ").capitalize())


def wrap(label, value=""):
    text = f"{label}{value}"
    return textwrap.wrap(text, width=WIDTH, break_long_words=True, break_on_hyphens=False) or [""]


def money(value):
    try:
        return "$" + format(int(value or 0), ",").replace(",", ".")
    except (ValueError, TypeError):
        return "$0"


def config_lines(config):
    if not isinstance(config, dict):
        return []
    lines = []

    def add(label, value):
        if value is None or value == "" or value == []:
            return
        if isinstance(value, bool):
            value = "Sí" if value else "No"
        elif isinstance(value, list):
            value = ", ".join(str(x) for x in value)
        elif isinstance(value, dict):
            return
        lines.extend(wrap(f"{label}: ", str(value)))

    weekly = config.get("weeklyPromo")
    if isinstance(weekly, dict):
        lines.append("  PROMOCION SEMANAL")
        for key, label in [
            ("protein", "Proteína"), ("vegetables", "Vegetales"),
            ("cheese", "Queso crema"), ("nori", "Alga nori"),
            ("accompaniment", "Acompañamiento"), ("sauce", "Salsa")
        ]:
            add("  " + label, weekly.get(key))
        for collection_key, title in [
            ("simpleOffers", "Unidades"), ("handrolls", "Handrolls"),
            ("gohans", "Gohans"), ("customCombo", "Productos combo")
        ]:
            collection = weekly.get(collection_key)
            if isinstance(collection, list):
                for index, entry in enumerate(collection, 1):
                    lines.append(f"  {title} {index}:")
                    if isinstance(entry, dict):
                        for k, v in entry.items():
                            if k not in ("proteinSurcharge", "shrimpExtra"):
                                add("    " + config_label(k), v)

    for section, title in [
        ("customRoll", "ARMA TU ROLL"),
        ("handroll", "HANDROLL"),
        ("sushiBurger", "SUSHI BURGER"),
        ("gohan", "GOHAN")
    ]:
        obj = config.get(section)
        if isinstance(obj, dict):
            lines.append(f"  {title}")
            for key, value in obj.items():
                if key not in ("proteinSurcharge", "coveringSurcharge"):
                    add("  " + config_label(key), value)

    # En promociones, las opciones vienen en listas paralelas: una posición por roll.
    per_roll = [
        ("vegetables", "Vegetal"),
        ("cheeses", "Queso crema"),
        ("noris", "Nori")
    ]
    arrays = {
        key: config.get(key) if isinstance(config.get(key), list) else []
        for key, _label in per_roll
    }
    roll_count = max((len(values) for values in arrays.values()), default=0)

    if roll_count:
        lines.append("  DETALLE POR ROLL")
        for index in range(roll_count):
            lines.append(f"  ROLL {index + 1}")
            for key, label in per_roll:
                values = arrays[key]
                if index < len(values) and values[index] not in (None, ""):
                    value = str(values[index])
                    if key == "cheeses":
                        value = "Sí" if "con queso" in value.lower() else "No"
                    elif key == "noris":
                        value = "Sí" if "con nori" in value.lower() else "No"
                    lines.extend(wrap(f"    {label}: ", value))

    if config.get("soy") is not None or config.get("teriyaki") is not None:
        soy_count = int(config.get("soy") or 0)
        teriyaki_count = int(config.get("teriyaki") or 0)
        total_sauces = soy_count + teriyaki_count
        lines.extend([
            "  SALSAS DE CORTESIA",
            f"  Total incluidas: {total_sauces}",
            f"  - Soya: {soy_count}",
            f"  - Teriyaki: {teriyaki_count}"
        ])

    if config.get("note"):
        lines.extend(wrap("  Observacion: ", config["note"]))


    return lines


def build_ticket(order):
    lines = [
        "ICHIBAN SUSHI MAKI",
        "COMANDA DE PEDIDO",
        "=" * WIDTH,
        f"PEDIDO: {str(order.get('id', ''))[:8].upper()}",
        f"FECHA CHILE: {chile_datetime(order.get('created_at'))}",
        "=" * WIDTH,
        "MODALIDAD: " + ("DELIVERY" if order.get("fulfillment_method") == "delivery" else "RETIRO EN LOCAL"),
    ]

    if order.get("address"):
        lines.extend(wrap("Direccion: ", order["address"]))
    if order.get("reference"):
        lines.extend(wrap("Referencia: ", order["reference"]))

    payment = {
        "debit_credit": "Debito / credito",
        "cash": "Efectivo",
        "transfer": "Transferencia"
    }.get(order.get("payment_method"), order.get("payment_method", "No informado"))
    lines.extend(wrap("Pago: ", payment))

    items = order.get("items") or []
    requested_chopsticks = 0
    if items:
        for item in items:
            config = item.get("config") or {}
            if isinstance(config, dict) and config.get("requestedChopsticks") is not None:
                requested_chopsticks = int(config.get("requestedChopsticks") or 0)
                break

    lines.append("=" * WIDTH)
    lines.append("*** PALITOS CHINOS ***")
    lines.append(f"CANTIDAD: {requested_chopsticks} {'PAR' if requested_chopsticks == 1 else 'PARES'}" if requested_chopsticks > 0 else "CANTIDAD: NO SOLICITADOS")
    lines.extend(["=" * WIDTH, "PRODUCTOS"])

    for item in items:
        quantity = int(item.get("quantity") or 1)
        name = str(item.get("name") or "Producto")
        lines.extend(wrap(f"{quantity} x ", name))
        lines.extend(wrap("  Importe: ", money(item.get("line_total"))))
        lines.extend(config_lines(item.get("config") or {}))
        for sauce in item.get("paid_sauces") or []:
            if isinstance(sauce, dict):
                lines.extend(wrap("  Salsa adicional: ", f"{sauce.get('name', 'Salsa')} x{sauce.get('quantity', 1)}"))
        lines.append("-" * WIDTH)

    lines.extend([
        f"SUBTOTAL: {money(order.get('subtotal'))}",
    ])
    if order.get("delivery_fee") is not None:
        lines.append(f"DELIVERY: {money(order.get('delivery_fee'))}")
    if order.get("total") is not None:
        lines.append(f"TOTAL: {money(order.get('total'))}")
    elif order.get("fulfillment_method") == "delivery":
        lines.append("TOTAL: PENDIENTE CONFIRMAR")
    else:
        lines.append(f"TOTAL: {money(order.get('subtotal'))}")

    lines.extend(["=" * WIDTH, "Preparar pedido", "", ""])
    return "\n".join(lines)


def raw_print(text):
    handle = win32print.OpenPrinter(PRINTER_NAME)
    try:
        job = win32print.StartDocPrinter(handle, 1, ("Comanda Ichiban", None, "RAW"))
        try:
            win32print.StartPagePrinter(handle)
            payload = b"\x1b@" + b"\x1bt\x13"
            payload += text.encode("cp858", errors="replace")
            payload += b"\n\n\n\x1dV\x00"
            win32print.WritePrinter(handle, payload)
            win32print.EndPagePrinter(handle)
        finally:
            win32print.EndDocPrinter(handle)
    finally:
        win32print.ClosePrinter(handle)


def acknowledge(job_id, result, error=None):
    response = session.post(
        f"{API_BASE}/api/print/ack",
        json={"id": job_id, "result": result, "error": error},
        timeout=20
    )
    response.raise_for_status()
    return response.json()


def process_one():
    response = session.get(f"{API_BASE}/api/print/next", timeout=20)
    response.raise_for_status()
    payload = response.json()
    job = payload.get("job")
    if not job:
        return False

    job_id = job["id"]
    order = job["order"]

    # Si la impresion ya se completo pero se perdio la confirmacion de red,
    # confirmamos al servidor sin volver a imprimir.
    if was_printed(job_id):
        acknowledge(job_id, "printed")
        print(f"Comanda {job_id}: ya impresa; confirmacion reenviada.")
        return True

    try:
        raw_print(build_ticket(order))
        remember_printed(job_id)
        acknowledge(job_id, "printed")
        print(f"Comanda {str(order.get('id', ''))[:8]} impresa.")
    except Exception as exc:
        try:
            acknowledge(job_id, "retry", str(exc))
        except Exception as ack_exc:
            print(f"No se pudo confirmar el error: {ack_exc}")
        print(f"Error al imprimir {job_id}: {exc}")
    return True


def main():
    init_state()
    print(f"Receptor Ichiban activo. Impresora: {PRINTER_NAME}")
    print(f"Versión del archivo: {PRINTER_SCRIPT_VERSION}")
    print(f"Archivo ejecutado: {os.path.abspath(__file__)}")
    print(f"Servidor: {API_BASE}")
    while True:
        try:
            process_one()
        except requests.RequestException as exc:
            print(f"Problema de conexion: {exc}")
        except Exception as exc:
            print(f"Error del receptor: {exc}")
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    main()
