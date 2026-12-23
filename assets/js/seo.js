/* ==========================================================================
   GO SKIN CARE & BEAUTY · SEO dinámico
   Funciona en cualquier dominio (Vercel o dominio propio): canonical, Open
   Graph, Twitter Cards y datos estructurados se generan con el origen actual.
   ========================================================================== */

(function () {
  "use strict";

  const GO = (window.GO = window.GO || {});
  const origin = window.location.origin;
  const ruta = window.location.pathname || "/";
  const esInicio = ruta === "/" || /\/index\.html$/i.test(ruta);
  const esCatalogo = /\/catalogo\.html$/i.test(ruta);
  const esProducto = /\/producto\.html$/i.test(ruta);
  const rutaLimpia = esInicio ? "/" : ruta;
  const NOMBRE = "GO Skin Care & Beauty";
  const IMAGEN_DEFECTO = origin + "/assets/img/brand/logo-completo.png";

  function absoluta(src) {
    try {
      return new URL(src, origin + "/").href;
    } catch (e) {
      return IMAGEN_DEFECTO;
    }
  }

  function upMeta(clave, valor, porPropiedad) {
    if (!valor) return;
    const attr = porPropiedad ? "property" : "name";
    let el = document.head.querySelector('meta[' + attr + '="' + clave + '"]');
    if (!el) {
      el = document.createElement("meta");
      el.setAttribute(attr, clave);
      document.head.appendChild(el);
    }
    el.setAttribute("content", valor);
  }

  function setCanonical(href) {
    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", href);
    upMeta("og:url", href, true);
    return href;
  }

  function setRobots(valor) {
    upMeta("robots", valor || "index, follow, max-image-preview:large, max-snippet:-1", false);
  }

  function jsonLd(id, data) {
    if (!data) return;
    let el = document.head.querySelector('script[data-seo="' + id + '"]');
    if (!el) {
      el = document.createElement("script");
      el.type = "application/ld+json";
      el.setAttribute("data-seo", id);
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(data);
  }

  function quitarJsonLd(id) {
    const el = document.head.querySelector('script[data-seo="' + id + '"]');
    if (el) el.remove();
  }

  const tienda = {
    "@context": "https://schema.org",
    "@type": "HealthAndBeautyBusiness",
    "@id": origin + "/#tienda",
    name: NOMBRE,
    url: origin + "/",
    image: IMAGEN_DEFECTO,
    logo: IMAGEN_DEFECTO,
    description: "Tienda en línea de productos originales de skincare y belleza. Catálogo con precios en USD y pedidos coordinados por WhatsApp.",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Maracaibo",
      addressRegion: "Zulia",
      addressCountry: "VE"
    },
    areaServed: { "@type": "Country", name: "Venezuela" },
    telephone: "+58 412-1084502",
    priceRange: "$",
    currenciesAccepted: "USD",
    sameAs: ["https://www.instagram.com/skincarebeautygoma/"],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+58 412-1084502",
      contactType: "atención al cliente",
      availableLanguage: "es",
      url: "https://wa.me/584121084502"
    }
  };

  const sitio = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": origin + "/#web",
    url: origin + "/",
    name: NOMBRE,
    inLanguage: "es-VE",
    publisher: { "@id": origin + "/#tienda" }
  };

  function migas(items) {
    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: item.nombre,
        item: item.url
      }))
    };
  }

  function aplicarBase() {
    const titulo = document.title;
    const desc = (document.head.querySelector('meta[name="description"]') || {}).content || "";
    setCanonical(origin + rutaLimpia);
    upMeta("og:site_name", NOMBRE, true);
    upMeta("og:locale", "es_VE", true);
    upMeta("og:type", esProducto ? "product" : "website", true);
    upMeta("og:title", titulo, true);
    upMeta("og:description", desc, true);
    upMeta("og:image", IMAGEN_DEFECTO, true);
    upMeta("og:image:alt", NOMBRE, true);
    upMeta("twitter:card", "summary_large_image");
    upMeta("twitter:title", titulo);
    upMeta("twitter:description", desc);
    upMeta("twitter:image", IMAGEN_DEFECTO);
    if (!esProducto && !/noindex/.test((document.head.querySelector('meta[name="robots"]') || {}).content || "")) {
      setRobots();
    }
  }

  function aplicarJsonLdBase() {
    jsonLd("tienda", tienda);
    jsonLd("sitio", sitio);
    if (esInicio) {
      jsonLd("pagina", {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": origin + "/#pagina",
        url: origin + "/",
        name: document.title,
        description: (document.head.querySelector('meta[name="description"]') || {}).content || "",
        inLanguage: "es-VE",
        isPartOf: { "@id": origin + "/#web" },
        about: { "@id": origin + "/#tienda" }
      });
    } else if (esCatalogo) {
      jsonLd("pagina", {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "@id": origin + "/catalogo.html#pagina",
        url: origin + "/catalogo.html",
        name: document.title,
        description: (document.head.querySelector('meta[name="description"]') || {}).content || "",
        inLanguage: "es-VE",
        isPartOf: { "@id": origin + "/#web" }
      });
      jsonLd("migas", migas([
        { nombre: "Inicio", url: origin + "/" },
        { nombre: "Catálogo", url: origin + "/catalogo.html" }
      ]));
    } else if (esProducto) {
      jsonLd("migas", migas([
        { nombre: "Inicio", url: origin + "/" },
        { nombre: "Catálogo", url: origin + "/catalogo.html" }
      ]));
    } else if (ruta) {
      jsonLd("pagina", {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "@id": origin + rutaLimpia + "#pagina",
        url: origin + rutaLimpia,
        name: document.title,
        description: (document.head.querySelector('meta[name="description"]') || {}).content || "",
        inLanguage: "es-VE",
        isPartOf: { "@id": origin + "/#web" }
      });
    }
  }

  /**
   * Ficha de producto: actualiza title/description/canonical/OG y añade
   * JSON-LD de Product + BreadcrumbList con el dominio actual.
   */
  GO.seo = {
    tienda: tienda,
    migas: migas,
    jsonLd: jsonLd,
    absoluta: absoluta,
    setRobots: setRobots,
    noindex: function () {
      quitarJsonLd("producto");
      setRobots("noindex, follow");
    },
    producto: function (p) {
      const slug = p && p.slug ? encodeURIComponent(p.slug) : "";
      const url = origin + "/producto.html" + (slug ? "?slug=" + slug : "");
      const titulo = p.nombre + (p.marca ? " · " + p.marca : "") + " | " + NOMBRE;
      const desc = (p.resumen || p.descripcion || ("Compra " + p.nombre + " original en GO Skin Care & Beauty. Pedidos por WhatsApp.")).toString().replace(/\s+/g, " ").trim().slice(0, 300);
      const imagenes = (Array.isArray(p.imagenes) ? p.imagenes.filter(Boolean) : []).map(absoluta);
      if (!imagenes.length) imagenes.push(IMAGEN_DEFECTO);
      const categoria = p.categorias || null;

      document.title = titulo;
      upMeta("description", desc);
      upMeta("robots", "index, follow, max-image-preview:large, max-snippet:-1");
      setCanonical(url);
      upMeta("og:type", "product", true);
      upMeta("og:title", titulo, true);
      upMeta("og:description", desc, true);
      upMeta("og:image", imagenes[0], true);
      upMeta("og:image:alt", p.nombre, true);
      upMeta("twitter:card", "summary_large_image");
      upMeta("twitter:title", titulo);
      upMeta("twitter:description", desc);
      upMeta("twitter:image", imagenes[0]);

      const itemsMigas = [
        { nombre: "Inicio", url: origin + "/" },
        { nombre: "Catálogo", url: origin + "/catalogo.html" }
      ];
      if (categoria && categoria.slug) {
        itemsMigas.push({ nombre: categoria.nombre, url: origin + "/catalogo.html?categoria=" + encodeURIComponent(categoria.slug) });
      }
      itemsMigas.push({ nombre: p.nombre, url: url });
      jsonLd("migas", migas(itemsMigas));

      jsonLd("pagina", {
        "@context": "https://schema.org",
        "@type": "ItemPage",
        "@id": url + "#pagina",
        url: url,
        name: titulo,
        description: desc,
        inLanguage: "es-VE",
        isPartOf: { "@id": origin + "/#web" }
      });

      const oferta = {
        "@type": "Offer",
        url: url,
        price: Number(p.precio).toFixed(2),
        priceCurrency: "USD",
        availability: p.disponible === true ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        seller: { "@id": origin + "/#tienda" }
      };
      jsonLd("producto", {
        "@context": "https://schema.org",
        "@type": "Product",
        "@id": url + "#producto",
        name: p.nombre,
        description: desc,
        image: imagenes.slice(0, 6),
        sku: String(p.id || p.slug || ""),
        category: categoria && categoria.nombre ? categoria.nombre : undefined,
        brand: { "@type": "Brand", name: p.marca || NOMBRE },
        offers: oferta
      });
    }
  };

  aplicarBase();
  aplicarJsonLdBase();
})();
