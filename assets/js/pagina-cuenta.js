/* ==========================================================================
   GO SKIN CARE & BEAUTY · página de cuenta (acceso, pedidos, favoritos, datos)
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;

  const $ = (id) => document.getElementById(id);
  let pestanaCuenta = "pedidos";
  let pedidosCargados = false;
  let favoritosSeq = 0;

  const NOMBRE_ROL = {
    cliente: "Cliente",
    admin: "Administradora",
    superadmin: "Superadministradora"
  };

  function esAdmin(perfil) {
    return !!(perfil && perfil.estado === "aprobado" && (perfil.rol === "admin" || perfil.rol === "superadmin"));
  }

  /* ---------- Avisos del acceso ---------- */

  function avisoAcceso(mensaje, tipo) {
    const caja = $("acceso-aviso");
    if (!caja) return;
    if (!mensaje) { caja.hidden = true; caja.innerHTML = ""; return; }
    caja.hidden = false;
    caja.className = "aviso-caja aviso-caja--" + (tipo || "info");
    caja.style.marginTop = "1rem";
    caja.innerHTML = GO.icono(tipo === "exito" ? "check" : (tipo === "error" ? "alerta" : "info")) + "<span>" + GO.esc(mensaje) + "</span>";
  }

  const MODOS_ACCESO = {
    ingresar: {
      titulo: "Ingresa a tu cuenta",
      bajada: "Guarda tus favoritos y revisa tus pedidos desde cualquier dispositivo."
    },
    registrar: {
      titulo: "Crea tu cuenta",
      bajada: "Es rápido y opcional: con una cuenta conservas tu carrito, tus favoritos y el historial de pedidos."
    },
    recuperar: {
      titulo: "Recupera tu contraseña",
      bajada: "Escribe tu correo y te enviamos un enlace para elegir una contraseña nueva."
    },
    "nueva-clave": {
      titulo: "Elige una contraseña nueva",
      bajada: "Escribe y confirma la contraseña que quieres usar desde ahora."
    }
  };

  function pestanaAcceso(cual) {
    if (!MODOS_ACCESO[cual]) cual = "ingresar";
    const conPestanas = cual === "ingresar" || cual === "registrar";
    const pestanas = $("acceso-pestanas");
    if (pestanas) pestanas.hidden = !conPestanas;
    GO.qsa("[data-pestana-acceso]").forEach((b) => {
      const activo = b.getAttribute("data-pestana-acceso") === cual;
      b.setAttribute("aria-selected", activo ? "true" : "false");
      b.classList.toggle("activo", activo);
      b.tabIndex = activo ? 0 : -1;
    });
    [["form-ingresar", "ingresar"], ["form-registrar", "registrar"], ["form-recuperar", "recuperar"], ["form-nueva-clave", "nueva-clave"]].forEach(function (par) {
      const form = $(par[0]);
      if (form) form.hidden = par[1] !== cual;
    });
    const info = MODOS_ACCESO[cual];
    const titulo = $("acceso-titulo");
    const bajada = $("acceso-bajada");
    if (titulo) titulo.textContent = info.titulo;
    if (bajada) bajada.textContent = info.bajada;
    if (cual !== "nueva-clave") avisoAcceso("");
  }

  function limpiarHash() {
    try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* nada */ }
  }

  function mensajeErrorEnlace(codigo) {
    const c = String(codigo || "").toLowerCase();
    if (c.indexOf("expired") !== -1 || c.indexOf("otp") !== -1) {
      return "El enlace para cambiar la contraseña ya venció o se usó antes. Solicita uno nuevo.";
    }
    return "El enlace para cambiar la contraseña no es válido. Solicita uno nuevo.";
  }

  /* ---------- Botones de mostrar contraseña ---------- */

  function conectarVerClaves() {
    GO.qsa("[data-ver-clave]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const input = document.getElementById(boton.getAttribute("data-ver-clave"));
        if (!input) return;
        const mostrar = input.type === "password";
        input.type = mostrar ? "text" : "password";
        boton.innerHTML = GO.icono(mostrar ? "ojo_off" : "ojo");
        boton.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");
        boton.setAttribute("aria-pressed", mostrar ? "true" : "false");
      });
    });
  }

  /* ---------- Acceso ---------- */

  function conectarAcceso() {
    GO.qsa("[data-pestana-acceso]").forEach((boton) => {
      boton.addEventListener("click", () => pestanaAcceso(boton.getAttribute("data-pestana-acceso")));
    });

    const fIngresar = $("form-ingresar");
    if (fIngresar) {
      fIngresar.addEventListener("submit", async function (evento) {
        evento.preventDefault();
        avisoAcceso("");
        const email = fIngresar.querySelector('[name="email"]').value.trim();
        const password = fIngresar.querySelector('[name="password"]').value;
        if (!email || !password) { avisoAcceso("Completa tu correo y contraseña.", "error"); return; }
        const boton = fIngresar.querySelector('button[type="submit"]');
        boton.disabled = true;
        boton.setAttribute("aria-busy", "true");
        try {
          await GO.estado.ingresar(email, password);
          GO.toast("¡Qué gusto verte de nuevo!");
          // go:sesion vuelve a pintar la página.
        } catch (error) {
          avisoAcceso(GO.estado.mensajeAuth(error), "error");
          boton.disabled = false;
          boton.removeAttribute("aria-busy");
        }
      });
    }

    const fRegistrar = $("form-registrar");
    if (fRegistrar) {
      fRegistrar.addEventListener("submit", async function (evento) {
        evento.preventDefault();
        avisoAcceso("");
        const nombre = fRegistrar.querySelector('[name="nombre"]').value.trim();
        const email = fRegistrar.querySelector('[name="email"]').value.trim();
        const password = fRegistrar.querySelector('[name="password"]').value;
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { avisoAcceso("Revisa que el correo esté bien escrito.", "error"); return; }
        if (password.length < 6) { avisoAcceso("La contraseña debe tener al menos 6 caracteres.", "error"); return; }
        const boton = fRegistrar.querySelector('button[type="submit"]');
        boton.disabled = true;
        boton.setAttribute("aria-busy", "true");
        try {
          const data = await GO.estado.registrar(email, password, nombre);
          if (data && data.session) {
            GO.toast("¡Bienvenida a GO Skin Care & Beauty!");
            fRegistrar.reset();
          } else {
            // El proyecto puede pedir confirmación por correo.
            pestanaAcceso("ingresar");
            avisoAcceso("Te enviamos un correo para confirmar tu cuenta. Abre el enlace del mensaje y después ingresa con tu contraseña. Si no lo encuentras, revisa spam.", "info");
          }
        } catch (error) {
          avisoAcceso(GO.estado.mensajeAuth(error), "error");
        }
        boton.disabled = false;
        boton.removeAttribute("aria-busy");
      });
    }

    const irRecuperar = $("ir-recuperar");
    if (irRecuperar) {
      irRecuperar.addEventListener("click", function () {
        pestanaAcceso("recuperar");
        const campo = $("recuperar-email");
        const emailIngresado = fIngresar ? fIngresar.querySelector('[name="email"]').value.trim() : "";
        if (campo && emailIngresado && !campo.value) campo.value = emailIngresado;
        if (campo) { try { campo.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
      });
    }

    GO.qsa("[data-volver-ingresar]").forEach(function (boton) {
      boton.addEventListener("click", function () {
        pestanaAcceso("ingresar");
        const campo = $("ingresar-email");
        if (campo) { try { campo.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
      });
    });

    const fRecuperar = $("form-recuperar");
    if (fRecuperar) {
      fRecuperar.addEventListener("submit", async function (evento) {
        evento.preventDefault();
        avisoAcceso("");
        const email = fRecuperar.querySelector('[name="email"]').value.trim();
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          avisoAcceso("Revisa que el correo esté bien escrito.", "error");
          return;
        }
        const boton = fRecuperar.querySelector('button[type="submit"]');
        boton.disabled = true;
        boton.setAttribute("aria-busy", "true");
        try {
          await GO.estado.solicitarRecuperacion(email);
          avisoAcceso("Si existe una cuenta con ese correo, te enviamos un enlace para cambiar la contraseña. Revisa tu bandeja de entrada y la carpeta de spam. El enlace vence en una hora.", "exito");
        } catch (error) {
          avisoAcceso(GO.estado.mensajeAuth(error), "error");
        }
        boton.disabled = false;
        boton.removeAttribute("aria-busy");
      });
    }

    const fNueva = $("form-nueva-clave");
    if (fNueva) {
      fNueva.addEventListener("submit", async function (evento) {
        evento.preventDefault();
        avisoAcceso("");
        const clave = fNueva.querySelector('[name="password"]').value;
        const clave2 = fNueva.querySelector('[name="password2"]').value;
        if (clave.length < 6) { avisoAcceso("La contraseña debe tener al menos 6 caracteres.", "error"); return; }
        if (clave !== clave2) { avisoAcceso("Las dos contraseñas no coinciden. Escríbelas de nuevo.", "error"); return; }
        const boton = fNueva.querySelector('button[type="submit"]');
        boton.disabled = true;
        boton.setAttribute("aria-busy", "true");
        try {
          await GO.estado.actualizarClave(clave);
          fNueva.reset();
          GO.recuperacionActiva = false;
          limpiarHash();
          await GO.estado.salir();
          pestanaAcceso("ingresar");
          avisoAcceso("Tu contraseña quedó actualizada. Ingresa con tu correo y la nueva contraseña.", "exito");
          GO.toast("Contraseña actualizada.");
        } catch (error) {
          const mensaje = GO.estado.mensajeAuth(error);
          if (/auth session missing|session.*missing|expired|invalid.*token|token.*invalid/i.test(String((error && error.message) || ""))) {
            GO.recuperacionActiva = false;
            pestanaAcceso("recuperar");
            avisoAcceso(mensaje, "error");
          } else {
            avisoAcceso(mensaje, "error");
          }
        }
        boton.disabled = false;
        boton.removeAttribute("aria-busy");
      });
    }

    GO.qsa("[data-cancelar-recuperacion]").forEach(function (boton) {
      boton.addEventListener("click", async function () {
        boton.disabled = true;
        GO.recuperacionActiva = false;
        limpiarHash();
        try { await GO.estado.salir(); } catch (e) { /* seguimos */ }
        pestanaAcceso("ingresar");
        boton.disabled = false;
      });
    });

    conectarVerClaves();
    // Si la página abrió desde un enlace de recuperación, el hash ya no hace falta.
    if (GO.recuperacionActiva) limpiarHash();
  }

  /* ---------- Panel: pestañas ---------- */

  function activarPestana(cual, opciones) {
    opciones = opciones || {};
    const validas = ["pedidos", "favoritos", "datos"];
    if (!validas.includes(cual)) cual = "pedidos";
    pestanaCuenta = cual;
    GO.qsa("[data-pestana-cuenta]").forEach((b) => {
      const activo = b.getAttribute("data-pestana-cuenta") === cual;
      b.classList.toggle("activo", activo);
      b.setAttribute("aria-selected", activo ? "true" : "false");
      b.tabIndex = activo ? 0 : -1;
    });
    GO.qsa("[data-panel-cuenta]").forEach((panel) => {
      panel.hidden = panel.getAttribute("data-panel-cuenta") !== cual;
    });
    try { history.replaceState(null, "", "#" + cual); } catch (e) { /* nada */ }
    if (cual === "pedidos") cargarPedidos(opciones.forzar === true);
    else if (cual === "favoritos") renderFavoritos();
    else if (cual === "datos") refrescarDatos();
  }

  function conectarPestanas() {
    GO.qsa("[data-pestana-cuenta]").forEach((boton) => {
      boton.addEventListener("click", () => activarPestana(boton.getAttribute("data-pestana-cuenta")));
    });
    const salir = $("cuenta-salir");
    if (salir) {
      salir.addEventListener("click", async function () {
        salir.disabled = true;
        try {
          await GO.estado.salir();
          GO.toast("Cerraste sesión. ¡Hasta pronto!");
          pestanaAcceso("ingresar");
        } catch (error) {
          GO.toast(GO.errorMsg(error), "error");
        }
        salir.disabled = false;
      });
    }
  }

  /* ---------- Panel: cabecera ---------- */

  function pintarCabecera() {
    const perfil = (GO.sesion && GO.sesion.perfil) || {};
    const nombre = (perfil.nombre || "").trim();
    const hola = $("cuenta-hola");
    if (hola) hola.innerHTML = nombre ? "Hola, <em>" + GO.esc(nombre.split(/\s+/)[0]) + "</em>" : "Hola, <em>qué gusto verte</em>";
    const email = $("cuenta-email");
    if (email) email.textContent = perfil.email || (GO.sesion.user && GO.sesion.user.email) || "";
    const rol = $("cuenta-rol");
    if (rol) {
      rol.textContent = NOMBRE_ROL[perfil.rol] || "Cliente";
      rol.className = "estado-pill " + (perfil.rol === "cliente" ? "estado-pill--aprobado" : "estado-pill--pendiente");
      rol.hidden = false;
    }
    const bloqueo = $("cuenta-bloqueo");
    if (bloqueo) {
      bloqueo.hidden = perfil.estado !== "bloqueado";
    }
  }

  /* ---------- Panel: pedidos ---------- */

  function htmlPedido(p) {
    const items = Array.isArray(p.items) ? p.items : [];
    const lineas = items.map((item) =>
      "<li><span>" + GO.esc(item.cantidad) + " × " + GO.esc(item.nombre) + (item.tamano ? " <small>(" + GO.esc(item.tamano) + ")</small>" : "") + "</span><span>" + GO.dinero(item.subtotal) + "</span></li>"
    ).join("");
    return (
      '<article class="pedido-card">' +
        '<div class="pedido-card__cabeza">' +
          '<span class="pedido-card__codigo">' + GO.esc(p.codigo) + "</span>" +
          '<span class="pedido-card__fecha">' + GO.esc(GO.fecha(p.creado_en)) + "</span>" +
          '<span class="estado-pill estado-pill--' + GO.esc(p.estado) + '">' + GO.esc(GO.estadoEtiqueta(p.estado)) + "</span>" +
        "</div>" +
        '<ul class="pedido-card__items">' + lineas + "</ul>" +
        (p.nota ? '<p class="pedido-card__nota">Nota: ' + GO.esc(p.nota) + "</p>" : "") +
        '<div class="pedido-card__pie">' +
          '<span class="pedido-card__total">Total <strong>' + GO.dinero(p.total) + "</strong></span>" +
          '<span class="resumen__nota" style="margin:0">Envío y pago coordinados por WhatsApp</span>' +
        "</div>" +
      "</article>"
    );
  }

  async function cargarPedidos(forzar) {
    const cont = $("panel-pedidos");
    if (!cont || !GO.sesion.user) return;
    if (pedidosCargados && !forzar) return;
    cont.innerHTML = '<div class="adm-cargando" style="min-height:22vh"><div class="adm-spinner"></div><span>Cargando tus pedidos…</span></div>';
    try {
      const { data, error } = await GO.db.from("pedidos")
        .select("codigo, items, total, estado, nota, creado_en")
        .eq("user_id", GO.sesion.user.id)
        .order("creado_en", { ascending: false })
        .limit(60);
      if (error) throw error;
      pedidosCargados = true;
      const pedidos = data || [];
      if (!pedidos.length) {
        cont.innerHTML =
          '<div class="vacio"><div class="vacio__icono">' + GO.icono("pedidos") + "</div>" +
          '<h3 class="vacio__titulo">Todavía no tienes pedidos</h3>' +
          '<p class="vacio__texto">Cuando concretes tu primera compra por WhatsApp, la vas a ver acá con su código y estado.</p>' +
          '<a class="btn btn--oscuro" href="catalogo.html">Explorar el catálogo</a></div>';
        return;
      }
      cont.innerHTML = '<div class="pedidos-lista">' + pedidos.map(htmlPedido).join("") + "</div>";
    } catch (error) {
      cont.innerHTML =
        '<div class="vacio"><div class="vacio__icono">' + GO.icono("alerta") + "</div>" +
        '<h3 class="vacio__titulo">No pudimos cargar tus pedidos</h3>' +
        '<p class="vacio__texto">' + GO.esc(GO.errorMsg(error)) + "</p>" +
        '<button type="button" class="btn btn--oscuro" data-reintentar-pedidos>Reintentar</button></div>';
      const boton = cont.querySelector("[data-reintentar-pedidos]");
      if (boton) boton.addEventListener("click", () => cargarPedidos(true));
    }
  }

  /* ---------- Panel: favoritos ---------- */

  async function renderFavoritos() {
    const cont = $("panel-favoritos");
    if (!cont) return;
    const seq = ++favoritosSeq;
    const ids = GO.estado.favoritos();
    if (!ids.length) {
      cont.innerHTML =
        '<div class="vacio"><div class="vacio__icono">' + GO.icono("corazon") + "</div>" +
        '<h3 class="vacio__titulo">Tu lista de deseos está vacía</h3>' +
        '<p class="vacio__texto">Toca el corazón en cualquier producto para guardarlo acá y encontrarlo cuando quieras.</p>' +
        '<a class="btn btn--oscuro" href="catalogo.html">Descubrir productos</a></div>';
      return;
    }
    cont.innerHTML = '<div class="adm-cargando" style="min-height:22vh"><div class="adm-spinner"></div><span>Cargando tus favoritos…</span></div>';
    try {
      const { data, error } = await GO.db.from("productos")
        .select("id, slug, nombre, marca, categoria_id, precio, tamano, imagenes, destacado, disponible, visible, orden, categorias(nombre, slug)")
        .in("id", ids).eq("visible", true).order("orden", { ascending: true });
      if (error) throw error;
      if (seq !== favoritosSeq) return;
      const lista = data || [];
      if (!lista.length) {
        cont.innerHTML =
          '<div class="vacio"><div class="vacio__icono">' + GO.icono("corazon") + "</div>" +
          '<h3 class="vacio__titulo">Tus favoritos ya no están publicados</h3>' +
          '<p class="vacio__texto">Puede que hayamos renovado el catálogo. Explora los productos disponibles.</p>' +
          '<a class="btn btn--oscuro" href="catalogo.html">Ver el catálogo</a></div>';
        return;
      }
      cont.innerHTML = '<p class="resumen__nota" style="margin:0 0 1rem">' + lista.length + (lista.length === 1 ? " producto guardado" : " productos guardados") + ". Toca el corazón para quitarlos de la lista.</p>" +
        '<div class="productos-grid" id="favoritos-grid"></div>';
      GO.renderProductos($("favoritos-grid"), lista, { mostrarCategoria: true });
    } catch (error) {
      if (seq !== favoritosSeq) return;
      cont.innerHTML =
        '<div class="vacio"><div class="vacio__icono">' + GO.icono("alerta") + "</div>" +
        '<h3 class="vacio__titulo">No pudimos cargar tus favoritos</h3>' +
        '<p class="vacio__texto">' + GO.esc(GO.errorMsg(error)) + "</p>" +
        '<button type="button" class="btn btn--oscuro" data-reintentar-favoritos>Reintentar</button></div>';
      const boton = cont.querySelector("[data-reintentar-favoritos]");
      if (boton) boton.addEventListener("click", renderFavoritos);
    }
  }

  /* ---------- Panel: datos y solicitud de admin ---------- */

  async function refrescarDatos() {
    const perfil = GO.sesion.perfil || {};
    const nombre = $("datos-nombre");
    const telefono = $("datos-telefono");
    const email = $("datos-email");
    if (nombre && document.activeElement !== nombre) nombre.value = perfil.nombre || "";
    if (telefono && document.activeElement !== telefono) telefono.value = perfil.telefono || "";
    if (email) email.value = perfil.email || (GO.sesion.user && GO.sesion.user.email) || "";
    pintarBloqueoAdmin(perfil);

    // Actualizamos el perfil por si cambió el rol o el estado (p. ej. aprobación de admin).
    try {
      const { data, error } = await GO.db.from("perfiles")
        .select("id, email, nombre, telefono, rol, estado")
        .eq("id", GO.sesion.user.id).maybeSingle();
      if (!error && data) {
        const cambioRol = GO.sesion.perfil && (GO.sesion.perfil.rol !== data.rol || GO.sesion.perfil.estado !== data.estado);
        GO.sesion.perfil = data;
        pintarCabecera();
        pintarBloqueoAdmin(data);
        if (cambioRol) GO.actualizarCabeceraSesion();
      }
    } catch (e) { /* sin conexión: seguimos con lo que tenemos */ }
  }

  function pintarBloqueoAdmin(perfil) {
    const caja = $("solicitud-admin-caja");
    if (!caja) return;
    if (esAdmin(perfil)) {
      caja.innerHTML =
        '<h3>Panel administrativo</h3>' +
        '<p>Tu cuenta tiene acceso al panel para gestionar productos, pedidos y ajustes de la tienda.</p>' +
        '<a class="btn btn--oscuro" href="admin.html">' + GO.icono("escudo") + " Ir al panel administrativo</a>";
      return;
    }
    if (perfil.estado === "bloqueado") {
      caja.innerHTML =
        '<h3>¿Trabajas con nosotros?</h3>' +
        '<p>Tu cuenta está bloqueada, así que no podemos recibir solicitudes de acceso desde acá. Escríbenos por WhatsApp y lo revisamos.</p>' +
        '<a class="btn btn--wa" data-wa target="_blank" rel="noopener">' + GO.icono("wa") + " Escribir por WhatsApp</a>";
      GO.aplicarEnlacesWa(caja);
      return;
    }
    caja.innerHTML =
      '<h3>¿Trabajas con nosotros?</h3>' +
      '<p>Si formas parte del equipo de GO Skin Care &amp; Beauty, puedes solicitar acceso al panel administrativo. La administradora principal revisa y aprueba cada solicitud.</p>' +
      '<div class="cuenta-bloque__acciones"><button type="button" class="btn btn--claro" id="btn-solicitar-admin">' + GO.icono("escudo") + " Solicitar acceso al panel</button></div>" +
      '<div id="solicitud-admin-respuesta" style="margin-top:.85rem"></div>';
    const boton = $("btn-solicitar-admin");
    if (boton) {
      boton.addEventListener("click", async function () {
        boton.disabled = true;
        boton.setAttribute("aria-busy", "true");
        boton.textContent = "Enviando solicitud…";
        try {
          const { data, error } = await GO.db.rpc("solicitar_acceso_admin", { p_mensaje: "Solicito acceso al panel administrativo para gestionar la tienda." });
          if (error) throw error;
          const respuesta = $("solicitud-admin-respuesta");
          if (respuesta) {
            respuesta.className = "aviso-caja aviso-caja--" + (data && data.estado === "aprobada" ? "exito" : "info");
            respuesta.innerHTML = GO.icono(data && data.estado === "aprobada" ? "check" : "reloj") + "<span>" + GO.esc((data && data.mensaje) || "Solicitud enviada.") + "</span>";
          }
          GO.toast(data && data.estado === "aprobada" ? "Ya tienes acceso al panel." : "Solicitud enviada. Te avisamos cuando la aprueben.");
          boton.hidden = true;
          if (data && data.estado === "aprobada") setTimeout(refrescarDatos, 400);
        } catch (error) {
          GO.toast(GO.errorMsg(error), "error");
          boton.disabled = false;
          boton.removeAttribute("aria-busy");
          boton.innerHTML = GO.icono("escudo") + " Solicitar acceso al panel";
        }
      });
    }
  }

  function conectarDatos() {
    const form = $("form-datos");
    if (!form) return;
    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      const nombre = form.querySelector('[name="nombre"]').value.trim();
      const telefono = form.querySelector('[name="telefono"]').value.trim();
      const boton = form.querySelector('button[type="submit"]');
      boton.disabled = true;
      boton.setAttribute("aria-busy", "true");
      try {
        await GO.estado.actualizarPerfil({ nombre, telefono });
        GO.toast("Tus datos quedaron guardados.");
        pintarCabecera();
      } catch (error) {
        GO.toast(GO.errorMsg(error), "error");
      }
      boton.disabled = false;
      boton.removeAttribute("aria-busy");
    });
  }

  /* ---------- Pintado general según la sesión ---------- */

  function mostrar(seccion) {
    const acceso = $("cuenta-acceso");
    const panel = $("cuenta-panel");
    const cargando = $("cuenta-cargando");
    if (cargando) cargando.hidden = true;
    if (acceso) acceso.hidden = seccion !== "acceso";
    if (panel) panel.hidden = seccion !== "panel";
  }

  function render() {
    if (GO.recuperacionActiva) {
      mostrar("acceso");
      pedidosCargados = false;
      pestanaAcceso("nueva-clave");
      return;
    }
    if (GO.sesion && GO.sesion.user) {
      mostrar("panel");
      pintarCabecera();
      let inicial = "pedidos";
      const hash = (window.location.hash || "").replace("#", "");
      if (hash === "favoritos" || hash === "datos") inicial = hash;
      activarPestana(inicial);
    } else {
      mostrar("acceso");
      pedidosCargados = false;
      const quiereRecuperar = new URLSearchParams(window.location.search).get("recuperar") === "1" || window.location.hash === "#recuperar";
      pestanaAcceso(quiereRecuperar ? "recuperar" : "ingresar");
    }
  }

  document.addEventListener("go:sesion", function () {
    if (document.body.dataset.pagina !== "cuenta") return;
    if (GO.recuperacionActiva) {
      mostrar("acceso");
      pedidosCargados = false;
      pestanaAcceso("nueva-clave");
    } else if (GO.sesion && GO.sesion.user) {
      render();
    } else {
      pedidosCargados = false;
      mostrar("acceso");
      pestanaAcceso("ingresar");
    }
  });

  document.addEventListener("go:favoritos", function () {
    if (document.body.dataset.pagina !== "cuenta") return;
    if (pestanaCuenta === "favoritos" && GO.sesion && GO.sesion.user) renderFavoritos();
  });

  window.addEventListener("hashchange", function () {
    if (document.body.dataset.pagina !== "cuenta") return;
    const hash = (window.location.hash || "").replace("#", "");
    if (!GO.sesion || !GO.sesion.user) return;
    if (hash === "favoritos" || hash === "datos" || hash === "pedidos") activarPestana(hash);
  });

  GO.alCargar(function () {
    if (document.body.dataset.pagina !== "cuenta") return;
    conectarAcceso();
    conectarPestanas();
    conectarDatos();

    let codigoErrorEnlace = "";
    if (GO.hashRecuperacionConError) {
      const hp = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
      codigoErrorEnlace = hp.get("error_code") || hp.get("error") || "enlace";
      limpiarHash();
    }

    if (codigoErrorEnlace) {
      mostrar("acceso");
      pedidosCargados = false;
      pestanaAcceso("ingresar");
      avisoAcceso(mensajeErrorEnlace(codigoErrorEnlace), "error");
      return;
    }
    if (!GO.recuperacionActiva && window.location.hash === "#registro") {
      pestanaAcceso("registrar");
    }
    render();
  });
})();
