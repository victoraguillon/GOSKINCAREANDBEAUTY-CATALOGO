/* ==========================================================================
   GO SKIN CARE & BEAUTY · catálogo con búsqueda, filtros y orden
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;
  let productos = [];
  let categorias = [];
  let categoriaActiva = "todas";
  let textoBusqueda = "";
  let ordenActivo = "relevancia";
  let soloDisponibles = false;

  const $buscar = () => document.getElementById("catalogo-buscar");
  const $grid = () => document.getElementById("catalogo-grid");
  const $chips = () => document.getElementById("catalogo-chips");
  const $conteo = () => document.getElementById("catalogo-conteo");

  function productosFiltrados() {
    const q = GO.normalizar(textoBusqueda);
    let lista = productos.filter((p) => {
      if (categoriaActiva !== "todas") {
        const slug = p.categorias && p.categorias.slug;
        if (slug !== categoriaActiva) return false;
      }
      if (soloDisponibles && !p.disponible) return false;
      if (!q) return true;
      const texto = GO.normalizar([
        p.nombre, p.marca, p.resumen, p.tamano, p.activos, p.tipo_piel,
        p.categorias && p.categorias.nombre,
        Array.isArray(p.preocupaciones) ? p.preocupaciones.join(" ") : ""
      ].join(" "));
      return q.split(/\s+/).every((parte) => texto.includes(parte));
    });
    const porNombre = (a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es");
    if (ordenActivo === "precio-asc") lista.sort((a, b) => Number(a.precio) - Number(b.precio));
    else if (ordenActivo === "precio-desc") lista.sort((a, b) => Number(b.precio) - Number(a.precio));
    else if (ordenActivo === "nombre") lista.sort(porNombre);
    else lista.sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0) || porNombre(a, b));
    return lista;
  }

  function pintarChips() {
    const cont = $chips();
    if (!cont) return;
    const totalPorCategoria = new Map();
    productos.forEach((p) => {
      const slug = p.categorias && p.categorias.slug;
      if (slug) totalPorCategoria.set(slug, (totalPorCategoria.get(slug) || 0) + 1);
    });
    const chips = [{ slug: "todas", nombre: "Todas", total: productos.length }].concat(
      categorias.map((c) => ({ slug: c.slug, nombre: c.nombre, total: totalPorCategoria.get(c.slug) || 0 }))
    );
    cont.innerHTML = chips.map((c) =>
      '<button type="button" class="chip' + (c.slug === categoriaActiva ? " activo" : "") + '" data-categoria="' + GO.esc(c.slug) + '" aria-pressed="' + (c.slug === categoriaActiva ? "true" : "false") + '">' +
      GO.esc(c.nombre) + " <small>" + c.total + "</small></button>"
    ).join("");
  }

  function sincronizarURL() {
    const params = new URLSearchParams();
    if (categoriaActiva !== "todas") params.set("categoria", categoriaActiva);
    if (textoBusqueda.trim()) params.set("q", textoBusqueda.trim());
    if (ordenActivo !== "relevancia") params.set("orden", ordenActivo);
    if (soloDisponibles) params.set("disponibles", "1");
    const query = params.toString();
    try { history.replaceState(null, "", "catalogo.html" + (query ? "?" + query : "")); } catch (e) { /* nada */ }
  }

  function pintarProductos() {
    const grid = $grid();
    const conteo = $conteo();
    if (!grid) return;
    const lista = productosFiltrados();
    if (conteo) {
      conteo.innerHTML = "Mostrando <strong>" + lista.length + "</strong> de <strong>" + productos.length + "</strong> " + (productos.length === 1 ? "producto" : "productos");
    }
    if (!lista.length) {
      const hayFiltros = categoriaActiva !== "todas" || textoBusqueda.trim() || soloDisponibles;
      grid.innerHTML =
        '<div class="vacio vacio--pagina" style="grid-column:1/-1">' +
          '<div class="vacio__icono">' + GO.icono("buscar") + "</div>" +
          '<h3 class="vacio__titulo">' + (hayFiltros ? "No encontramos productos con esos filtros" : "Todavía no hay productos publicados") + "</h3>" +
          '<p class="vacio__texto">' + (hayFiltros ? "Prueba con otra palabra, cambia de categoría o mira todo el catálogo." : "Estamos actualizando la tienda. Escríbenos por WhatsApp y te asesoramos con tu rutina.") + "</p>" +
          (hayFiltros ? '<button type="button" class="btn btn--oscuro" data-reset-catalogo>Ver todo el catálogo</button>' : '<a class="btn btn--wa" data-wa target="_blank" rel="noopener">' + GO.icono("wa") + " Escríbenos por WhatsApp</a>") +
        "</div>";
      GO.aplicarEnlacesWa(grid);
      return;
    }
    GO.renderProductos(grid, lista, { mostrarCategoria: true });
  }

  function actualizar() {
    pintarChips();
    pintarProductos();
    sincronizarURL();
  }

  function resetearFiltros() {
    categoriaActiva = "todas";
    textoBusqueda = "";
    ordenActivo = "relevancia";
    soloDisponibles = false;
    const buscar = $buscar();
    if (buscar) buscar.value = "";
    const orden = document.getElementById("catalogo-orden");
    if (orden) orden.value = "relevancia";
    const disp = document.getElementById("catalogo-disponibles");
    if (disp) disp.checked = false;
    const limpiar = document.getElementById("catalogo-limpiar");
    if (limpiar) limpiar.hidden = true;
    actualizar();
  }

  function eventos() {
    const buscar = $buscar();
    const limpiar = document.getElementById("catalogo-limpiar");
    const orden = document.getElementById("catalogo-orden");
    const disp = document.getElementById("catalogo-disponibles");
    const chips = $chips();
    const grid = $grid();

    const aplicarBusqueda = GO.debounce(function () {
      textoBusqueda = buscar ? buscar.value : "";
      if (limpiar) limpiar.hidden = !textoBusqueda;
      pintarProductos();
      sincronizarURL();
    }, 140);

    if (buscar) {
      buscar.addEventListener("input", aplicarBusqueda);
      buscar.addEventListener("keydown", (e) => { if (e.key === "Escape") { buscar.value = ""; aplicarBusqueda(); } });
    }
    if (limpiar) {
      limpiar.addEventListener("click", () => {
        if (!buscar) return;
        buscar.value = "";
        textoBusqueda = "";
        limpiar.hidden = true;
        pintarProductos();
        sincronizarURL();
        buscar.focus();
      });
    }
    if (orden) {
      orden.addEventListener("change", () => { ordenActivo = orden.value; pintarProductos(); sincronizarURL(); });
    }
    if (disp) {
      disp.addEventListener("change", () => { soloDisponibles = disp.checked; pintarProductos(); sincronizarURL(); });
    }
    if (chips) {
      chips.addEventListener("click", (e) => {
        const boton = e.target.closest("[data-categoria]");
        if (!boton) return;
        categoriaActiva = boton.getAttribute("data-categoria") || "todas";
        actualizar();
      });
    }
    if (grid) {
      grid.addEventListener("click", (e) => {
        if (e.target.closest("[data-reset-catalogo]")) resetearFiltros();
      });
    }
  }

  GO.alCargar(async function () {
    const params = new URLSearchParams(window.location.search);
    categoriaActiva = params.get("categoria") || "todas";
    textoBusqueda = params.get("q") || "";
    ordenActivo = params.get("orden") || "relevancia";
    soloDisponibles = params.get("disponibles") === "1";

    const buscar = $buscar();
    const orden = document.getElementById("catalogo-orden");
    const disp = document.getElementById("catalogo-disponibles");
    const limpiar = document.getElementById("catalogo-limpiar");
    if (buscar) buscar.value = textoBusqueda;
    if (limpiar) limpiar.hidden = !textoBusqueda;
    if (orden && ["relevancia", "precio-asc", "precio-desc", "nombre"].includes(ordenActivo)) orden.value = ordenActivo;
    else ordenActivo = "relevancia";
    if (disp) disp.checked = soloDisponibles;

    eventos();

    const grid = $grid();
    if (grid) {
      grid.innerHTML = Array.from({ length: 8 }, () =>
        '<div><div class="esqueleto esqueleto--foto"></div><div class="esqueleto esqueleto--linea esqueleto--corta"></div><div class="esqueleto esqueleto--linea esqueleto--media"></div></div>'
      ).join("");
    }

    try {
      const [resProductos, resCategorias] = await Promise.all([
        GO.db.from("productos")
          .select("id, slug, nombre, marca, categoria_id, precio, tamano, resumen, activos, tipo_piel, preocupaciones, imagenes, destacado, disponible, visible, orden, categorias(nombre, slug)")
          .eq("visible", true).order("orden", { ascending: true }),
        GO.db.from("categorias").select("id, nombre, slug, orden, visible").eq("visible", true).order("orden", { ascending: true })
      ]);
      if (resProductos.error) throw resProductos.error;
      if (resCategorias.error) throw resCategorias.error;
      productos = resProductos.data || [];
      categorias = resCategorias.data || [];
      if (categoriaActiva !== "todas" && !categorias.some((c) => c.slug === categoriaActiva)) categoriaActiva = "todas";
      pintarChips();
      pintarProductos();
    } catch (error) {
      console.error("No se pudo cargar el catálogo.", error);
      if (grid) {
        grid.innerHTML =
          '<div class="vacio" style="grid-column:1/-1"><div class="vacio__icono">' + GO.icono("alerta") + "</div>" +
          '<h3 class="vacio__titulo">No pudimos cargar el catálogo</h3>' +
          '<p class="vacio__texto">Revisa tu conexión e intenta de nuevo.</p>' +
          '<button type="button" class="btn btn--oscuro" onclick="window.location.reload()">Reintentar</button></div>';
      }
    }
    GO.observarRevelar(document);
  });
})();
