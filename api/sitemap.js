/* ==========================================================================
   GO SKIN CARE & BEAUTY · /sitemap.xml dinámico (Vercel Function)
   Genera las URLs con el dominio desde el que se visita el sitio, así que
   funciona igual en goskincarebeauty.vercel.app, en cualquier alias de
   Vercel o en un dominio propio. Incluye los productos visibles publicados.
   ========================================================================== */

const SUPABASE_URL = process.env.SUPABASE_URL || "https://glqyfgbgsecxxyttsgdu.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_KEY || "sb_publishable_CoBPBqJOvJhVwLojtr6GWQ_m3URRPCL";
const HOST_SEGURO = /^[a-z0-9.-]+(:\d+)?$/i;

function origen(req) {
  const forwardedHost = String((req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) || "").split(",")[0].trim();
  const protoHeader = String((req.headers && req.headers["x-forwarded-proto"]) || "https").split(",")[0].trim();
  const proto = protoHeader === "http" ? "http" : "https";
  const host = HOST_SEGURO.test(forwardedHost) ? forwardedHost : "goskincarebeauty.vercel.app";
  return proto + "://" + host;
}

function escaparXml(valor) {
  return String(valor == null ? "" : valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function absoluta(src, base) {
  if (!src) return "";
  try {
    return new URL(String(src), base + "/").href;
  } catch (e) {
    return "";
  }
}

async function productosVisibles() {
  try {
    const url = SUPABASE_URL + "/rest/v1/productos?select=slug,actualizado_en,imagenes&visible=eq.true&order=orden.asc";
    const resp = await fetch(url, {
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY, Accept: "application/json" }
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data) ? data.filter((p) => p && p.slug) : [];
  } catch (e) {
    return [];
  }
}

module.exports = async function handler(req, res) {
  const base = origen(req);
  const hoy = new Date().toISOString().slice(0, 10);

  const fijas = [
    { ruta: "/", freq: "daily", prio: "1.0", lastmod: hoy },
    { ruta: "/catalogo.html", freq: "daily", prio: "0.9", lastmod: hoy },
    { ruta: "/terminos.html", freq: "yearly", prio: "0.3", lastmod: "2026-12-01" },
    { ruta: "/privacidad.html", freq: "yearly", prio: "0.3", lastmod: "2026-12-01" }
  ];

  const productos = await productosVisibles();

  const urls = fijas.map((u) =>
    "  <url>\n" +
    "    <loc>" + escaparXml(base + u.ruta) + "</loc>\n" +
    "    <lastmod>" + u.lastmod + "</lastmod>\n" +
    "    <changefreq>" + u.freq + "</changefreq>\n" +
    "    <priority>" + u.prio + "</priority>\n" +
    "  </url>"
  );

  for (const p of productos) {
    const loc = base + "/producto.html?slug=" + encodeURIComponent(p.slug);
    const lastmod = p.actualizado_en ? String(p.actualizado_en).slice(0, 10) : hoy;
    const imagenes = Array.isArray(p.imagenes) ? p.imagenes.filter(Boolean).slice(0, 3) : [];
    let bloque =
      "  <url>\n" +
      "    <loc>" + escaparXml(loc) + "</loc>\n" +
      "    <lastmod>" + escaparXml(lastmod) + "</lastmod>\n" +
      "    <changefreq>weekly</changefreq>\n" +
      "    <priority>0.8</priority>\n";
    for (const img of imagenes) {
      const urlImg = absoluta(img, base);
      if (urlImg) bloque += "    <image:image><image:loc>" + escaparXml(urlImg) + "</image:loc></image:image>\n";
    }
    bloque += "  </url>";
    urls.push(bloque);
  }

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    urls.join("\n") +
    "\n</urlset>\n";

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=1800, stale-while-revalidate=86400");
  res.status(200).send(xml);
};
