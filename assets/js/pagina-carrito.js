/* ==========================================================================
   GO SKIN CARE & BEAUTY · página del carrito
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;
  const MAX = 50;

  const $estado = () => document.getElementById("carrito-estado");
  const $grid = () => document.getElementById("carrito-grid");
  const $lista = () => document.getElementById("carrito-lista");
  const $resumen = () => document.getElementById("carrito-resumen-cuerpo");
  const $aviso = () => document.getElementById("carrito-aviso");

  function htmlVacio() {
    return (
      '<div class="vacio vacio--pagina">' +
        '<div class="vacio__icono">' + GO.icono("bolsa") + "</div>" +
        '<h2 class="vacio__titulo">Tu carrito está vacío</h2>' +
        '<p class="vacio__texto">Todavía no elegiste nada. Explora el catálogo y arma tu rutina con calma: te acompañamos por WhatsApp si tienes dudas.</p>' +
        '<div class="hero__acciones" style="justify-content:center">' +
          '<a class="btn btn--oscuro" href="catalogo.html">Ver el catálogo</a>' +
          '<a class="btn btn--claro" data-wa target="_blank" rel="noopener">' + GO.icono("wa") + " Pedir asesoría</a>" +
        "</div>" +
      "</div>"
    );
  }

  function htmlLinea(linea) {
    const p = linea.producto;
    const agotado = !p || !p.disponible;
    const nombre = p ? p.nombre : "Producto no disponible";
    const link = p ? GO.urlProducto(p.slug) : "catalogo.html";
    const aviso = !p
      ? "Este producto ya no está publicado. Quítalo para continuar."
      : (!p.disponible ? "Agotado temporalmente. Quítalo o consúltanos por WhatsApp." : "");
    return (
      '<article class="linea-carrito' + (agotado ? " linea-carrito--fuera" : "") + '">' +
        '<a class="linea-carrito__foto" href="' + GO.esc(link) + '" aria-label="Ver ' + GO.esc(nombre) + '">' +
          '<img src="' + GO.esc(p ? GO.imagen(p) : GO.cfg.IMAGEN_FALLBACK) + '" alt="' + GO.esc(nombre) + '" loading="lazy">' +
        "</a>" +
        '<div class="linea-carrito__info">' +
          '<span class="linea-carrito__marca">' + GO.esc(p ? (p.marca || "GO Skin Care") : "GO Skin Care & Beauty") + "</span>" +
          '<h3 class="linea-carrito__nombre"><a href="' + GO.esc(link) + '">' + GO.esc(nombre) + "</a></h3>" +
          '<span class="linea-carrito__meta">' +
            (p ? (p.tamano ? GO.esc(p.tamano) + " · " : "") + GO.dinero(p.precio) + " c/u" : "Sin disponibilidad") +
          "</span>" +
          (aviso ? '<span class="linea-carrito__aviso">' + GO.icono("alerta") + " " + GO.esc(aviso) + "</span>" : "") +
          '<div class="linea-carrito__fila">' +
            '<span class="linea-carrito__precio">' + (p ? GO.dinero(linea.subtotal) : "—") + "</span>" +
            '<div class="linea-carrito__acciones">' +
              '<div class="cantidad" role="group" aria-label="Cantidad de ' + GO.esc(nombre) + '">' +
                '<button type="button" data-carrito-accion="restar" data-id="' + GO.esc(linea.producto_id) + '" aria-label="Restar una unidad"' + (linea.cantidad <= 1 || agotado ? " disabled" : "") + ">" + GO.icono("menos") + "</button>" +
                '<span aria-live="polite">' + linea.cantidad + "</span>" +
                '<button type="button" data-carrito-accion="sumar" data-id="' + GO.esc(linea.producto_id) + '" aria-label="Sumar una unidad"' + (linea.cantidad >= MAX || agotado ? " disabled" : "") + ">" + GO.icono("mas") + "</button>" +
              "</div>" +
              '<button type="button" class="quitar" data-carrito-accion="quitar" data-id="' + GO.esc(linea.producto_id) + '">' + GO.icono("basura") + " Quitar</button>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function htmlResumen(lineas, disponibles, hayProblema, valores) {
    const total = disponibles.reduce((t, l) => t + l.subtotal, 0);
    const unidades = disponibles.reduce((t, l) => t + l.cantidad, 0);
    const nota = valores.nota;
    const nombre = valores.nombre || GO.estado.nombreRecordado() || "";
    return (
      '<div class="resumen__fila"><span>' + unidades + (unidades === 1 ? " artículo" : " artículos") + "</span><strong>" + GO.dinero(total) + "</strong></div>" +
      '<div class="resumen__fila"><span>Envío</span><strong>Se coordina por WhatsApp</strong></div>' +
      '<div class="resumen__fila"><span>Pago</span><strong>Se coordina por WhatsApp</strong></div>' +
      '<div class="resumen__fila resumen__fila--total"><span>Total</span><strong id="carrito-total">' + GO.dinero(total) + "</strong></div>" +
      (hayProblema
        ? '<div class="aviso-caja aviso-caja--error" style="margin-top:1rem">' + GO.icono("alerta") + " <span>Hay productos no disponibles en tu carrito. <button type=\"button\" class=\"enlace-flecha\" data-limpiar-no-disponibles style=\"border:0;padding:0;font-size:inherit\">Quitarlos para continuar</button></span></div>"
        : "") +
      '<div class="campo"><label for="nombre-pedido">Tu nombre (opcional)</label><input id="nombre-pedido" name="nombre" maxlength="120" autocomplete="name" placeholder="Ej. María Pérez" value="' + GO.esc(nombre) + '"></div>' +
      '<div class="campo"><label for="nota-pedido">Nota para el equipo (opcional)</label><textarea id="nota-pedido" name="nota" maxlength="500" placeholder="Ej. Prefiero coordinar la entrega por la tarde.">' + GO.esc(nota) + "</textarea></div>" +
      '<button type="button" class="btn btn--wa btn--bloque" data-revisar-pedido' + (hayProblema || !disponibles.length ? " disabled" : "") + ">" + GO.icono("wa") + " Concretar pedido</button>" +
      '<p class="resumen__nota">Antes de abrir WhatsApp vas a poder revisar tu pedido. Ahí mismo coordinamos el envío y el pago. Precios en USD. Al confirmar aceptas los <a href="terminos.html">Términos y condiciones</a> y la <a href="privacidad.html">Política de privacidad</a>.</p>'
    );
  }

  let renderSeq = 0;

  async function render() {
    const seq = ++renderSeq;
    const estado = $estado();
    const grid = $grid();
    if (!estado || !grid) return;

    if (!GO.estado.items().length) {
      estado.hidden = false;
      grid.hidden = true;
      estado.innerHTML = htmlVacio();
      GO.aplicarEnlacesWa(estado);
      return;
    }

    if (!grid.hidden && $lista() && $lista().children.length) {
      // ya hay contenido visible: mostramos un aviso discreto, no borramos la lista
    } else {
      estado.hidden = false;
      estado.innerHTML = '<div class="adm-cargando" style="min-height:30vh"><div class="adm-spinner"></div><span>Cargando tu carrito…</span></div>';
    }

    let lineas;
    try {
      lineas = await GO.estado.cargarLineas();
    } catch (error) {
      if (seq !== renderSeq) return;
      estado.hidden = false;
      grid.hidden = true;
      estado.innerHTML =
        '<div class="vacio vacio--pagina"><div class="vacio__icono">' + GO.icono("alerta") + "</div>" +
        '<h2 class="vacio__titulo">No pudimos cargar tu carrito</h2>' +
        '<p class="vacio__texto">' + GO.esc(GO.errorMsg(error)) + "</p>" +
        '<button type="button" class="btn btn--oscuro" data-reintentar-carrito>Reintentar</button></div>';
      return;
    }
    if (seq !== renderSeq) return;

    if (!lineas.length) {
      estado.hidden = false;
      grid.hidden = true;
      estado.innerHTML = htmlVacio();
      GO.aplicarEnlacesWa(estado);
      return;
    }

    const disponibles = lineas.filter((l) => l.disponible);
    const hayProblema = lineas.length !== disponibles.length;

    estado.hidden = true;
    estado.innerHTML = "";
    grid.hidden = false;
    // Conservamos lo que la persona ya haya escrito en el resumen.
    const campoNombre = document.getElementById("nombre-pedido");
    const campoNota = document.getElementById("nota-pedido");
    const valores = {
      nombre: campoNombre ? campoNombre.value : "",
      nota: campoNota ? campoNota.value : ""
    };
    if ($lista()) $lista().innerHTML = lineas.map(htmlLinea).join("");
    if ($resumen()) $resumen().innerHTML = htmlResumen(lineas, disponibles, hayProblema, valores);
  }

  // Al cambiar la cantidad o quitar, el carrito del cajón se actualiza solo;
  // nosotros volvemos a pintar la página.
  document.addEventListener("go:carrito", function () {
    if (document.body.dataset.pagina === "carrito") render();
  });

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-reintentar-carrito]")) { render(); return; }
    const limpiar = e.target.closest("[data-limpiar-no-disponibles]");
    if (limpiar) {
      e.preventDefault();
      (async function () {
        try {
          const lineas = await GO.estado.cargarLineas();
          lineas.filter((l) => !l.disponible).forEach((l) => GO.estado.quitar(l.producto_id, { silencioso: true }));
          GO.toast("Quitamos los productos no disponibles.");
        } catch (error) {
          GO.toast(GO.errorMsg(error), "error");
        }
        render();
      })();
      return;
    }
    const revisar = e.target.closest("[data-revisar-pedido]");
    if (revisar) {
      // El clic lo atiende estado.js; si hay productos inválidos, abrirRevision avisa.
      setTimeout(render, 600);
      return;
    }
  });

  // Tras un pedido exitoso el carrito queda vacío: mostramos el estado vacío.
  document.addEventListener("go:pedido", function () { setTimeout(render, 50); });

  GO.alCargar(async function () {
    await render();
  });
})();
