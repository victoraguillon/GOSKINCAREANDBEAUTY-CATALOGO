/* ==========================================================================
   GO SKIN CARE & BEAUTY · tarjetas de producto reutilizables
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;

  GO.htmlProductoCard = function (producto, opciones) {
    opciones = opciones || {};
    const agotado = producto.disponible !== true;
    const id = GO.esc(producto.id);
    const nombre = GO.esc(producto.nombre);
    const slug = producto.slug || "";
    const url = GO.esc(GO.urlProducto(slug));
    const imagen = GO.esc(GO.imagen(producto));
    const favorito = GO.estado && GO.estado.esFavorito(producto.id);
    const etiqueta = agotado
      ? '<span class="producto-card__etiqueta">Agotado</span>'
      : (producto.destacado ? '<span class="producto-card__etiqueta producto-card__etiqueta--suave">Destacado</span>' : "");
    const accion = agotado
      ? '<a class="producto-card__agregar producto-card__agregar--ver" href="' + url + '">Ver detalles ' + GO.icono("flecha") + "</a>"
      : '<button type="button" class="producto-card__agregar" data-agregar="' + id + '" data-abrir="0" aria-label="Sumar ' + nombre + ' al carrito">' + GO.icono("mas") + " Sumar al carrito</button>";
    const categoria = producto.categorias && producto.categorias.nombre
      ? '<span class="producto-card__marca">' + GO.esc(producto.marca || "") + (opciones.mostrarCategoria ? " · " + GO.esc(producto.categorias.nombre) : "") + "</span>"
      : '<span class="producto-card__marca">' + GO.esc(producto.marca || "GO Essentials") + "</span>";
    return (
      '<article class="producto-card' + (agotado ? " producto-card--agotado" : "") + '" data-producto="' + id + '">' +
        '<div class="producto-card__media">' +
          '<a class="producto-card__foto" href="' + url + '" aria-label="Ver ' + nombre + '"><img src="' + imagen + '" alt="' + nombre + '" loading="lazy"></a>' +
          etiqueta +
          '<button type="button" class="fav-btn" data-fav="' + id + '" aria-pressed="' + (favorito ? "true" : "false") + '" aria-label="' + (favorito ? "Quitar de favoritos" : "Sumar a favoritos") + '" title="' + (favorito ? "Quitar de favoritos" : "Sumar a favoritos") + '">' + GO.icono("corazon") + "</button>" +
          accion +
        "</div>" +
        '<div class="producto-card__cuerpo">' +
          categoria +
          '<h3 class="producto-card__nombre"><a href="' + url + '">' + nombre + "</a></h3>" +
          '<div class="producto-card__pie">' +
            '<span class="producto-card__precio">' + GO.dinero(producto.precio) + "</span>" +
            (producto.tamano ? '<span class="producto-card__tamano">' + GO.esc(producto.tamano) + "</span>" : "") +
          "</div>" +
        "</div>" +
      "</article>"
    );
  };

  GO.renderProductos = function (contenedor, productos, opciones) {
    if (!contenedor) return;
    contenedor.innerHTML = (productos || []).map((p) => GO.htmlProductoCard(p, opciones)).join("");
    if (GO.estado && typeof GO.estado.actualizarBotonesFavoritos === "function") GO.estado.actualizarBotonesFavoritos();
  };
})();
