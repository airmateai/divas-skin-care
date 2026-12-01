// Tarjetas regalo de Divas Skin Care: crea la tarjeta (pendiente de pago) y el cobro de Stripe.
// La web manda { tipo: 'servicio'|'importe'|'productos', servicio_id?, bono_sesiones?, repartir? (un nombre por sesión), importe?, productos?, servicios?, extra?, plantilla, para, de, mensaje }.
// El precio SIEMPRE se calcula aquí (servicio: precio con descuento si lo tiene; importe: 10–500 €).
// Al pagar, "stripe-webhook" marca la tarjeta como pagada y la clienta la descarga en PDF.

import Stripe from "npm:stripe@17";
import { createClient } from "npm:@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-06-20" });
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const WEB = "https://divasskincare.com/";
const ORIGENES_OK = ["https://divasskincare.com", "https://www.divasskincare.com", "https://airmateai.github.io"];
const PLANTILLAS = ["cumple", "madre", "padre", "navidad", "reyes", "detalle"];
const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ORIGENES_OK.includes(origin) ? origin : ORIGENES_OK[0],
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
const texto = (v: unknown, max: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max) || null;
const ALFA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const trozo = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALFA[b % ALFA.length]).join("");

// El descuento solo cuenta hasta su fecha de fin (hora de Canarias)
function precioVigente(s: { precio: number; precio_oferta: number | null; oferta_hasta?: string | null }) {
  const hoy = new Date().toLocaleDateString("sv-SE", { timeZone: "Atlantic/Canary" });
  return Number(s.precio_oferta != null && (!s.oferta_hasta || s.oferta_hasta >= hoy) ? s.precio_oferta : s.precio);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405, origin);

  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { /* vacío */ }
  const tipo = b.tipo === "servicio" ? "servicio" : b.tipo === "importe" ? "importe" : b.tipo === "productos" ? "productos" : null;
  if (!tipo) return json({ error: "Elige un servicio, un importe o productos" }, 400, origin);
  const plantilla = PLANTILLAS.includes(String(b.plantilla)) ? String(b.plantilla) : "detalle";

  let importe = 0, servicioId: string | null = null, servicioNombre: string | null = null, sesiones: number | null = null;
  let repartir: string[] | null = null, sesionNombre = "";
  let productos: { id: string; nombre: string; qty: number; precio: number }[] | null = null, presentacion: string | null = null, extra = 0;
  if (tipo === "servicio") {
    const id = String(b.servicio_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Servicio no válido" }, 400, origin);
    const { data: s, error } = await supabase.from("servicios")
      .select("*").eq("id", id).maybeSingle();
    if (error || !s || s.reservable === false) return json({ error: "Este servicio no se puede regalar ahora" }, 404, origin);
    servicioId = s.id; servicioNombre = s.nombre;
    importe = precioVigente(s);
    const n = Number(b.bono_sesiones || 0);
    if (n) {
      const bono = (Array.isArray(s.bonos) ? s.bonos : []).find((x: { sesiones: number; precio: number }) => Number(x?.sesiones) === n);
      if (!bono || !(Number(bono.precio) > 0)) return json({ error: "Ese bono ya no está disponible" }, 404, origin);
      importe = Number(bono.precio); sesiones = n; servicioNombre = `Bono ${n} sesiones · ${s.nombre}`;
      // Bono repartido: un nombre por sesión → una tarjeta para cada persona
      const nombres = (Array.isArray(b.repartir) ? b.repartir : []).map((x) => texto(x, 60));
      if (nombres.length) {
        if (nombres.length !== n || nombres.some((x) => !x)) return json({ error: `Escribe un nombre para cada una de las ${n} sesiones` }, 400, origin);
        repartir = nombres as string[]; sesionNombre = s.nombre;
      }
    }
  } else if (tipo === "productos") {
    // Cesta personalizada: productos (con stock o bajo pedido) + tratamientos o bonos
    const reqP = (Array.isArray(b.productos) ? b.productos : []) as { id: string; qty: number }[];
    const reqS = (Array.isArray(b.servicios) ? b.servicios : []) as { id: string; qty: number; bono?: number }[];
    const qty = new Map<string, number>();
    for (const x of reqP) { const id = String(x?.id || ""); const q = Math.floor(Number(x?.qty)); if (/^[0-9a-f-]{36}$/i.test(id) && q > 0) qty.set(id, Math.min(5, (qty.get(id) || 0) + q)); }
    const sv = new Map<string, { qty: number; bono: number }>();
    for (const x of reqS) { const id = String(x?.id || ""); const q = Math.floor(Number(x?.qty)); const bn = Math.floor(Number(x?.bono || 0)); if (/^[0-9a-f-]{36}$/i.test(id) && q > 0) sv.set(id + "|" + bn, { qty: Math.min(5, q), bono: bn }); }
    if (!qty.size && !sv.size) return json({ error: "Añade al menos un producto o tratamiento" }, 400, origin);
    if (qty.size + sv.size > 15) return json({ error: "Máximo 15 artículos distintos" }, 400, origin);
    productos = [];
    if (qty.size) {
      const { data: ps, error } = await supabase.from("stock").select("id, nombre, precio, cantidad, visible_web, bajo_pedido").in("id", [...qty.keys()]);
      if (error || !ps || ps.length !== qty.size) return json({ error: "Algún producto ya no está disponible" }, 404, origin);
      for (const p of ps) {
        const q = qty.get(p.id)!;
        if (!p.visible_web) return json({ error: `${p.nombre} no se puede regalar online` }, 409, origin);
        if (!p.bajo_pedido && (p.cantidad ?? 0) < q) return json({ error: `No queda stock suficiente de ${p.nombre}` }, 409, origin);
        if (!(Number(p.precio) > 0)) return json({ error: `${p.nombre} no tiene precio` }, 409, origin);
        productos.push({ id: p.id, nombre: p.nombre, qty: q, precio: Number(p.precio), ...(p.bajo_pedido ? { bajo_pedido: true } : {}) } as never);
        importe += Number(p.precio) * q;
      }
    }
    if (sv.size) {
      const ids = [...new Set([...sv.keys()].map((k) => k.split("|")[0]))];
      const { data: ss, error } = await supabase.from("servicios").select("*").in("id", ids);
      if (error || !ss || ss.length !== ids.length) return json({ error: "Algún tratamiento ya no está disponible" }, 404, origin);
      for (const [k, v] of sv) {
        const s = ss.find((x) => x.id === k.split("|")[0])!;
        if (s.reservable === false) return json({ error: `${s.nombre} no se puede regalar ahora` }, 409, origin);
        let precio = precioVigente(s), nombre = s.nombre;
        if (v.bono) {
          const bono = (Array.isArray(s.bonos) ? s.bonos : []).find((x: { sesiones: number }) => Number(x?.sesiones) === v.bono);
          if (!bono) return json({ error: `Ese bono de ${s.nombre} ya no está disponible` }, 404, origin);
          precio = Number(bono.precio); nombre = `Bono ${v.bono} sesiones · ${s.nombre}`;
        }
        if (!(precio > 0)) return json({ error: `${s.nombre} no tiene precio` }, 409, origin);
        productos.push({ id: s.id, nombre, qty: v.qty, precio, tipo: "servicio", ...(v.bono ? { sesiones: v.bono } : {}) } as never);
        importe += precio * v.qty;
      }
    }
    // Saldo extra opcional dentro de la cesta (se gasta en el centro como una tarjeta de importe)
    extra = Math.round(Number(b.extra || 0) * 100) / 100;
    if (extra && !(extra >= 5 && extra <= 1000)) return json({ error: "El saldo extra tiene que estar entre 5 € y 1.000 €" }, 400, origin);
    importe = Math.round((importe + extra) * 100) / 100;
    presentacion = b.presentacion === "envuelto" ? "envuelto" : "cesta";
    const n = productos.reduce((a, p) => a + p.qty, 0);
    const hayProd = productos.some((p) => (p as { tipo?: string }).tipo !== "servicio");
    servicioNombre = `${hayProd ? (presentacion === "cesta" ? "Cesta regalo" : "Regalo envuelto") : "Regalo"} · ${n} artículo${n > 1 ? "s" : ""}: ` + productos.map((p) => (p.qty > 1 ? p.qty + "× " : "") + p.nombre).join(", ") + (extra ? ` + ${extra.toFixed(2).replace(".", ",").replace(",00", "")} € de saldo` : "");
    if (servicioNombre.length > 300) servicioNombre = servicioNombre.slice(0, 297) + "…";
  } else {
    importe = Math.round(Number(b.importe) * 100) / 100;
    if (!(importe >= 10 && importe <= 1000)) return json({ error: "El importe tiene que estar entre 10 € y 1.000 €" }, 400, origin);
  }
  const centimos = Math.round(importe * 100);
  if (!(centimos >= 50)) return json({ error: "Este servicio no tiene precio" }, 409, origin);

  const codigo = `DIVAS-${trozo(4)}-${trozo(4)}`;
  const token = trozo(24);
  const caduca = new Date(); caduca.setMonth(caduca.getMonth() + 4);
  let t: { id: string } | null = null, e1: unknown = null, tokenPago = token;
  if (repartir) {
    // Una tarjeta por persona: el importe del bono se reparte en partes iguales (la última ajusta los céntimos)
    const grupo = crypto.randomUUID(), n = repartir.length, parte = Math.floor((importe / n) * 100) / 100;
    const filas = repartir.map((para, i) => ({
      codigo: i === 0 ? codigo : `DIVAS-${trozo(4)}-${trozo(4)}`, token: i === 0 ? token : trozo(24), tipo, servicio_id: servicioId,
      servicio_nombre: `1 sesión · ${sesionNombre}`, importe: i === n - 1 ? Math.round((importe - parte * (n - 1)) * 100) / 100 : parte,
      saldo: null, sesiones: null, plantilla, para, de: texto(b.de, 60), mensaje: texto(b.mensaje, 240),
      caduca: caduca.toISOString().slice(0, 10), estado: "pendiente_pago", grupo, grupo_n: i + 1, grupo_total: n,
    }));
    const r = await supabase.from("tarjetas_regalo").insert(filas).select("id, grupo_n");
    e1 = r.error; t = (r.data || []).find((x: { grupo_n: number }) => x.grupo_n === 1) || null;
  } else {
  const r0 = await supabase.from("tarjetas_regalo").insert({
    codigo, token, tipo, servicio_id: servicioId, servicio_nombre: servicioNombre, importe, saldo: tipo === "importe" ? importe : extra > 0 ? extra : null, sesiones, productos, presentacion, plantilla,
    para: texto(b.para, 60), de: texto(b.de, 60), mensaje: texto(b.mensaje, 240),
    caduca: caduca.toISOString().slice(0, 10), estado: "pendiente_pago",
  }).select("id").single();
  e1 = r0.error; t = r0.data;
  }
  if (e1 || !t) return json({ error: "No se pudo preparar la tarjeta, inténtalo de nuevo" }, 500, origin);

  const base = origin && ORIGENES_OK.includes(origin) ? origin + (origin.includes("github.io") ? "/divas-skin-care/" : "/") : WEB;
  const nombre = tipo === "importe" ? `Tarjeta regalo · ${importe.toFixed(2).replace(".", ",").replace(",00", "")} €` : `Tarjeta regalo · ${servicioNombre}`.slice(0, 250);
  const nombreFinal = repartir ? `${repartir.length} tarjetas regalo · ${servicioNombre} (una sesión para cada persona)`.slice(0, 250) : nombre;

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "eur",
        unit_amount: centimos,
        product_data: {
          name: nombreFinal,
          description: tipo === "productos"
            ? `Lo preparamos ${presentacion === "cesta" ? "en cesta" : "envuelto para regalo"} y se recoge en el centro (Divas Skin Care, La Laguna) con el código de la tarjeta. Válida 4 meses.`
            : "Divas Skin Care · La Laguna. Válida 4 meses. Al pagar, la descargas en PDF para imprimir o enviar.",
          metadata: { tipo: "regalo", tarjeta_id: t.id },
        },
      },
    }],
    phone_number_collection: { enabled: true },
    // El código sale como concepto del pago en Stripe y en el recibo (pedido de Louie 1-dic-2026)
    payment_intent_data: { description: `Tarjeta regalo ${codigo}${repartir ? ` (+${repartir.length - 1} más)` : ""} · ${nombreFinal.replace(/^Tarjeta regalo · /, "")}`.slice(0, 250), metadata: { tipo: "regalo", tarjeta_id: t.id, codigo } },
    client_reference_id: t.id,
    metadata: { tipo: "regalo", tarjeta_id: t.id },
    success_url: `${base}regalo.html?id=${t.id}&t=${tokenPago}`,
    cancel_url: `${base}#regalo`,
    locale: "es",
  });
  await supabase.from("tarjetas_regalo").update({ stripe_session: session.id }).eq("id", t.id);

  return json({ url: session.url }, 200, origin);
});
