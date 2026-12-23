/* ==========================================================================
   GO SKIN CARE & BEAUTY · revisión y envío de pedidos por WhatsApp
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;

  GO.mensajeProducto = function (producto) {
    const partes = [
      "¡Hola GO Skin Care & Beauty! 👋",
      "Me interesa «" + producto.nombre + "»" + (producto.marca ? " de " + producto.marca : "") + ".",
      (producto.tamano ? "Tamaño: " + producto.tamano + "." : ""),
      "Precio publicado: " + GO.dinero(producto.precio) + " USD.",
      "¿Me ayudas con la disponibilidad y el envío?"
    ].filter(Boolean);
    return partes.join("\n");
  };

  GO.urlProductoWhatsApp = function (producto) {
    return GO.urlWhatsApp(GO.mensajeProducto(producto));
  };

  GO.construirMensajePedido = function (pedido) {
    const items = Array.isArray(pedido.items) ? pedido.items : [];
    const lineas = items.map((item) => {
      const tamano = item.tamano ? " (" + item.tamano + ")" : "";
      return "• " + item.cantidad + " × " + item.nombre + tamano + " — " + GO.dinero(item.subtotal);
    });
    let mensaje = "¡Hola GO Skin Care & Beauty! 👋\n" +
      "Quiero concretar mi pedido *" + pedido.codigo + "*:\n\n" +
      lineas.join("\n") + "\n\n" +
      "*Total: " + GO.dinero(pedido.total) + " USD*";
    if (pedido.cliente_nombre) mensaje += "\nA nombre de: " + pedido.cliente_nombre;
    if (pedido.nota) mensaje += "\nNota: " + pedido.nota;
    mensaje += "\n\nQuedo a la espera para coordinar el envío y el pago. ¡Gracias!";
    return mensaje;
  };

  function htmlLineaRevision(linea) {
    const p = linea.producto;
    return (
      '<div class="revision__item">' +
        '<div class="revision__foto"><img src="' + GO.esc(GO.imagen(p)) + '" alt="' + GO.esc(p.nombre) + '" loading="lazy"></div>' +
        '<div>' +
          '<div class="revision__nombre">' + GO.esc(p.nombre) + "</div>" +
          '<div class="revision__meta">' + linea.cantidad + " × " + GO.dinero(p.precio) + (p.tamano ? " · " + GO.esc(p.tamano) : "") + "</div>" +
        "</div>" +
        '<div class="revision__precio">' + GO.dinero(linea.subtotal) + "</div>" +
      "</div>"
    );
  }

  GO.abrirRevision = async function () {
    if (GO.modal.abierto()) return;
    if (!GO.estado.items().length) {
      GO.toast("Tu carrito está vacío.", "error");
      return;
    }
    let lineas;
    try {
      lineas = await GO.estado.cargarLineas();
    } catch (error) {
      GO.toast(GO.errorMsg(error), "error");
      return;
    }
    const hayProblema = lineas.some((l) => !l.disponible);
    if (hayProblema) {
      GO.toast("Quita los productos no disponibles antes de concretar el pedido.", "error");
      GO.estado.renderCarrito();
      return;
    }
    const total = lineas.reduce((t, l) => t + l.subtotal, 0);
    const notaPrevia = (document.getElementById("nota-pedido") || {}).value || "";
    const nombreCampo = document.getElementById("nombre-pedido");
    const nombreEscrito = nombreCampo ? String(nombreCampo.value || "").trim() : "";
    const nombrePrevio = nombreEscrito || (GO.sesion.perfil && GO.sesion.perfil.nombre) || GO.estado.nombreRecordado();
    const perfil = GO.sesion.perfil || {};
    const html =
      '<h2 class="revision__titulo">Revisa tu pedido</h2>' +
      '<p class="revision__bajada">Confirma los productos y cantidades. Después abriremos WhatsApp con el resumen listo para enviar.</p>' +
      '<div class="revision__lista">' + lineas.map(htmlLineaRevision).join("") + "</div>" +
      '<form id="form-revision" novalidate>' +
        '<div class="campo"><label for="rev-nombre">Tu nombre (opcional)</label><input id="rev-nombre" name="nombre" maxlength="120" autocomplete="name" value="' + GO.esc(nombrePrevio) + '" placeholder="Ej. María Pérez"></div>' +
        '<div class="campo"><label for="rev-nota">Nota para el equipo (opcional)</label><textarea id="rev-nota" name="nota" maxlength="500" placeholder="Ej. Prefiero coordinar la entrega por la tarde.">' + GO.esc(notaPrevia) + "</textarea></div>" +
        '<div id="rev-error" hidden></div>' +
        '<div class="revision__total"><span>Total</span><strong>' + GO.dinero(total) + " USD</strong></div>" +
        '<div class="revision__acciones">' +
          '<button type="submit" class="btn btn--wa btn--bloque" data-confirmar-pedido>' + GO.icono("wa") + " Confirmar y abrir WhatsApp</button>" +
          '<button type="button" class="btn btn--fantasma btn--bloque" data-cerrar-revision>Seguir revisando</button>' +
        "</div>" +
        '<p class="revision__aviso">Guardaremos tu pedido antes de abrir WhatsApp. El envío y el pago se coordinan por ese medio. Al confirmar aceptas los <a href="terminos.html" target="_blank" rel="noopener">Términos y condiciones</a> y la <a href="privacidad.html" target="_blank" rel="noopener">Política de privacidad</a>.</p>' +
      "</form>";

    const caja = GO.modal.abrir(html);
    const cerrar = caja.querySelector("[data-cerrar-revision]");
    if (cerrar) cerrar.addEventListener("click", () => GO.modal.cerrar());
    const form = caja.querySelector("#form-revision");
    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      const boton = form.querySelector("[data-confirmar-pedido]");
      const errorBox = form.querySelector("#rev-error");
      const nombre = (form.querySelector("#rev-nombre").value || "").trim();
      const nota = (form.querySelector("#rev-nota").value || "").trim();
      errorBox.hidden = true;
      boton.disabled = true;
      boton.setAttribute("aria-busy", "true");
      boton.textContent = "Registrando pedido…";

      // La ventana debe abrirse dentro del gesto del usuario.
      let ventana = null;
      try { ventana = window.open("", "_blank"); } catch (e) { ventana = null; }

      try {
        const { data, error } = await GO.db.rpc("crear_pedido", {
          p_items: GO.estado.items().map((item) => ({ producto_id: item.producto_id, cantidad: item.cantidad })),
          p_nota: nota || null,
          p_nombre: nombre || null,
          p_telefono: perfil.telefono || null
        });
        if (error) throw error;
        if (!data || !data.codigo) throw new Error("El pedido se registró, pero no recibimos el código. Escríbenos por WhatsApp.");

        const mensaje = GO.construirMensajePedido(data);
        const url = GO.urlWhatsApp(mensaje);
        GO.estado.recordarNombre(nombre);
        try { localStorage.setItem("go_pedido_nota", nota); } catch (e) { /* nada */ }
        GO.estado.limpiarTrasPedido();
        GO.cerrarCajon();
        if (ventana && !ventana.closed) {
          try { ventana.location.href = url; } catch (e) { /* el botón de éxito queda disponible */ }
        }
        document.dispatchEvent(new CustomEvent("go:pedido", { detail: data }));

        const htmlExito =
          '<div class="exito">' +
            '<div class="exito__icono">' + GO.icono("check") + "</div>" +
            '<h2 class="exito__titulo">¡Pedido registrado!</h2>' +
            '<div class="exito__codigo">' + GO.icono("etiqueta") + " " + GO.esc(data.codigo) + "</div>" +
            '<p class="exito__texto">Abrimos WhatsApp con el resumen de tu pedido. Si la ventana no se abrió, usa el botón de abajo para enviarlo.</p>' +
            '<div class="exito__acciones">' +
              '<a class="btn btn--wa btn--bloque" href="' + GO.esc(url) + '" target="_blank" rel="noopener">' + GO.icono("wa") + " Abrir WhatsApp</a>" +
              '<button type="button" class="btn btn--claro btn--bloque" data-cerrar-exito>Seguir comprando</button>' +
            "</div>" +
            '<p class="exito__nota">Código <b>' + GO.esc(data.codigo) + "</b> · Total " + GO.dinero(data.total) + " USD</p>" +
          "</div>";
        const cajaExito = GO.modal.abrir(htmlExito, { ancho: false });
        const cerrarExito = cajaExito.querySelector("[data-cerrar-exito]");
        if (cerrarExito) cerrarExito.addEventListener("click", () => GO.modal.cerrar());
      } catch (error) {
        if (ventana && !ventana.closed) { try { ventana.close(); } catch (e) { /* nada */ } }
        errorBox.hidden = false;
        errorBox.className = "aviso-caja aviso-caja--error revision__error";
        errorBox.innerHTML = GO.icono("alerta") + " " + GO.esc(GO.errorMsg(error));
        boton.disabled = false;
        boton.removeAttribute("aria-busy");
        boton.innerHTML = GO.icono("wa") + " Confirmar y abrir WhatsApp";
        GO.toast(GO.errorMsg(error), "error");
        GO.estado.renderCarrito();
        document.dispatchEvent(new CustomEvent("go:carrito", { detail: { items: GO.estado.items(), total: GO.estado.contar() } }));
      }
    });
  };
})();
