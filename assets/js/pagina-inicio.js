/* ==========================================================================
   GO SKIN CARE & BEAUTY · portada
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;

  function tituloHero(texto) {
    const t = String(texto || "Cuidado de la piel, sin ruido.").trim();
    const coma = t.indexOf(",");
    if (coma > 0 && coma < t.length - 1) {
      return GO.esc(t.slice(0, coma + 1)) + "<br><em>" + GO.esc(t.slice(coma + 1).trim()) + "</em>";
    }
    const palabras = t.split(/\s+/);
    if (palabras.length > 3) {
      const ultimas = palabras.slice(-2).join(" ");
      return GO.esc(palabras.slice(0, -2).join(" ")) + " <em>" + GO.esc(ultimas) + "</em>";
    }
    return GO.esc(t);
  }

  function pintarHero() {
    const a = GO.ajustes;
    const etiqueta = document.getElementById("hero-etiqueta");
    const titulo = document.getElementById("hero-titulo");
    const texto = document.getElementById("hero-texto");
    if (etiqueta) etiqueta.textContent = a.hero_etiqueta || GO.AJUSTES_DEFECTO.hero_etiqueta;
    if (titulo) titulo.innerHTML = tituloHero(a.hero_titulo);
    if (texto) texto.textContent = a.hero_subtitulo || GO.AJUSTES_DEFECTO.hero_subtitulo;
  }

  function pintarCinta() {
    const pista = document.getElementById("cinta-pista");
    if (!pista) return;
    let items = String(GO.ajustes.banner_texto || GO.AJUSTES_DEFECTO.banner_texto)
      .split(/\s*[·•|]\s*/).map((x) => x.trim()).filter(Boolean);
    if (!items.length) items = ["Productos originales", "Asesoría personalizada", "Pedidos por WhatsApp"];
    while (items.length < 5) items = items.concat(items);
    const grupo = '<div class="cinta__grupo">' + items.map((x) => "<span>" + GO.esc(x) + "</span>").join("") + "</div>";
    pista.innerHTML = grupo + '<div class="cinta__grupo" aria-hidden="true">' + items.map((x) => "<span>" + GO.esc(x) + "</span>").join("") + "</div>";
  }

  function pintarCategorias(categorias, productos) {
    const track = document.getElementById("categorias-track");
    const seccion = document.getElementById("seccion-categorias");
    if (!track) return;
    if (!categorias.length) {
      if (seccion) seccion.hidden = true;
      return;
    }
    track.innerHTML = categorias.map((c) => {
      const dela = productos.filter((p) => p.categoria_id === c.id);
      const conFoto = dela.find((p) => Array.isArray(p.imagenes) && p.imagenes.filter(Boolean).length);
      const total = dela.length;
      const imagen = conFoto ? GO.imagen(conFoto) : "";
      return (
        '<a class="categoria-card' + (imagen ? "" : " categoria-card--vacia") + '" href="catalogo.html?categoria=' + encodeURIComponent(c.slug) + '">' +
          (imagen ? '<img src="' + GO.esc(imagen) + '" alt="' + GO.esc(c.nombre) + '" loading="lazy">' : '<span class="categoria-card__marca-agua" aria-hidden="true">GO</span>') +
          '<span class="categoria-card__texto">' +
            '<span class="categoria-card__nombre">' + GO.esc(c.nombre) + "</span>" +
            '<span class="categoria-card__pie">' + total + (total === 1 ? " producto" : " productos") + " " + GO.icono("flecha") + "</span>" +
          "</span>" +
        "</a>"
      );
    }).join("");
  }

  function pintarDestacados(productos) {
    const grid = document.getElementById("destacados-grid");
    if (!grid) return;
    let lista = productos.filter((p) => p.destacado === true);
    if (!lista.length) lista = productos.slice(0, 4);
    lista = lista.slice(0, 8);
    if (!lista.length) {
      grid.innerHTML =
        '<div class="vacio" style="grid-column:1/-1"><div class="vacio__icono">' + GO.icono("bolsa") + "</div>" +
        '<h3 class="vacio__titulo">Estamos preparando la selección</h3>' +
        '<p class="vacio__texto">Muy pronto vas a encontrar aquí nuestros productos favoritos. Mientras tanto, escríbenos y te asesoramos.</p>' +
        '<a class="btn btn--wa" data-wa target="_blank" rel="noopener">' + GO.icono("wa") + " Escríbenos por WhatsApp</a></div>";
      GO.aplicarEnlacesWa(grid);
      return;
    }
    GO.renderProductos(grid, lista);
  }

  GO.alCargar(async function () {
    pintarHero();
    pintarCinta();
    try {
      const [resProductos, resCategorias] = await Promise.all([
        GO.db.from("productos").select("id, slug, nombre, marca, categoria_id, precio, tamano, resumen, imagenes, destacado, disponible, visible, orden").eq("visible", true).order("orden", { ascending: true }),
        GO.db.from("categorias").select("id, nombre, slug, descripcion, orden, visible").eq("visible", true).order("orden", { ascending: true })
      ]);
      if (resProductos.error) throw resProductos.error;
      if (resCategorias.error) throw resCategorias.error;
      const productos = resProductos.data || [];
      const categorias = resCategorias.data || [];
      pintarCategorias(categorias, productos);
      pintarDestacados(productos);
    } catch (error) {
      console.error("No se pudo cargar la portada.", error);
      const grid = document.getElementById("destacados-grid");
      if (grid) {
        grid.innerHTML =
          '<div class="vacio" style="grid-column:1/-1"><div class="vacio__icono">' + GO.icono("alerta") + "</div>" +
          '<h3 class="vacio__titulo">No pudimos cargar los productos</h3>' +
          '<p class="vacio__texto">Revisa tu conexión e intenta de nuevo. Si sigue igual, escríbenos por WhatsApp y te ayudamos.</p>' +
          '<button type="button" class="btn btn--oscuro" onclick="window.location.reload()">Reintentar</button></div>';
      }
    }
    GO.observarRevelar(document);
  });
})();
