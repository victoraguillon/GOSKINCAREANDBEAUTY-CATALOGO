/* ==========================================================================
   GO SKIN CARE & BEAUTY · ficha de producto
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;

  function parrafos(texto) {
    const t = String(texto || "").trim();
    if (!t) return "";
    return t.split(/\n\s*\n|\n/).map((p) => p.trim()).filter(Boolean).map((p) => "<p>" + GO.esc(p) + "</p>").join("");
  }

  function mostrarNoEncontrado(contenedor) {
    if (GO.seo) GO.seo.noindex();
    document.title = "Producto no encontrado | GO Skin Care & Beauty";
    contenedor.innerHTML =
      '<div class="vacio vacio--pagina">' +
        '<div class="vacio__icono">' + GO.icono("bolsa") + "</div>" +
        '<h1 class="vacio__titulo">No encontramos este producto</h1>' +
        '<p class="vacio__texto">Puede que ya no esté publicado o que el enlace tenga un error. Mira el resto del catálogo o escríbenos y te ayudamos a encontrarlo.</p>' +
        '<div class="hero__acciones" style="justify-content:center">' +
          '<a class="btn btn--oscuro" href="catalogo.html">Ir al catálogo</a>' +
          '<a class="btn btn--claro" data-wa target="_blank" rel="noopener">' + GO.icono("wa") + " Escríbenos por WhatsApp</a>" +
        "</div>" +
      "</div>";
    GO.aplicarEnlacesWa(contenedor);
  }

  function htmlFicha(p) {
    const agotado = p.disponible !== true;
    const fav = GO.estado.esFavorito(p.id);
    const imagenes = (Array.isArray(p.imagenes) ? p.imagenes.filter(Boolean) : []);
    if (!imagenes.length) imagenes.push(GO.cfg.IMAGEN_FALLBACK);
    const categoria = p.categorias || null;
    const minis = imagenes.length > 1
      ? '<div class="galeria__minis" role="group" aria-label="Más fotos del producto">' + imagenes.map((src, i) =>
          '<button type="button" class="galeria__mini' + (i === 0 ? " activa" : "") + '" data-mini="' + i + '" aria-label="Ver foto ' + (i + 1) + '"><img src="' + GO.esc(src) + '" alt="' + GO.esc(p.nombre) + ', foto ' + (i + 1) + '" loading="lazy"></button>'
        ).join("") + "</div>"
      : "";
    const migasCat = categoria
      ? '<span aria-hidden="true">/</span><a href="catalogo.html?categoria=' + encodeURIComponent(categoria.slug) + '">' + GO.esc(categoria.nombre) + "</a>"
      : "";
    const especificaciones = [];
    if (p.marca) especificaciones.push(["Marca", p.marca]);
    if (p.tamano) especificaciones.push(["Tamaño", p.tamano]);
    if (categoria) especificaciones.push(["Categoría", categoria.nombre]);
    if (p.tipo_piel) especificaciones.push(["Tipo de piel", p.tipo_piel]);
    if (p.activos) especificaciones.push(["Activos", p.activos]);
    if (p.modo_uso) especificaciones.push(["Modo de uso", p.modo_uso]);
    if (p.origen) especificaciones.push(["Origen", p.origen]);
    const especificacionesHtml = especificaciones.map(([k, v]) => "<dt>" + GO.esc(k) + "</dt><dd>" + GO.esc(v) + "</dd>").join("");
    const preocupaciones = Array.isArray(p.preocupaciones) ? p.preocupaciones.filter(Boolean) : [];
    const tags = preocupaciones.length
      ? '<div class="tags" style="margin-top:1.1rem" aria-label="Preocupaciones que atiende">' + preocupaciones.map((x) => '<span class="tag">' + GO.esc(x) + "</span>").join("") + "</div>"
      : "";
    const descripcion = p.descripcion || p.resumen || "Producto original seleccionado por GO Skin Care & Beauty. Escríbenos por WhatsApp si quieres orientación antes de comprarlo.";
    const urlWa = GO.urlProductoWhatsApp(p);

    return (
      '<nav class="migas" aria-label="Migas de pan">' +
        '<a href="index.html">Inicio</a><span aria-hidden="true">/</span>' +
        '<a href="catalogo.html">Catálogo</a>' + migasCat +
        '<span aria-hidden="true">/</span><span aria-current="page">' + GO.esc(p.nombre) + "</span>" +
      "</nav>" +
      '<div class="ficha">' +
        '<div class="galeria">' +
          '<div class="galeria__principal"><img id="galeria-principal" src="' + GO.esc(imagenes[0]) + '" alt="' + GO.esc(p.nombre) + (p.marca ? " de " + GO.esc(p.marca) : "") + '"></div>' +
          minis +
        "</div>" +
        '<div class="ficha__info">' +
          '<span class="ficha__marca">' + GO.esc(p.marca || "GO Skin Care & Beauty") + "</span>" +
          '<h1 class="ficha__titulo">' + GO.esc(p.nombre) + "</h1>" +
          (p.resumen ? '<p class="ficha__resumen">' + GO.esc(p.resumen) + "</p>" : "") +
          '<div class="ficha__precio-fila">' +
            '<span class="ficha__precio">' + GO.dinero(p.precio) + "</span>" +
            (p.tamano ? '<span class="ficha__tamano">' + GO.esc(p.tamano) + "</span>" : "") +
            '<span class="disponibilidad ' + (agotado ? "disponibilidad--no" : "disponibilidad--si") + '">' + (agotado ? "Agotado temporalmente" : "Disponible") + "</span>" +
          "</div>" +
          '<div class="ficha__compra">' +
            '<div class="cantidad cantidad--grande" role="group" aria-label="Cantidad">' +
              '<button type="button" data-ficha-cantidad="restar" aria-label="Restar una unidad">' + GO.icono("menos") + "</button>" +
              '<span id="ficha-cantidad" aria-live="polite">1</span>' +
              '<button type="button" data-ficha-cantidad="sumar" aria-label="Sumar una unidad">' + GO.icono("mas") + "</button>" +
            "</div>" +
            '<button type="button" class="btn btn--oscuro btn--grande" id="ficha-agregar"' + (agotado ? " disabled" : "") + ">" + GO.icono("bolsa") + " " + (agotado ? "Agotado temporalmente" : "Agregar al carrito") + "</button>" +
            '<a class="btn btn--wa btn--grande" href="' + GO.esc(urlWa) + '" target="_blank" rel="noopener">' + GO.icono("wa") + " " + (agotado ? "Consultar disponibilidad" : "Pedir por WhatsApp") + "</a>" +
            '<button type="button" class="fav-btn" data-fav="' + GO.esc(p.id) + '" aria-pressed="' + (fav ? "true" : "false") + '" aria-label="' + (fav ? "Quitar de favoritos" : "Sumar a favoritos") + '" title="' + (fav ? "Quitar de favoritos" : "Sumar a favoritos") + '">' + GO.icono("corazon") + "</button>" +
          "</div>" +
          '<p class="ficha__nota">' + GO.icono("wa") + "<span>" + GO.esc(GO.ajustes.envios_texto) + " Precios en dólares (USD).</span></p>" +
          '<div class="acordeon">' +
            '<details class="acordeon__item" open>' +
              "<summary>Descripción " + GO.icono("mas") + "</summary>" +
              '<div class="acordeon__cuerpo">' + parrafos(descripcion) + "</div>" +
            "</details>" +
            '<details class="acordeon__item">' +
              "<summary>Especificaciones " + GO.icono("mas") + "</summary>" +
              '<div class="acordeon__cuerpo">' +
                '<dl class="especificaciones">' + especificacionesHtml + "</dl>" +
                tags +
              "</div>" +
            "</details>" +
            '<details class="acordeon__item">' +
              "<summary>Envío, pago y asesoría " + GO.icono("mas") + "</summary>" +
              '<div class="acordeon__cuerpo">' +
                "<p>" + GO.esc(GO.ajustes.envios_texto) + "</p>" +
                "<p>Los pagos se coordinan por WhatsApp. Los precios publicados están en dólares (USD).</p>" +
                "<p>¿Dudas con tu rutina? Escríbenos y te ayudamos a elegir antes de comprar.</p>" +
              "</div>" +
            "</details>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<section class="relacionados" id="relacionados" hidden>' +
        '<div class="seccion__cabeza">' +
          '<div><span class="sobretitulo">Para tu rutina</span><h2 class="seccion__titulo">También te puede <em>encantar.</em></h2></div>' +
          '<a class="enlace-flecha" href="catalogo.html' + (categoria ? "?categoria=" + encodeURIComponent(categoria.slug) : "") + '">Ver más productos ' + GO.icono("flecha") + "</a>" +
        "</div>" +
        '<div class="productos-grid" id="relacionados-grid"></div>' +
      "</section>"
    );
  }

  function conectarFicha(p) {
    const principal = document.getElementById("galeria-principal");
    const minis = GO.qsa("[data-mini]");
    minis.forEach((boton) => {
      boton.addEventListener("click", () => {
        const i = parseInt(boton.getAttribute("data-mini"), 10) || 0;
        const lista = (Array.isArray(p.imagenes) ? p.imagenes.filter(Boolean) : []);
        if (!principal || !lista[i]) return;
        principal.src = lista[i];
        minis.forEach((b) => b.classList.toggle("activa", b === boton));
      });
    });

    let cantidad = 1;
    const display = document.getElementById("ficha-cantidad");
    const botonesCantidad = GO.qsa("[data-ficha-cantidad]");
    function pintarCantidad() {
      if (display) display.textContent = String(cantidad);
      botonesCantidad.forEach((b) => {
        const accion = b.getAttribute("data-ficha-cantidad");
        b.disabled = (accion === "restar" && cantidad <= 1) || (accion === "sumar" && cantidad >= 50);
      });
    }
    botonesCantidad.forEach((boton) => {
      boton.addEventListener("click", () => {
        const accion = boton.getAttribute("data-ficha-cantidad");
        if (accion === "sumar") cantidad = Math.min(50, cantidad + 1);
        if (accion === "restar") cantidad = Math.max(1, cantidad - 1);
        pintarCantidad();
      });
    });
    pintarCantidad();

    const agregar = document.getElementById("ficha-agregar");
    if (agregar) {
      agregar.addEventListener("click", () => {
        if (p.disponible !== true) return;
        GO.estado.agregar(p.id, cantidad, { abrir: true, mensaje: "Sumamos " + cantidad + " × " + p.nombre + " al carrito." });
      });
    }
  }

  GO.alCargar(async function () {
    const cont = document.getElementById("producto-contenido");
    if (!cont) return;
    const slug = new URLSearchParams(window.location.search).get("slug");
    if (!slug) { mostrarNoEncontrado(cont); return; }

    let producto;
    try {
      const { data, error } = await GO.db.from("productos")
        .select("*, categorias(nombre, slug)")
        .eq("slug", slug).eq("visible", true).maybeSingle();
      if (error) throw error;
      producto = data;
    } catch (error) {
      console.error("No se pudo cargar el producto.", error);
      cont.innerHTML =
        '<div class="vacio vacio--pagina"><div class="vacio__icono">' + GO.icono("alerta") + "</div>" +
        '<h1 class="vacio__titulo">No pudimos cargar el producto</h1>' +
        '<p class="vacio__texto">Revisa tu conexión e intenta de nuevo.</p>' +
        '<button type="button" class="btn btn--oscuro" data-reintentar>Reintentar</button></div>';
      return;
    }
    if (!producto) { mostrarNoEncontrado(cont); return; }

    if (GO.seo) {
      GO.seo.producto(producto);
    } else {
      document.title = producto.nombre + (producto.marca ? " · " + producto.marca : "") + " | GO Skin Care & Beauty";
      const meta = document.querySelector('meta[name="description"]');
      if (meta) meta.setAttribute("content", producto.resumen || ("Compra " + producto.nombre + " original en GO Skin Care & Beauty. Pedidos por WhatsApp."));
    }

    cont.innerHTML = htmlFicha(producto);
    conectarFicha(producto);

    // Productos relacionados: misma categoría; si no alcanza, destacados.
    try {
      let relacionados = [];
      if (producto.categoria_id) {
        const { data } = await GO.db.from("productos")
          .select("id, slug, nombre, marca, categoria_id, precio, tamano, imagenes, destacado, disponible, visible, orden, categorias(nombre, slug)")
          .eq("visible", true).eq("categoria_id", producto.categoria_id).neq("id", producto.id)
          .order("orden", { ascending: true }).limit(4);
        relacionados = data || [];
      }
      if (relacionados.length < 4) {
        const { data } = await GO.db.from("productos")
          .select("id, slug, nombre, marca, categoria_id, precio, tamano, imagenes, destacado, disponible, visible, orden, categorias(nombre, slug)")
          .eq("visible", true).eq("destacado", true).neq("id", producto.id)
          .order("orden", { ascending: true }).limit(8);
        const ids = new Set(relacionados.map((p) => p.id));
        (data || []).forEach((p) => { if (relacionados.length < 4 && !ids.has(p.id)) { relacionados.push(p); ids.add(p.id); } });
      }
      const seccion = document.getElementById("relacionados");
      const grid = document.getElementById("relacionados-grid");
      if (seccion && grid && relacionados.length) {
        GO.renderProductos(grid, relacionados.slice(0, 4));
        seccion.hidden = false;
      }
    } catch (error) {
      console.warn("No se pudieron cargar los relacionados.", error);
    }
  });
})();
