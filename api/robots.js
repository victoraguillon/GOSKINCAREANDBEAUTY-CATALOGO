/* ==========================================================================
   GO SKIN CARE & BEAUTY · /robots.txt dinámico (Vercel Function)
   El Sitemap se anuncia con el dominio desde el que se visita el sitio.
   ========================================================================== */

const HOST_SEGURO = /^[a-z0-9.-]+(:\d+)?$/i;

function origen(req) {
  const forwardedHost = String((req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) || "").split(",")[0].trim();
  const protoHeader = String((req.headers && req.headers["x-forwarded-proto"]) || "https").split(",")[0].trim();
  const proto = protoHeader === "http" ? "http" : "https";
  const host = HOST_SEGURO.test(forwardedHost) ? forwardedHost : "goskincarebeauty.vercel.app";
  return proto + "://" + host;
}

module.exports = async function handler(req, res) {
  const base = origen(req);
  const texto = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin.html",
    "Disallow: /cuenta.html",
    "Disallow: /carrito.html",
    "Disallow: /api/",
    "",
    "Sitemap: " + base + "/sitemap.xml",
    ""
  ].join("\n");

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(texto);
};
