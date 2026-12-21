/* ==========================================================================
   GO SKIN CARE & BEAUTY · panel administrativo
   Acceso por rol, productos, categorías, pedidos, ajustes y equipo.
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;
  const $ = (id) => document.getElementById(id);
  const esc = GO.esc;
  const icono = GO.icono;
  const RAIZ = () => $("adm-raiz");

  const ESTADOS_PEDIDO = ["pendiente", "confirmado", "entregado", "cancelado"];
  const ROLES = ["cliente", "admin", "superadmin"];
  const ESTADOS_USUARIO = ["pendiente", "aprobado", "bloqueado"];

  const SECCIONES = [
    { id: "inicio", texto: "Inicio", icono: "inicio" },
    { id: "productos", texto: "Productos", icono: "caja" },
    { id: "categorias", texto: "Categorías", icono: "etiqueta" },
    { id: "pedidos", texto: "Pedidos", icono: "pedidos" },
    { id: "ajustes", texto: "Ajustes", icono: "ajustes" },
    { id: "equipo", texto: "Equipo", icono: "usuarios", soloSuper: true }
  ];

  const estado = {
    user: null,
    perfil: null,
    seccion: "inicio",
    busquedaProducto: "",
    filtroProducto: "todos",
    busquedaPedido: "",
    filtroPedido: "todos",
    busquedaEquipo: "",
    pedidosPendientes: 0,
    solicitudesPendientes: 0,
    productos: [],
    categorias: [],
    seq: 0,
    abrirNuevoProducto: false
  };

  const esSuper = () => !!(estado.perfil && estado.perfil.rol === "superadmin" && estado.perfil.estado === "aprobado");
  const esAdminPerfil = (p) => !!(p && p.estado === "aprobado" && (p.rol === "admin" || p.rol === "superadmin"));
  const nombreRol = (rol) => ({ cliente: "Cliente", admin: "Administradora", superadmin: "Superadministradora" }[rol] || rol || "Cliente");
  const nombreEstadoUsuario = (e) => ({ pendiente: "Pendiente", aprobado: "Aprobado", bloqueado: "Bloqueado" }[e] || e || "");
  const seccionesPermitidas = () => SECCIONES.filter((s) => !s.soloSuper || esSuper());

  function marcaHtml() {
    return (
      '<a class="marca" href="index.html" aria-label="GO Skin Care & Beauty, ir a la tienda">' +
        '<img class="marca__logo" src="assets/img/brand/logo-mono.png" alt="GO" width="62" height="34">' +
        '<span class="marca__texto"><span>Skin Care</span><span>&amp; Beauty</span></span>' +
      "</a>"
    );
  }

  function mensajeAuth(error) {
    const m = String((error && (error.message || error.error_description)) || "");
    if (/invalid login credentials/i.test(m)) return "Correo o contraseña incorrectos. Revisa los datos e intenta de nuevo.";
    if (/email not confirmed/i.test(m)) return "Tu correo todavía no está confirmado. Confírmalo desde el enlace del mail o escríbenos por WhatsApp.";
    if (/user already registered/i.test(m)) return "Ya existe una cuenta con este correo. Prueba iniciar sesión.";
    if (/password should be at least/i.test(m)) return "La contraseña debe tener al menos 6 caracteres.";
    if (/unable to validate email/i.test(m)) return "Revisa que el correo esté bien escrito.";
    if (/for security purposes/i.test(m)) return "Espera unos segundos antes de volver a intentarlo.";
    return GO.errorMsg(error);
  }

  function mostrarAviso(id, mensaje, tipo) {
    const caja = $(id);
    if (!caja) return;
    if (!mensaje) { caja.hidden = true; caja.innerHTML = ""; return; }
    caja.hidden = false;
    caja.className = "aviso-caja aviso-caja--" + (tipo || "error");
    caja.innerHTML = icono(tipo === "error" ? "alerta" : (tipo === "exito" ? "check" : "info")) + "<span>" + esc(mensaje) + "</span>";
  }

  function pillPedido(estadoPedido) {
    return '<span class="estado-pill estado-pill--' + esc(estadoPedido) + '">' + esc(GO.estadoEtiqueta(estadoPedido)) + "</span>";
  }

  function opciones(valores, actual, etiqueta) {
    return valores.map((v) => '<option value="' + esc(v) + '"' + (v === actual ? " selected" : "") + ">" + esc(etiqueta ? etiqueta(v) : v) + "</option>").join("");
  }

  function primerNombre() {
    const nombre = String((estado.perfil && estado.perfil.nombre) || "").trim();
    return nombre ? nombre.split(/\s+/)[0] : "";
  }

  function numeroWa(telefono) {
    let d = GO.digitos(telefono);
    if (!d) return "";
    if (d.length === 11 && d.charAt(0) === "0" && d.charAt(1) === "4") d = "58" + d.slice(1);
    return d;
  }

  function fechaCorta(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("es-VE", { day: "2-digit", month: "short", year: "numeric" }).format(d).replace(".", "");
    } catch (e) { return d.toLocaleDateString(); }
  }

  /* ======================================================================
     Modal de confirmación (reemplaza a window.confirm)
     ====================================================================== */

  function confirmar(opcionesConfirmacion) {
    return new Promise((resolver) => {
      const o = opcionesConfirmacion || {};
      let decidido = false;
      const html =
        '<div class="adm-modal__cabeza"><h2>' + esc(o.titulo || "¿Confirmas?") + "</h2>" +
          (o.texto ? "<p>" + esc(o.texto) + "</p>" : "") +
        "</div>" +
        '<div class="adm-modal__pie">' +
          '<button type="button" class="btn btn--claro btn--pequeno" data-cancelar>' + esc(o.textoCancelar || "Cancelar") + "</button>" +
          '<button type="button" class="btn ' + (o.peligro ? "btn--peligro" : "btn--oscuro") + ' btn--pequeno" data-aceptar>' + esc(o.textoAceptar || "Confirmar") + "</button>" +
        "</div>";
      const caja = GO.modal.abrir(html, {
        onCerrar: function () { if (!decidido) { decidido = true; resolver(false); } }
      });
      const aceptar = caja.querySelector("[data-aceptar]");
      const cancelar = caja.querySelector("[data-cancelar]");
      cancelar.addEventListener("click", () => GO.modal.cerrar());
      aceptar.addEventListener("click", () => {
        decidido = true;
        GO.modal.cerrar(false);
        resolver(true);
      });
      setTimeout(() => { try { cancelar.focus(); } catch (e) { /* nada */ } }, 60);
    });
  }

  /* ======================================================================
     Acceso: login, sesión y solicitud
     ====================================================================== */

  function htmlLogin() {
    return (
      '<div class="adm-acceso">' +
        '<div class="adm-acceso__caja">' +
          '<div class="adm-acceso__marca">' + marcaHtml() +
            '<span class="adm-acceso__etiqueta">' + icono("candado") + " Panel</span>" +
          "</div>" +
          "<h1>Ingresa al <em>panel</em></h1>" +
          "<p>Acceso exclusivo para el equipo de GO Skin Care &amp; Beauty. Si todavía no tienes cuenta, creala en <a href=\"cuenta.html#registro\" style=\"color:var(--rosa-oscuro);border-bottom:1px solid currentColor\">Mi cuenta</a> y pide acceso.</p>" +
          '<form id="adm-login" novalidate>' +
            '<div class="campo"><label for="adm-email">Correo electrónico</label><input id="adm-email" name="email" type="email" autocomplete="username" placeholder="tu@correo.com" required></div>' +
            '<div class="campo"><label for="adm-clave">Contraseña</label>' +
              '<div style="position:relative"><input id="adm-clave" name="password" type="password" autocomplete="current-password" placeholder="Tu contraseña" required style="padding-right:3.2rem">' +
                '<button type="button" class="icono-btn" data-ver-clave="adm-clave" aria-label="Mostrar contraseña" style="position:absolute;right:4px;top:50%;transform:translateY(-50%)">' + icono("ojo") + "</button>" +
              "</div>" +
            "</div>" +
            '<div id="adm-login-error" class="aviso-caja aviso-caja--error" hidden></div>' +
            '<button type="submit" class="btn btn--oscuro btn--bloque">Entrar al panel</button>' +
          "</form>" +
          '<p class="adm-acceso__pie"><a href="index.html">← Volver a la tienda</a></p>' +
        "</div>" +
      "</div>"
    );
  }

  function mostrarLogin() {
    estado.user = null;
    estado.perfil = null;
    RAIZ().innerHTML = htmlLogin();
    const form = $("adm-login");
    if (!form) return;
    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      mostrarAviso("adm-login-error", "");
      const email = form.querySelector("#adm-email").value.trim();
      const password = form.querySelector("#adm-clave").value;
      if (!email || !password) { mostrarAviso("adm-login-error", "Completa tu correo y contraseña.", "error"); return; }
      const boton = form.querySelector('button[type="submit"]');
      boton.disabled = true;
      boton.setAttribute("aria-busy", "true");
      boton.textContent = "Ingresando…";
      try {
        const { data, error } = await GO.db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await alEntrar(data.session.user);
      } catch (error) {
        mostrarAviso("adm-login-error", mensajeAuth(error), "error");
        boton.disabled = false;
        boton.removeAttribute("aria-busy");
        boton.textContent = "Entrar al panel";
      }
    });
    setTimeout(() => { const campo = $("adm-email"); if (campo) { try { campo.focus({ preventScroll: true }); } catch (e) { /* nada */ } } }, 60);
  }

  async function obtenerPerfil(user) {
    const { data, error } = await GO.db.from("perfiles")
      .select("id, email, nombre, telefono, rol, estado")
      .eq("id", user.id).maybeSingle();
    if (error) throw error;
    if (data) return data;
    return { id: user.id, email: user.email || "", nombre: (user.user_metadata || {}).nombre || "", telefono: "", rol: "cliente", estado: "aprobado" };
  }

  async function alEntrar(user) {
    estado.user = user;
    try {
      estado.perfil = await obtenerPerfil(user);
    } catch (error) {
      console.warn("No se pudo cargar el perfil.", error);
      estado.perfil = { id: user.id, email: user.email || "", nombre: "", telefono: "", rol: "cliente", estado: "aprobado" };
    }
    if (esAdminPerfil(estado.perfil)) pintarPanel();
    else await mostrarRestringido();
  }

  async function comprobarSesion() {
    try {
      const { data } = await GO.db.auth.getSession();
      const sesion = data && data.session;
      if (!sesion || !sesion.user) { mostrarLogin(); return; }
      await alEntrar(sesion.user);
    } catch (error) {
      console.warn("No se pudo comprobar la sesión.", error);
      mostrarLogin();
    }
  }

  async function mostrarRestringido() {
    const perfil = estado.perfil;
    const user = estado.user;
    if (!perfil || !user) { mostrarLogin(); return; }
    let solicitud = null;
    try {
      const { data } = await GO.db.from("solicitudes_admin")
        .select("estado, mensaje, creado_en")
        .eq("user_id", user.id)
        .order("creado_en", { ascending: false }).limit(1).maybeSingle();
      solicitud = data || null;
    } catch (error) { /* sin conexión: seguimos sin historial */ }

    let bloque = "";
    if (perfil.estado === "bloqueado") {
      bloque =
        '<div class="aviso-caja aviso-caja--error" style="margin-bottom:1rem">' + icono("alerta") +
          "<span>Tu cuenta está bloqueada, por lo que no podemos recibir solicitudes desde acá. Escríbenos por WhatsApp y lo revisamos.</span></div>" +
        '<div class="adm-restringido__acciones">' +
          '<a class="btn btn--wa btn--bloque" data-wa target="_blank" rel="noopener" data-wa-mensaje="Hola, mi cuenta del panel de GO Skin Care &amp; Beauty está bloqueada y quisiera revisarlo.">' + icono("wa") + " Escribir por WhatsApp</a>" +
          '<button type="button" class="btn btn--claro btn--bloque" data-salir>' + icono("salir") + " Cerrar sesión</button>" +
        "</div>";
    } else {
      let notaEstado = "";
      let etiquetaBoton = "Solicitar acceso al panel";
      if (solicitud && solicitud.estado === "pendiente") {
        notaEstado =
          '<div class="aviso-caja aviso-caja--info" style="margin-bottom:1rem">' + icono("reloj") +
            "<span>Tu solicitud" + (solicitud.creado_en ? " del " + esc(fechaCorta(solicitud.creado_en)) : "") +
            " ya está <b>pendiente de aprobación</b>. Puedes actualizarla si quieres agregar un mensaje.</span></div>";
        etiquetaBoton = "Actualizar solicitud";
      } else if (solicitud && solicitud.estado === "rechazada") {
        notaEstado =
          '<div class="aviso-caja aviso-caja--error" style="margin-bottom:1rem">' + icono("alerta") +
            "<span>Tu solicitud anterior fue rechazada. Si crees que se trata de un error, puedes enviarla de nuevo con un mensaje actualizado.</span></div>";
        etiquetaBoton = "Enviar nueva solicitud";
      } else if (solicitud && solicitud.estado === "aprobada") {
        notaEstado =
          '<div class="aviso-caja aviso-caja--info" style="margin-bottom:1rem">' + icono("info") +
            "<span>Tu solicitud ya fue revisada, pero tu cuenta no tiene rol administrativo activo. Escríbenos por WhatsApp para revisarlo.</span></div>";
      } else {
        notaEstado =
          '<div class="aviso-caja aviso-caja--info" style="margin-bottom:1rem">' + icono("info") +
            "<span>Todavía no enviaste una solicitud. Cuéntale a la administradora por qué necesitas acceso.</span></div>";
      }
      bloque =
        notaEstado +
        '<div class="campo"><label for="adm-sol-mensaje">Mensaje para la administradora (opcional)</label>' +
          '<textarea id="adm-sol-mensaje" maxlength="300" placeholder="Ej. Soy asesora de ventas y voy a cargar productos."></textarea>' +
          '<span class="campo__ayuda">Máximo 300 caracteres.</span>' +
        "</div>" +
        '<div id="adm-sol-error" class="aviso-caja aviso-caja--error" hidden style="margin-top:1rem"></div>' +
        '<div class="adm-restringido__acciones">' +
          '<button type="button" class="btn btn--oscuro btn--bloque" data-solicitar-admin>' + icono("escudo") + " " + etiquetaBoton + "</button>" +
          '<button type="button" class="btn btn--claro btn--bloque" data-salir>' + icono("salir") + " Cerrar sesión</button>" +
        "</div>";
    }

    RAIZ().innerHTML =
      '<div class="adm-acceso">' +
        '<div class="adm-acceso__caja adm-restringido">' +
          '<div class="adm-acceso__marca">' + marcaHtml() +
            '<span class="adm-acceso__etiqueta">' + icono("candado") + " Panel</span>" +
          "</div>" +
          '<div class="adm-restringido__icono">' + icono("escudo") + "</div>" +
          "<h1>Tu acceso está <em>en revisión</em></h1>" +
          "<p>Iniciaste sesión como <b style=\"color:var(--tinta);font-weight:500\">" + esc(perfil.email || user.email || "") + "</b>. Esta cuenta todavía no tiene permiso para entrar al panel. La administradora principal revisa y aprueba cada solicitud.</p>" +
          bloque +
          '<p class="adm-acceso__pie"><a href="index.html">← Volver a la tienda</a></p>' +
        "</div>" +
      "</div>";

    GO.qsa("[data-wa-mensaje]").forEach((a) => {
      a.setAttribute("href", GO.urlWhatsApp(a.getAttribute("data-wa-mensaje")));
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    });
  }

  async function solicitarAcceso(boton) {
    const campo = $("adm-sol-mensaje");
    const mensaje = campo ? campo.value.trim() : "";
    mostrarAviso("adm-sol-error", "");
    boton.disabled = true;
    boton.setAttribute("aria-busy", "true");
    boton.textContent = "Enviando solicitud…";
    try {
      const { data, error } = await GO.db.rpc("solicitar_acceso_admin", { p_mensaje: mensaje || null });
      if (error) throw error;
      if (data && data.estado === "aprobada") {
        GO.toast("Tu cuenta ya tiene acceso al panel.");
        await comprobarSesion();
        return;
      }
      GO.toast((data && data.mensaje) || "Solicitud enviada. Te avisaremos cuando sea aprobada.");
      await mostrarRestringido();
    } catch (error) {
      mostrarAviso("adm-sol-error", GO.errorMsg(error), "error");
      boton.disabled = false;
      boton.removeAttribute("aria-busy");
      boton.innerHTML = icono("escudo") + " Reintentar solicitud";
    }
  }

  async function salir() {
    try { await GO.db.auth.signOut(); } catch (error) { console.warn(error); }
    estado.user = null;
    estado.perfil = null;
    mostrarLogin();
    GO.toast("Cerraste sesión.");
  }

  /* ======================================================================
     Estructura del panel
     ====================================================================== */

  function badgeSeccion(id) {
    if (id === "pedidos") return estado.pedidosPendientes;
    if (id === "equipo") return estado.solicitudesPendientes;
    return 0;
  }

  function actualizarNav() {
    const nav = $("adm-nav");
    const tabs = $("adm-tabs");
    if (!nav || !tabs) return;
    const lista = seccionesPermitidas();
    nav.innerHTML = lista.map((s) => {
      const n = badgeSeccion(s.id);
      const activo = estado.seccion === s.id;
      return '<button type="button" data-seccion="' + s.id + '"' + (activo ? ' class="activo" aria-current="page"' : "") + ">" +
        icono(s.icono) + "<span>" + esc(s.texto) + "</span>" +
        (n > 0 ? '<span class="adm-nav__badge">' + (n > 99 ? "99+" : n) + "</span>" : "") +
      "</button>";
    }).join("");
    tabs.innerHTML = lista.map((s) => {
      const n = badgeSeccion(s.id);
      const activo = estado.seccion === s.id;
      return '<button type="button" data-seccion="' + s.id + '"' + (activo ? ' class="activo" aria-current="page"' : "") + ">" +
        icono(s.icono) + "<span>" + esc(s.texto) + "</span>" +
        (n > 0 ? '<span class="adm-tabs__badge">' + (n > 99 ? "99+" : n) + "</span>" : "") +
      "</button>";
    }).join("");
  }

  async function refrescarContadores() {
    try {
      const { data, error } = await GO.db.from("pedidos").select("id, estado");
      if (!error) estado.pedidosPendientes = (data || []).filter((p) => p.estado === "pendiente").length;
    } catch (error) { /* sin conexión */ }
    if (esSuper()) {
      try {
        const { data, error } = await GO.db.from("solicitudes_admin").select("id, estado");
        if (!error) estado.solicitudesPendientes = (data || []).filter((s) => s.estado === "pendiente").length;
      } catch (error) { /* sin conexión */ }
    } else {
      estado.solicitudesPendientes = 0;
    }
    actualizarNav();
  }

  function pintarPanel() {
    const perfil = estado.perfil;
    const inicial = String(perfil.nombre || perfil.email || "G").trim().charAt(0).toUpperCase() || "G";
    RAIZ().innerHTML =
      '<div class="adm">' +
        '<aside class="adm-lado">' +
          '<div class="adm-lado__marca">' + marcaHtml() + '<span class="adm-lado__etiqueta">Panel</span></div>' +
          '<nav class="adm-nav" id="adm-nav" aria-label="Secciones del panel"></nav>' +
          '<div class="adm-lado__pie">' +
            '<div class="adm-lado__usuario">' +
              '<span class="adm-avatar" aria-hidden="true">' + esc(inicial) + "</span>" +
              '<span class="adm-lado__datos"><span class="adm-lado__correo">' + esc(perfil.email || estado.user.email || "") + '</span><span class="adm-lado__rol">' + esc(nombreRol(perfil.rol)) + "</span></span>" +
            "</div>" +
            '<div class="adm-lado__enlaces">' +
              '<a href="index.html" target="_blank" rel="noopener">' + icono("externo") + " Ver tienda</a>" +
              '<button type="button" data-salir>' + icono("salir") + " Cerrar sesión</button>" +
            "</div>" +
          "</div>" +
        "</aside>" +
        '<div class="adm-principal">' +
          '<header class="adm-barra">' +
            '<a class="adm-barra__marca" href="index.html" target="_blank" rel="noopener" aria-label="GO Skin Care &amp; Beauty, ver la tienda"><img class="marca__logo" src="assets/img/brand/logo-mono.png" alt="GO" width="62" height="34"><span class="adm-barra__etiqueta">Panel</span></a>' +
            '<div class="adm-barra__acciones">' +
              '<a class="icono-btn" href="index.html" target="_blank" rel="noopener" aria-label="Ver la tienda">' + icono("externo") + "</a>" +
              '<button type="button" class="icono-btn" data-salir aria-label="Cerrar sesión">' + icono("salir") + "</button>" +
            "</div>" +
          "</header>" +
          '<nav class="adm-tabs" id="adm-tabs" aria-label="Secciones del panel"></nav>' +
          '<main class="adm-contenido" id="adm-contenido" tabindex="-1"></main>' +
        "</div>" +
      "</div>";
    actualizarNav();
    refrescarContadores();
    const hash = (window.location.hash || "").replace("#", "");
    const permitidas = seccionesPermitidas().map((s) => s.id);
    irA(permitidas.includes(hash) ? hash : "inicio", { sinHash: true });
  }

  function irA(seccion, opciones) {
    opciones = opciones || {};
    const permitidas = seccionesPermitidas().map((s) => s.id);
    if (!permitidas.includes(seccion)) seccion = "inicio";
    estado.seccion = seccion;
    actualizarNav();
    if (!opciones.sinHash) {
      try { history.replaceState(null, "", "#" + seccion); } catch (e) { /* nada */ }
    }
    try { window.scrollTo(0, 0); } catch (e) { /* nada */ }
    cargarSeccion(seccion);
  }

  function cabecera(tituloHtml, texto, accionesHtml) {
    return (
      '<div class="adm-cabeza">' +
        "<div><h1>" + tituloHtml + "</h1>" + (texto ? "<p>" + texto + "</p>" : "") + "</div>" +
        (accionesHtml ? '<div class="adm-cabeza__acciones">' + accionesHtml + "</div>" : "") +
      "</div>"
    );
  }

  const TEXTOS_CARGA = {
    inicio: "Preparando el resumen…",
    productos: "Cargando productos…",
    categorias: "Cargando categorías…",
    pedidos: "Cargando pedidos…",
    ajustes: "Cargando ajustes…",
    equipo: "Cargando equipo…"
  };

  async function cargarSeccion(seccion) {
    const cont = $("adm-contenido");
    if (!cont) return;
    const seq = ++estado.seq;
    cont.onclick = null;
    cont.onchange = null;
    cont.oninput = null;
    cont.onsubmit = null;
    cont.innerHTML = '<div class="adm-cargando"><div class="adm-spinner"></div><span>' + esc(TEXTOS_CARGA[seccion] || "Cargando…") + "</span></div>";
    try {
      if (seccion === "inicio") await vistaInicio(cont, seq);
      else if (seccion === "productos") await vistaProductos(cont, seq);
      else if (seccion === "categorias") await vistaCategorias(cont, seq);
      else if (seccion === "pedidos") await vistaPedidos(cont, seq);
      else if (seccion === "ajustes") await vistaAjustes(cont, seq);
      else if (seccion === "equipo") await vistaEquipo(cont, seq);
      else irA("inicio");
    } catch (error) {
      if (seq !== estado.seq) return;
      console.error("Panel · " + seccion + ":", error);
      cont.innerHTML =
        '<div class="adm-panel"><div class="adm-vacio">' + icono("alerta") +
          "<strong>No pudimos cargar esta sección</strong>" +
          "<span>" + esc(GO.errorMsg(error)) + "</span>" +
          '<button type="button" class="btn btn--oscuro btn--pequeno" data-reintentar style="margin-top:.5rem">Reintentar</button>' +
        "</div></div>";
      const boton = cont.querySelector("[data-reintentar]");
      if (boton) boton.addEventListener("click", () => cargarSeccion(seccion));
    }
  }

  /* ======================================================================
     Inicio
     ====================================================================== */

  function stat(etiqueta, valor, pie, destacado) {
    return (
      '<div class="adm-stat' + (destacado ? " adm-stat--destacado" : "") + '">' +
        '<div class="adm-stat__etiqueta">' + esc(etiqueta) + "</div>" +
        '<div class="adm-stat__valor">' + esc(valor) + "</div>" +
        '<div class="adm-stat__pie">' + esc(pie) + "</div>" +
      "</div>"
    );
  }

  async function vistaInicio(cont, seq) {
    const consultas = [
      GO.db.from("productos").select("id, nombre, visible, disponible, destacado, categoria_id"),
      GO.db.from("categorias").select("id, nombre, visible"),
      GO.db.from("pedidos").select("id, codigo, cliente_nombre, cliente_telefono, total, estado, items, creado_en").order("creado_en", { ascending: false }).limit(80),
      esSuper()
        ? GO.db.from("solicitudes_admin").select("id, email, estado, creado_en").eq("estado", "pendiente")
        : Promise.resolve({ data: [], error: null })
    ];
    const resultados = await Promise.all(consultas);
    resultados.forEach((r) => { if (r.error) throw r.error; });
    if (seq !== estado.seq) return;

    const productos = resultados[0].data || [];
    const categorias = resultados[1].data || [];
    const pedidos = resultados[2].data || [];
    const solicitudes = resultados[3].data || [];

    const publicados = productos.filter((p) => p.visible);
    const agotados = productos.filter((p) => !p.disponible);
    const ocultos = productos.filter((p) => !p.visible).length;
    const sinCategoria = productos.filter((p) => !p.categoria_id).length;
    const categoriasVisibles = categorias.filter((c) => c.visible).length;
    const pendientes = pedidos.filter((p) => p.estado === "pendiente");
    const ahora = new Date();
    const delMes = pedidos.filter((p) => {
      const d = new Date(p.creado_en);
      return !Number.isNaN(d.getTime()) && d.getFullYear() === ahora.getFullYear() && d.getMonth() === ahora.getMonth();
    }).length;

    estado.pedidosPendientes = pendientes.length;
    estado.solicitudesPendientes = solicitudes.length;
    actualizarNav();

    const nombre = primerNombre();
    const hola = nombre ? "Hola, <em>" + esc(nombre) + "</em>" : "Hola, <em>qué gusto verte</em>";

    const stats =
      '<div class="adm-stats">' +
        stat("Productos publicados", publicados.length, productos.length + " en total · " + agotados.length + " agotados", false) +
        stat("Pedidos pendientes", pendientes.length, delMes + " este mes · " + pedidos.length + " recientes", true) +
        stat("Categorías visibles", categoriasVisibles, categorias.length + " en total · " + sinCategoria + " productos sin categoría", false) +
        (esSuper()
          ? stat("Solicitudes de acceso", solicitudes.length, solicitudes.length ? "Por revisar en Equipo" : "Todo al día", false)
          : stat("Productos ocultos", ocultos, "No se muestran en la tienda", false)) +
      "</div>";

    const accesos = [
      { rapido: "nuevo-producto", icono: "caja", texto: "Cargar un producto nuevo" },
      { rapido: "pedidos", icono: "pedidos", texto: "Revisar pedidos pendientes" + (pendientes.length ? " (" + pendientes.length + ")" : "") },
      { rapido: "categorias", icono: "etiqueta", texto: "Ordenar las categorías" },
      { rapido: "ajustes", icono: "ajustes", texto: "Editar textos y contacto" }
    ];
    if (esSuper()) accesos.push({ rapido: "equipo", icono: "usuarios", texto: "Aprobar solicitudes de acceso" + (solicitudes.length ? " (" + solicitudes.length + ")" : "") });

    const recientes = pedidos.slice(0, 5);
    const htmlPedidos = recientes.length
      ? recientes.map((p) =>
          '<button type="button" class="adm-acceso-rapido" data-ver-pedido="' + esc(p.id) + '">' +
            "<span>" + icono("pedidos") + "<strong>" + esc(p.codigo) + "</strong> <span class=\"adm-acceso-rapido__info\">" + esc(p.cliente_nombre || "Cliente") + " · " + GO.dinero(p.total) + "</span></span>" +
            pillPedido(p.estado) +
          "</button>"
        ).join("")
      : '<div class="adm-vacio">' + icono("pedidos") + "<strong>Todavía no hay pedidos</strong><span>Cuando un cliente concrete su pedido desde la web, lo vas a ver acá con su código y detalle.</span></div>";

    cont.innerHTML =
      cabecera(hola, "Este es el resumen de tu tienda hoy. Todo lo que guardes acá se refleja al instante en el catálogo.") +
      stats +
      '<div class="adm-grid-2">' +
        '<section class="adm-panel">' +
          '<div class="adm-panel__cabeza">' +
            '<div><h2 class="adm-panel__titulo">Últimos pedidos</h2><p class="adm-panel__sub">Los 5 más recientes. Toca uno para abrir la sección de pedidos.</p></div>' +
            '<button type="button" class="btn btn--claro btn--mini" data-rapido="pedidos">Ver todos ' + icono("flecha") + "</button>" +
          "</div>" +
          '<div class="adm-accesos">' + htmlPedidos + "</div>" +
        "</section>" +
        '<section class="adm-panel">' +
          '<div class="adm-panel__cabeza"><div><h2 class="adm-panel__titulo">Atajos</h2><p class="adm-panel__sub">Lo que más se usa, a un toque.</p></div></div>' +
          '<div class="adm-accesos">' +
            accesos.map((a) =>
              '<button type="button" class="adm-acceso-rapido" data-rapido="' + a.rapido + '">' +
                "<span>" + icono(a.icono) + esc(a.texto) + "</span>" + icono("flecha") +
              "</button>"
            ).join("") +
          "</div>" +
        "</section>" +
      "</div>";

    cont.onclick = function (evento) {
      const rapido = evento.target.closest("[data-rapido]");
      if (rapido) {
        const cual = rapido.getAttribute("data-rapido");
        if (cual === "nuevo-producto") { estado.abrirNuevoProducto = true; irA("productos"); }
        else if (cual === "pedidos") { estado.filtroPedido = "todos"; estado.busquedaPedido = ""; irA("pedidos"); }
        else if (cual === "categorias") irA("categorias");
        else if (cual === "ajustes") irA("ajustes");
        else if (cual === "equipo") irA("equipo");
        return;
      }
      const verPedido = evento.target.closest("[data-ver-pedido]");
      if (verPedido) { estado.filtroPedido = "todos"; estado.busquedaPedido = ""; irA("pedidos"); }
    };
  }

  /* ======================================================================
     Productos
     ====================================================================== */

  function mensajeGuardado(error) {
    if (error && error.code === "23505") return "Ya existe un registro con ese enlace (slug). Prueba con otro.";
    if (error && (error.code === "42501" || /row-level security/i.test(String(error.message || "")))) {
      return "Tu cuenta no tiene permisos para esta acción. Si crees que es un error, revisa tu rol en Equipo.";
    }
    return GO.errorMsg(error);
  }

  function toggleProducto(p, campo) {
    const datos = {
      visible: { activo: "Visible en la tienda", inactivo: "Oculto en la tienda" },
      disponible: { activo: "Disponible", inactivo: "Agotado" },
      destacado: { activo: "Destacado", inactivo: "Sin destacar" }
    }[campo];
    return (
      '<label class="adm-toggle' + (campo === "disponible" ? " adm-toggle--alerta" : "") + (campo === "visible" ? " adm-toggle--apagado" : "") + '" title="' + esc(datos.activo) + '">' +
        '<input type="checkbox" data-toggle-producto="' + campo + '" data-id="' + esc(p.id) + '"' + (p[campo] ? " checked" : "") + ">" +
        '<span class="adm-toggle__pista"></span><span>' + esc(datos.activo) + "</span>" +
      "</label>"
    );
  }

  function filaProducto(p, mapaCategorias) {
    const cat = p.categoria_id ? mapaCategorias[p.categoria_id] : null;
    const agotado = p.disponible !== true;
    return (
      '<article class="adm-fila' + (p.visible ? "" : " adm-fila--apagada") + '" data-fila-producto="' + esc(p.id) + '">' +
        '<div class="adm-fila__foto"><img src="' + esc(GO.imagen(p)) + '" alt="' + esc(p.nombre) + '" loading="lazy"></div>' +
        '<div class="adm-fila__datos">' +
          '<div class="adm-fila__nombre">' + esc(p.nombre) + "</div>" +
          '<div class="adm-fila__meta"><b>' + GO.dinero(p.precio) + "</b>" +
            (p.marca ? " · " + esc(p.marca) : "") +
            (cat ? " · " + esc(cat.nombre) : " · Sin categoría") +
            (p.tamano ? " · " + esc(p.tamano) : "") +
            (agotado ? ' · <span style="color:var(--error);font-weight:500">Agotado</span>' : "") +
          "</div>" +
          '<div class="adm-fila__meta">Enlace: /producto.html?slug=' + esc(p.slug) + " · Orden " + esc(p.orden == null ? 0 : p.orden) + "</div>" +
        "</div>" +
        '<div class="adm-fila__toggles">' +
          toggleProducto(p, "visible") + toggleProducto(p, "disponible") + toggleProducto(p, "destacado") +
        "</div>" +
        '<div class="adm-fila__acciones">' +
          '<button type="button" class="btn btn--claro btn--mini" data-editar-producto="' + esc(p.id) + '">' + icono("editar") + " Editar</button>" +
          '<button type="button" class="btn btn--icono btn--peligro" data-borrar-producto="' + esc(p.id) + '" aria-label="Eliminar ' + esc(p.nombre) + '" title="Eliminar producto">' + icono("basura") + "</button>" +
        "</div>" +
      "</article>"
    );
  }

  function filtrarProductos() {
    const q = GO.normalizar(estado.busquedaProducto || "");
    const f = estado.filtroProducto || "todos";
    const porNombre = (a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es");
    return estado.productos.slice().filter((p) => {
      if (f === "visibles" && !p.visible) return false;
      if (f === "ocultos" && p.visible) return false;
      if (f === "agotados" && p.disponible) return false;
      if (f === "destacados" && !p.destacado) return false;
      if (!q) return true;
      return GO.normalizar([p.nombre, p.marca, p.slug, p.resumen, p.activos, p.tipo_piel].join(" ")).includes(q);
    }).sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0) || porNombre(a, b));
  }

  function pintarListaProductos(cont) {
    const listaEl = cont.querySelector("#adm-productos-lista");
    if (!listaEl) return;
    const lista = filtrarProductos();
    if (!lista.length) {
      const hayFiltros = !!(estado.busquedaProducto || (estado.filtroProducto && estado.filtroProducto !== "todos"));
      listaEl.innerHTML =
        '<div class="adm-panel"><div class="adm-vacio">' + icono(hayFiltros ? "buscar" : "caja") +
          "<strong>" + (hayFiltros ? "No encontramos productos con esa búsqueda" : "Todavía no cargaste productos") + "</strong>" +
          "<span>" + (hayFiltros ? "Prueba con otra palabra o cambia el filtro." : "Toca «Nuevo producto» para sumar el primero al catálogo.") + "</span>" +
          (hayFiltros ? '<button type="button" class="btn btn--claro btn--pequeno" data-limpiar-productos style="margin-top:.5rem">Limpiar filtros</button>' : "") +
        "</div></div>";
      return;
    }
    const mapa = {};
    estado.categorias.forEach((c) => { mapa[c.id] = c; });
    listaEl.innerHTML = lista.map((p) => filaProducto(p, mapa)).join("");
  }

  async function vistaProductos(cont, seq) {
    const [resProductos, resCategorias] = await Promise.all([
      GO.db.from("productos").select("*").order("orden", { ascending: true }).order("creado_en", { ascending: false }),
      GO.db.from("categorias").select("id, nombre, slug, descripcion, orden, visible").order("orden", { ascending: true })
    ]);
    if (resProductos.error) throw resProductos.error;
    if (resCategorias.error) throw resCategorias.error;
    if (seq !== estado.seq) return;
    estado.productos = resProductos.data || [];
    estado.categorias = resCategorias.data || [];

    cont.innerHTML =
      cabecera(
        "Productos",
        "Carga, edita y ordena todo el catálogo. Los cambios de visibilidad y disponibilidad se aplican al instante en la tienda.",
        '<button type="button" class="btn btn--oscuro" data-nuevo-producto>' + icono("mas") + " Nuevo producto</button>"
      ) +
      '<div class="adm-herramientas">' +
        '<label class="adm-buscador">' + icono("buscar") +
          '<input type="search" id="adm-prod-buscar" placeholder="Buscar por nombre, marca o slug…" aria-label="Buscar productos" autocomplete="off">' +
        "</label>" +
        '<select class="adm-select" id="adm-prod-filtro" aria-label="Filtrar productos">' +
          '<option value="todos">Todos</option>' +
          '<option value="visibles">Visibles en la tienda</option>' +
          '<option value="ocultos">Ocultos</option>' +
          '<option value="agotados">Agotados</option>' +
          '<option value="destacados">Destacados</option>' +
        "</select>" +
      "</div>" +
      '<div class="adm-lista" id="adm-productos-lista"></div>';

    const buscar = cont.querySelector("#adm-prod-buscar");
    const filtro = cont.querySelector("#adm-prod-filtro");
    if (buscar) buscar.value = estado.busquedaProducto || "";
    if (filtro) filtro.value = estado.filtroProducto || "todos";
    pintarListaProductos(cont);

    const alBuscar = GO.debounce(function () {
      estado.busquedaProducto = buscar ? buscar.value : "";
      pintarListaProductos(cont);
    }, 140);

    cont.oninput = function (evento) {
      if (evento.target && evento.target.id === "adm-prod-buscar") alBuscar();
    };

    cont.onchange = async function (evento) {
      const selector = evento.target.closest("#adm-prod-filtro");
      if (selector) {
        estado.filtroProducto = selector.value;
        pintarListaProductos(cont);
        return;
      }
      const input = evento.target.closest("[data-toggle-producto]");
      if (!input) return;
      const campo = input.getAttribute("data-toggle-producto");
      const id = input.getAttribute("data-id");
      const producto = estado.productos.find((p) => p.id === id);
      if (!producto || !["visible", "disponible", "destacado"].includes(campo)) { pintarListaProductos(cont); return; }
      const valor = input.checked;
      const anterior = !valor;
      input.disabled = true;
      const cambios = {};
      cambios[campo] = valor;
      cambios.actualizado_en = new Date().toISOString();
      try {
        const { error } = await GO.db.from("productos").update(cambios).eq("id", id);
        if (error) throw error;
        producto[campo] = valor;
        const avisos = {
          visible: valor ? "Producto visible en la tienda." : "Producto oculto en la tienda.",
          disponible: valor ? "Producto marcado como disponible." : "Producto marcado como agotado.",
          destacado: valor ? "Producto destacado en la portada." : "Producto quitado de destacados."
        };
        GO.toast(avisos[campo]);
        refrescarContadores();
      } catch (error) {
        input.checked = anterior;
        GO.toast(mensajeGuardado(error), "error");
      }
      pintarListaProductos(cont);
    };

    cont.onclick = async function (evento) {
      if (evento.target.closest("[data-nuevo-producto]")) { abrirModalProducto(null); return; }
      if (evento.target.closest("[data-limpiar-productos]")) {
        estado.busquedaProducto = "";
        estado.filtroProducto = "todos";
        if (buscar) buscar.value = "";
        if (filtro) filtro.value = "todos";
        pintarListaProductos(cont);
        return;
      }
      const editar = evento.target.closest("[data-editar-producto]");
      if (editar) {
        const p = estado.productos.find((x) => x.id === editar.getAttribute("data-editar-producto"));
        if (p) abrirModalProducto(p);
        return;
      }
      const borrar = evento.target.closest("[data-borrar-producto]");
      if (borrar) {
        const p = estado.productos.find((x) => x.id === borrar.getAttribute("data-borrar-producto"));
        if (!p) return;
        const seguro = await confirmar({
          titulo: "¿Eliminar este producto?",
          texto: "«" + p.nombre + "» se quita del catálogo para siempre. Los pedidos ya guardados conservan su detalle. Esta acción no se puede deshacer.",
          textoAceptar: "Eliminar producto",
          peligro: true
        });
        if (!seguro) return;
        try {
          const { error } = await GO.db.from("productos").delete().eq("id", p.id);
          if (error) throw error;
          GO.toast("Producto eliminado.");
          await cargarSeccion("productos");
          refrescarContadores();
        } catch (error) {
          GO.toast(mensajeGuardado(error), "error");
        }
      }
    };

    if (estado.abrirNuevoProducto) {
      estado.abrirNuevoProducto = false;
      abrirModalProducto(null);
    }
  }

  /* ---------- Modal de producto y gestor de fotos ---------- */

  let productoModal = null;
  let cajaModalProducto = null;

  function opcionesCategorias(actual) {
    return '<option value="">Sin categoría</option>' + estado.categorias.map((c) =>
      '<option value="' + esc(c.id) + '"' + (c.id === actual ? " selected" : "") + ">" + esc(c.nombre) + (c.visible ? "" : " (oculta)") + "</option>"
    ).join("");
  }

  function htmlGestorImagenes() {
    const imgs = productoModal ? productoModal.imagenes : [];
    const subiendo = !!(productoModal && productoModal.subiendo);
    let html = "";
    if (!imgs.length) {
      html +=
        '<div class="adm-vacio" style="width:100%;padding:1.4rem .75rem;border:1.5px dashed var(--linea-fuerte);border-radius:14px">' +
          "<strong>Todavía no hay fotos</strong>" +
          "<span>Sube una o más imágenes (JPG, PNG o WebP). Las comprimimos automáticamente antes de guardarlas. Si no agregas fotos, se muestra una imagen de reemplazo.</span>" +
        "</div>";
    } else {
      html += imgs.map((src, i) =>
        '<div class="adm-imagen' + (i === 0 ? " adm-imagen--portada" : "") + '">' +
          '<img src="' + esc(src) + '" alt="Foto ' + (i + 1) + ' del producto">' +
          (i === 0 ? '<span class="adm-imagen__portada">Portada</span>' : "") +
          '<div class="adm-imagen__acciones">' +
            '<button type="button" data-img-mover="-1" data-img-indice="' + i + '"' + (i === 0 ? " disabled" : "") + ' aria-label="Mover foto ' + (i + 1) + " a la izquierda\" title=\"Mover a la izquierda\">" + icono("izq") + "</button>" +
            '<button type="button" data-img-mover="1" data-img-indice="' + i + '"' + (i === imgs.length - 1 ? " disabled" : "") + ' aria-label="Mover foto ' + (i + 1) + ' a la derecha" title="Mover a la derecha">' + icono("der") + "</button>" +
            '<button type="button" data-img-quitar="' + i + '" aria-label="Quitar foto ' + (i + 1) + '" title="Quitar foto">' + icono("basura") + "</button>" +
          "</div>" +
        "</div>"
      ).join("");
    }
    html +=
      '<label class="adm-subir' + (subiendo ? " adm-subir--ocupado" : "") + '">' +
        icono("subir") + "<span>" + (subiendo ? "Subiendo fotos…" : "Subir fotos") + "</span>" +
        '<input type="file" id="adm-prod-archivos" accept="image/jpeg,image/png,image/webp,image/avif" multiple' + (subiendo ? " disabled" : "") + ">" +
      "</label>";
    return html;
  }

  function pintarGestorImagenes() {
    if (!cajaModalProducto) return;
    const cont = cajaModalProducto.querySelector("#adm-prod-imagenes");
    if (cont) cont.innerHTML = htmlGestorImagenes();
  }

  function avisoModalProducto(mensaje, tipo) {
    if (!cajaModalProducto) return;
    const caja = cajaModalProducto.querySelector("#adm-prod-error");
    if (!caja) return;
    if (!mensaje) { caja.hidden = true; caja.innerHTML = ""; return; }
    caja.hidden = false;
    caja.className = "aviso-caja aviso-caja--" + (tipo || "error") + " ancho";
    caja.innerHTML = icono(tipo === "info" ? "info" : "alerta") + "<span>" + esc(mensaje) + "</span>";
    try { caja.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) { /* nada */ }
  }

  function htmlModalProducto(p) {
    const esNuevo = !p;
    const valor = (k, porDefecto) => esc(p && p[k] != null ? p[k] : (porDefecto == null ? "" : porDefecto));
    const check = (k, porDefecto) => ((p ? p[k] === true : porDefecto) ? " checked" : "");
    const preocupaciones = p && Array.isArray(p.preocupaciones) ? p.preocupaciones.join(", ") : "";
    return (
      '<div class="adm-modal__cabeza">' +
        "<h2>" + (esNuevo ? "Nuevo <em>producto</em>" : "Editar <em>producto</em>") + "</h2>" +
        "<p>" + (esNuevo ? "Completa los datos y guarda. Lo vas a ver en la tienda según los interruptores de publicación." : "Modifica lo que necesites. Los cambios se reflejan apenas guardas.") + "</p>" +
      "</div>" +
      '<form id="adm-form-producto" class="adm-form" novalidate autocomplete="off">' +
        '<div class="campo ancho"><label for="adm-prod-nombre">Nombre del producto *</label>' +
          '<input id="adm-prod-nombre" name="nombre" maxlength="160" value="' + valor("nombre") + '" placeholder="Ej. Sérum Vitamina C 15%" required></div>' +
        '<div class="campo"><label for="adm-prod-marca">Marca</label>' +
          '<input id="adm-prod-marca" name="marca" maxlength="90" value="' + valor("marca") + '" placeholder="Ej. La Roche-Posay"></div>' +
        '<div class="campo"><label for="adm-prod-slug">Enlace (slug) *</label>' +
          '<input id="adm-prod-slug" name="slug" maxlength="120" value="' + valor("slug") + '" placeholder="serum-vitamina-c" required>' +
          '<span class="campo__ayuda">Solo letras minúsculas, números y guiones. Se usa en la dirección del producto.</span></div>' +
        '<div class="campo"><label for="adm-prod-categoria">Categoría</label>' +
          '<select id="adm-prod-categoria" name="categoria_id">' + opcionesCategorias(p ? p.categoria_id : "") + "</select></div>" +
        '<div class="campo"><label for="adm-prod-precio">Precio (USD) *</label>' +
          '<input id="adm-prod-precio" name="precio" type="number" inputmode="decimal" min="0" step="0.01" value="' + valor("precio", "") + '" placeholder="0.00" required></div>' +
        '<div class="campo"><label for="adm-prod-tamano">Tamaño o presentación</label>' +
          '<input id="adm-prod-tamano" name="tamano" maxlength="60" value="' + valor("tamano") + '" placeholder="Ej. 50 ml"></div>' +
        '<div class="campo"><label for="adm-prod-orden">Orden en el catálogo</label>' +
          '<input id="adm-prod-orden" name="orden" type="number" step="1" value="' + valor("orden", 0) + '">' +
          '<span class="campo__ayuda">Menor número aparece primero.</span></div>' +
        '<div class="campo ancho"><label for="adm-prod-resumen">Resumen corto</label>' +
          '<textarea id="adm-prod-resumen" name="resumen" maxlength="220" placeholder="Una o dos frases que expliquen qué hace y para quién es.">' + valor("resumen") + "</textarea></div>" +
        '<div class="campo ancho"><label for="adm-prod-descripcion">Descripción completa</label>' +
          '<textarea id="adm-prod-descripcion" name="descripcion" rows="5" placeholder="Beneficios, textura, resultados esperados…">' + valor("descripcion") + "</textarea></div>" +
        '<div class="adm-form__seccion">Ficha y detalles</div>' +
        '<div class="campo"><label for="adm-prod-activos">Activos principales</label>' +
          '<input id="adm-prod-activos" name="activos" maxlength="180" value="' + valor("activos") + '" placeholder="Ej. Vitamina C 15%, ácido hialurónico"></div>' +
        '<div class="campo"><label for="adm-prod-tipopiel">Tipo de piel</label>' +
          '<input id="adm-prod-tipopiel" name="tipo_piel" maxlength="90" value="' + valor("tipo_piel") + '" placeholder="Ej. Todo tipo de piel"></div>' +
        '<div class="campo"><label for="adm-prod-modo">Modo de uso</label>' +
          '<input id="adm-prod-modo" name="modo_uso" maxlength="180" value="' + valor("modo_uso") + '" placeholder="Ej. Mañana, sobre piel limpia"></div>' +
        '<div class="campo"><label for="adm-prod-origen">Origen</label>' +
          '<input id="adm-prod-origen" name="origen" maxlength="90" value="' + valor("origen") + '" placeholder="Ej. Francia"></div>' +
        '<div class="campo ancho"><label for="adm-prod-preocupaciones">Preocupaciones que atiende</label>' +
          '<input id="adm-prod-preocupaciones" name="preocupaciones" value="' + esc(preocupaciones) + '" placeholder="Ej. Manchas, opacidad, líneas finas">' +
          '<span class="campo__ayuda">Separialas con comas. Se muestran como etiquetas en la ficha del producto.</span></div>' +
        '<div class="adm-form__seccion">Fotos del producto</div>' +
        '<div class="campo ancho"><span class="campo__etiqueta">Galería</span>' +
          '<div class="adm-imagenes" id="adm-prod-imagenes">' + htmlGestorImagenes() + "</div>" +
          '<span class="campo__ayuda">La primera foto es la portada. Usa las flechas para reordenar y el basurero para quitar. Se recomienda una foto vertical (4:5).</span></div>' +
        '<div class="campo ancho"><label for="adm-prod-url">Agregar una foto por URL</label>' +
          '<div style="display:flex;flex-wrap:wrap;gap:.5rem">' +
            '<input id="adm-prod-url" type="url" inputmode="url" placeholder="https://…" style="flex:1 1 220px">' +
            '<button type="button" class="btn btn--claro btn--pequeno" data-img-url-agregar>' + icono("mas") + " Agregar URL</button>" +
          "</div>" +
          '<span class="campo__ayuda">Sirve para fotos que ya tienes publicadas en internet. Se agrega al final de la galería.</span></div>' +
        '<div class="adm-form__seccion">Publicación</div>' +
        '<div class="campo ancho"><span class="campo__etiqueta">Estado en la tienda</span>' +
          '<div class="adm-interruptores">' +
            '<label class="adm-toggle"><input type="checkbox" name="visible"' + check("visible", true) + '><span class="adm-toggle__pista"></span><span>Visible en la tienda</span></label>' +
            '<label class="adm-toggle adm-toggle--alerta"><input type="checkbox" name="disponible"' + check("disponible", true) + '><span class="adm-toggle__pista"></span><span>Disponible para comprar</span></label>' +
            '<label class="adm-toggle"><input type="checkbox" name="destacado"' + check("destacado", false) + '><span class="adm-toggle__pista"></span><span>Destacado en portada</span></label>' +
          "</div>" +
          '<span class="campo__ayuda">Si lo ocultas, no aparece en el catálogo. Si lo marcas agotado, se muestra con la etiqueta «Agotado» y no se puede sumar al carrito.</span></div>' +
        '<div id="adm-prod-error" class="aviso-caja aviso-caja--error ancho" hidden></div>' +
        '<div class="adm-modal__pie ancho">' +
          (esNuevo ? "" : '<button type="button" class="btn btn--peligro btn--pequeno" data-borrar-producto-modal>' + icono("basura") + " Eliminar producto</button>") +
          '<button type="button" class="btn btn--claro" data-cancelar-modal>Cancelar</button>' +
          '<button type="submit" class="btn btn--oscuro">' + icono("check") + " " + (esNuevo ? "Guardar producto" : "Guardar cambios") + "</button>" +
        "</div>" +
      "</form>"
    );
  }

  function abrirModalProducto(p) {
    estado.categorias = estado.categorias || [];
    productoModal = {
      id: p ? p.id : null,
      nombreOriginal: p ? p.nombre : "",
      imagenes: p && Array.isArray(p.imagenes) ? p.imagenes.filter(Boolean).slice() : [],
      subiendo: false,
      guardando: false,
      slugTocado: !!p
    };
    cajaModalProducto = GO.modal.abrir(htmlModalProducto(p), {
      ancho: true,
      onCerrar: function () {
        productoModal = null;
        cajaModalProducto = null;
      }
    });
    const caja = cajaModalProducto;
    const form = caja.querySelector("#adm-form-producto");
    const nombre = caja.querySelector("#adm-prod-nombre");
    const slug = caja.querySelector("#adm-prod-slug");
    const urlInput = caja.querySelector("#adm-prod-url");

    if (nombre && slug) {
      nombre.addEventListener("input", function () {
        if (productoModal && !productoModal.slugTocado) slug.value = GO.slugify(nombre.value);
      });
      slug.addEventListener("input", function () {
        if (productoModal) productoModal.slugTocado = slug.value.trim().length > 0;
      });
    }

    caja.addEventListener("click", async function (evento) {
      if (evento.target === caja || evento.target.closest("[data-cancelar-modal]")) { GO.modal.cerrar(); return; }
      if (evento.target.closest(".modal__cerrar")) { GO.modal.cerrar(); return; }
      if (!productoModal) return;

      const mover = evento.target.closest("[data-img-mover]");
      if (mover) {
        const i = parseInt(mover.getAttribute("data-img-indice"), 10);
        const dir = parseInt(mover.getAttribute("data-img-mover"), 10);
        const j = i + dir;
        if (i < 0 || j < 0 || i >= productoModal.imagenes.length || j >= productoModal.imagenes.length) return;
        const tmp = productoModal.imagenes[i];
        productoModal.imagenes[i] = productoModal.imagenes[j];
        productoModal.imagenes[j] = tmp;
        pintarGestorImagenes();
        return;
      }
      const quitar = evento.target.closest("[data-img-quitar]");
      if (quitar) {
        const i = parseInt(quitar.getAttribute("data-img-quitar"), 10);
        productoModal.imagenes.splice(i, 1);
        pintarGestorImagenes();
        return;
      }
      if (evento.target.closest("[data-img-url-agregar]")) {
        const url = urlInput ? urlInput.value.trim() : "";
        avisoModalProducto("");
        if (!url) { avisoModalProducto("Escribe la dirección (URL) de la foto que quieres agregar."); return; }
        if (!/^(https?:\/\/|assets\/|\.\/)/i.test(url)) {
          avisoModalProducto("La URL tiene que empezar con http://, https:// o ser una ruta local como assets/img/…");
          return;
        }
        if (productoModal.imagenes.includes(url)) { avisoModalProducto("Esa foto ya está en la galería."); return; }
        productoModal.imagenes.push(url);
        if (urlInput) urlInput.value = "";
        pintarGestorImagenes();
        return;
      }
      if (evento.target.closest("[data-borrar-producto-modal]")) {
        const id = productoModal.id;
        const seguro = await confirmar({
          titulo: "¿Eliminar este producto?",
          texto: "«" + productoModal.nombreOriginal + "» se quita del catálogo para siempre. Esta acción no se puede deshacer.",
          textoAceptar: "Eliminar producto",
          peligro: true
        });
        if (!seguro) return;
        try {
          const { error } = await GO.db.from("productos").delete().eq("id", id);
          if (error) throw error;
          GO.modal.cerrar(false);
          productoModal = null;
          cajaModalProducto = null;
          GO.toast("Producto eliminado.");
          await cargarSeccion("productos");
          refrescarContadores();
        } catch (error) {
          avisoModalProducto(mensajeGuardado(error));
        }
      }
    });

    caja.addEventListener("change", async function (evento) {
      if (!evento.target || evento.target.id !== "adm-prod-archivos") return;
      if (!productoModal || productoModal.subiendo) return;
      const archivos = Array.from(evento.target.files || []);
      if (!archivos.length) return;
      productoModal.subiendo = true;
      pintarGestorImagenes();
      avisoModalProducto("");
      let subidas = 0;
      const errores = [];
      const carpeta = (window.crypto && typeof window.crypto.randomUUID === "function")
        ? window.crypto.randomUUID()
        : (Date.now().toString(36) + "-" + Math.random().toString(36).slice(2));
      for (let i = 0; i < archivos.length; i++) {
        const archivo = archivos[i];
        try {
          const blob = await comprimirImagen(archivo);
          const ruta = "productos/" + carpeta + "/" + Date.now() + "-" + i + ".webp";
          const { error } = await GO.db.storage.from(GO.cfg.BUCKET_IMAGENES).upload(ruta, blob, {
            contentType: "image/webp",
            cacheControl: "31536000",
            upsert: false
          });
          if (error) throw error;
          const { data } = GO.db.storage.from(GO.cfg.BUCKET_IMAGENES).getPublicUrl(ruta);
          const publica = data && data.publicUrl;
          if (!publica) throw new Error("No pudimos obtener la dirección pública de la foto.");
          if (productoModal) productoModal.imagenes.push(publica);
          subidas += 1;
        } catch (error) {
          console.error("Subida de imagen:", error);
          errores.push((archivo && archivo.name ? archivo.name + ": " : "") + (error && error.message ? error.message : "No se pudo subir."));
        }
      }
      if (productoModal) productoModal.subiendo = false;
      pintarGestorImagenes();
      if (errores.length) avisoModalProducto("Algunas fotos no se pudieron subir: " + errores.join(" · "));
      if (subidas) GO.toast(subidas === 1 ? "Foto subida y optimizada." : subidas + " fotos subidas y optimizadas.");
    });

    if (form) {
      form.addEventListener("submit", async function (evento) {
        evento.preventDefault();
        if (!productoModal || productoModal.guardando) return;
        if (productoModal.subiendo) { avisoModalProducto("Espera a que terminen de subirse las fotos."); return; }
        avisoModalProducto("");
        const v = (id) => { const el = caja.querySelector("#" + id); return el ? el.value : ""; };
        const marcado = (name) => { const el = form.querySelector('[name="' + name + '"]'); return !!(el && el.checked); };
        const limpio = (x) => String(x == null ? "" : x).trim();

        const nombreVal = limpio(v("adm-prod-nombre"));
        const slugVal = GO.slugify(limpio(v("adm-prod-slug")) || nombreVal);
        const precioRaw = limpio(v("adm-prod-precio")).replace(",", ".");
        const precioNum = Number(precioRaw);
        const ordenRaw = limpio(v("adm-prod-orden"));
        const ordenNum = ordenRaw === "" ? 0 : Number(ordenRaw);

        if (!nombreVal) { avisoModalProducto("Escribe el nombre del producto."); if (nombre) nombre.focus(); return; }
        if (!slugVal) { avisoModalProducto("El enlace (slug) no puede quedar vacío."); return; }
        if (!precioRaw || !Number.isFinite(precioNum) || precioNum < 0) { avisoModalProducto("Ingresa un precio válido en USD (mayor o igual a 0)."); const inp = caja.querySelector("#adm-prod-precio"); if (inp) inp.focus(); return; }
        if (!Number.isFinite(ordenNum) || !Number.isInteger(ordenNum)) { avisoModalProducto("El orden debe ser un número entero (por ejemplo 1, 2, 3)."); return; }

        const preocupaciones = limpio(v("adm-prod-preocupaciones")).split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
        const payload = {
          nombre: nombreVal,
          slug: slugVal,
          marca: limpio(v("adm-prod-marca")),
          categoria_id: limpio(v("adm-prod-categoria")) || null,
          precio: Math.round(precioNum * 100) / 100,
          tamano: limpio(v("adm-prod-tamano")) || null,
          resumen: limpio(v("adm-prod-resumen")) || null,
          descripcion: limpio(v("adm-prod-descripcion")) || null,
          activos: limpio(v("adm-prod-activos")) || null,
          tipo_piel: limpio(v("adm-prod-tipopiel")) || null,
          modo_uso: limpio(v("adm-prod-modo")) || null,
          origen: limpio(v("adm-prod-origen")) || null,
          preocupaciones: preocupaciones,
          imagenes: productoModal.imagenes.slice(),
          destacado: marcado("destacado"),
          disponible: marcado("disponible"),
          visible: marcado("visible"),
          orden: ordenNum
        };

        productoModal.guardando = true;
        const boton = form.querySelector('button[type="submit"]');
        if (boton) { boton.disabled = true; boton.setAttribute("aria-busy", "true"); }
        const id = productoModal.id;
        try {
          if (id) {
            payload.actualizado_en = new Date().toISOString();
            const { error } = await GO.db.from("productos").update(payload).eq("id", id);
            if (error) throw error;
            GO.toast("Cambios guardados.");
          } else {
            const { error } = await GO.db.from("productos").insert(payload);
            if (error) throw error;
            GO.toast("Producto creado y publicado según su estado.");
          }
          if (cajaModalProducto) {
            GO.modal.cerrar(false);
            productoModal = null;
            cajaModalProducto = null;
          }
          await cargarSeccion("productos");
          refrescarContadores();
        } catch (error) {
          if (productoModal) productoModal.guardando = false;
          if (boton) { boton.disabled = false; boton.removeAttribute("aria-busy"); }
          avisoModalProducto(mensajeGuardado(error));
        }
      });
    }
    setTimeout(function () { if (nombre) { try { nombre.focus({ preventScroll: true }); } catch (e) { /* nada */ } } }, 70);
  }

  /* ---------- Compresión de imágenes en el navegador ---------- */

  function cargarImagenLocal(archivo) {
    return new Promise(function (resolver, rechazar) {
      const url = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolver(img); };
      img.onerror = function () { URL.revokeObjectURL(url); rechazar(new Error("No pudimos leer la imagen.")); };
      img.src = url;
    });
  }

  async function comprimirImagen(archivo) {
    if (!archivo || !/^image\/(jpeg|jpg|png|webp|avif)$/i.test(archivo.type || "")) {
      throw new Error("Formato no admitido. Usa JPG, PNG, WebP o AVIF.");
    }
    if (archivo.size > 25 * 1024 * 1024) throw new Error("La imagen supera los 25 MB. Reduce su tamaño e intenta de nuevo.");
    const img = await cargarImagenLocal(archivo);
    const anchoOriginal = img.naturalWidth || img.width;
    const altoOriginal = img.naturalHeight || img.height;
    if (!anchoOriginal || !altoOriginal) throw new Error("La imagen no tiene un tamaño válido.");
    const maximo = 1400;
    const escala = Math.min(1, maximo / Math.max(anchoOriginal, altoOriginal));
    const ancho = Math.max(1, Math.round(anchoOriginal * escala));
    const alto = Math.max(1, Math.round(altoOriginal * escala));
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext("2d");
    if (!ctx) throw new Error("Tu navegador no pudo procesar la imagen.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, ancho, alto);
    const blob = await new Promise(function (resolver) { lienzo.toBlob(resolver, "image/webp", 0.86); });
    if (!blob) throw new Error("No pudimos optimizar la imagen. Prueba con otra foto.");
    return blob;
  }

  /* ======================================================================
     Categorías
     ====================================================================== */

  async function vistaCategorias(cont, seq) {
    const [resCategorias, resProductos] = await Promise.all([
      GO.db.from("categorias").select("id, nombre, slug, descripcion, orden, visible").order("orden", { ascending: true }).order("nombre", { ascending: true }),
      GO.db.from("productos").select("id, categoria_id")
    ]);
    if (resCategorias.error) throw resCategorias.error;
    if (resProductos.error) throw resProductos.error;
    if (seq !== estado.seq) return;
    estado.categorias = resCategorias.data || [];
    const productos = resProductos.data || [];
    const conteo = {};
    productos.forEach((p) => { if (p.categoria_id) conteo[p.categoria_id] = (conteo[p.categoria_id] || 0) + 1; });

    const filas = estado.categorias.length
      ? estado.categorias.map((c) => {
          const n = conteo[c.id] || 0;
          return (
            '<article class="adm-fila' + (c.visible ? "" : " adm-fila--apagada") + '">' +
              '<div class="adm-fila__foto" style="display:grid;place-items:center;font-family:var(--serif);font-size:1.7rem;color:var(--rosa-oscuro);font-weight:500">' + esc(String(c.nombre || "G").trim().charAt(0).toUpperCase() || "G") + "</div>" +
              '<div class="adm-fila__datos">' +
                '<div class="adm-fila__nombre">' + esc(c.nombre) + "</div>" +
                '<div class="adm-fila__meta"><b>' + n + (n === 1 ? " producto" : " productos") + "</b> · Enlace: " + esc(c.slug) + " · Orden " + esc(c.orden) + "</div>" +
                (c.descripcion ? '<div class="adm-fila__meta">' + esc(c.descripcion) + "</div>" : "") +
              "</div>" +
              '<div class="adm-fila__toggles">' +
                '<label class="adm-toggle adm-toggle--apagado" title="Visible en la tienda"><input type="checkbox" data-toggle-categoria="visible" data-id="' + esc(c.id) + '"' + (c.visible ? " checked" : "") + '><span class="adm-toggle__pista"></span><span>Visible en la tienda</span></label>' +
              "</div>" +
              '<div class="adm-fila__acciones">' +
                '<button type="button" class="btn btn--claro btn--mini" data-editar-categoria="' + esc(c.id) + '">' + icono("editar") + " Editar</button>" +
                '<button type="button" class="btn btn--icono btn--peligro" data-borrar-categoria="' + esc(c.id) + '" aria-label="Eliminar categoría ' + esc(c.nombre) + '" title="Eliminar categoría">' + icono("basura") + "</button>" +
              "</div>" +
            "</article>"
          );
        }).join("")
      : '<div class="adm-panel"><div class="adm-vacio">' + icono("etiqueta") +
          "<strong>Todavía no hay categorías</strong>" +
          "<span>Crea categorías como Limpieza, Hidratación o Protección Solar para organizar el catálogo. Después vas a poder asignarlas a cada producto.</span>" +
        "</div></div>";

    cont.innerHTML =
      cabecera(
        "Categorías",
        "Organiza el catálogo por tipo de producto. El orden define cómo aparecen los filtros en la tienda y en la portada.",
        '<button type="button" class="btn btn--oscuro" data-nueva-categoria>' + icono("mas") + " Nueva categoría</button>"
      ) +
      '<div class="adm-lista">' + filas + "</div>";

    cont.oninput = null;

    cont.onchange = async function (evento) {
      const input = evento.target.closest('[data-toggle-categoria="visible"]');
      if (!input) return;
      const id = input.getAttribute("data-id");
      const cat = estado.categorias.find((c) => c.id === id);
      if (!cat) return;
      const valor = input.checked;
      const anterior = !valor;
      input.disabled = true;
      try {
        const { error } = await GO.db.from("categorias").update({ visible: valor }).eq("id", id);
        if (error) throw error;
        cat.visible = valor;
        GO.toast(valor ? "Categoría visible en la tienda." : "Categoría oculta en la tienda.");
      } catch (error) {
        input.checked = anterior;
        GO.toast(mensajeGuardado(error), "error");
      }
      input.disabled = false;
      const fila = input.closest(".adm-fila");
      if (fila) fila.classList.toggle("adm-fila--apagada", !cat.visible);
    };

    cont.onclick = async function (evento) {
      if (evento.target.closest("[data-nueva-categoria]")) { abrirModalCategoria(null, cont, conteo); return; }
      const editar = evento.target.closest("[data-editar-categoria]");
      if (editar) {
        const cat = estado.categorias.find((c) => c.id === editar.getAttribute("data-editar-categoria"));
        if (cat) abrirModalCategoria(cat, cont, conteo);
        return;
      }
      const borrar = evento.target.closest("[data-borrar-categoria]");
      if (borrar) {
        const cat = estado.categorias.find((c) => c.id === borrar.getAttribute("data-borrar-categoria"));
        if (!cat) return;
        const n = conteo[cat.id] || 0;
        const seguro = await confirmar({
          titulo: "¿Eliminar esta categoría?",
          texto: "«" + cat.nombre + "» se elimina del catálogo." + (n ? " Los " + n + (n === 1 ? " producto que pertenece" : " productos que pertenecen") + " a esta categoría no se borran: quedan como «Sin categoría»." : " No tiene productos asignados."),
          textoAceptar: "Eliminar categoría",
          peligro: true
        });
        if (!seguro) return;
        try {
          const { error } = await GO.db.from("categorias").delete().eq("id", cat.id);
          if (error) throw error;
          GO.toast("Categoría eliminada.");
          await cargarSeccion("categorias");
          refrescarContadores();
        } catch (error) {
          GO.toast(mensajeGuardado(error), "error");
        }
      }
    };
  }

  function abrirModalCategoria(cat, cont, conteo) {
    const esNueva = !cat;
    const c = cat || { nombre: "", slug: "", descripcion: "", orden: 0, visible: true };
    const html =
      '<div class="adm-modal__cabeza">' +
        "<h2>" + (esNueva ? "Nueva <em>categoría</em>" : "Editar <em>categoría</em>") + "</h2>" +
        "<p>Agrupa productos por necesidad o tipo de cuidado. Los clientes la ven como filtro en el catálogo.</p>" +
      "</div>" +
      '<form id="adm-form-categoria" class="adm-form" novalidate autocomplete="off">' +
        '<div class="campo ancho"><label for="adm-cat-nombre">Nombre *</label>' +
          '<input id="adm-cat-nombre" name="nombre" maxlength="70" value="' + esc(c.nombre) + '" placeholder="Ej. Hidratación" required></div>' +
        '<div class="campo"><label for="adm-cat-slug">Enlace (slug) *</label>' +
          '<input id="adm-cat-slug" name="slug" maxlength="80" value="' + esc(c.slug) + '" placeholder="hidratacion" required>' +
          '<span class="campo__ayuda">Minúsculas, números y guiones.</span></div>' +
        '<div class="campo"><label for="adm-cat-orden">Orden</label>' +
          '<input id="adm-cat-orden" name="orden" type="number" step="1" value="' + esc(c.orden == null ? 0 : c.orden) + '">' +
          '<span class="campo__ayuda">Menor número aparece primero.</span></div>' +
        '<div class="campo ancho"><label for="adm-cat-descripcion">Descripción breve</label>' +
          '<textarea id="adm-cat-descripcion" name="descripcion" maxlength="220" placeholder="Ej. para mantener la piel cómoda e hidratada.">' + esc(c.descripcion || "") + "</textarea></div>" +
        '<div class="campo ancho"><span class="campo__etiqueta">Visibilidad</span>' +
          '<div class="adm-interruptores"><label class="adm-toggle adm-toggle--apagado"><input type="checkbox" name="visible"' + (c.visible ? " checked" : "") + '><span class="adm-toggle__pista"></span><span>Visible en la tienda</span></label></div>' +
          '<span class="campo__ayuda">Si la ocultas, desaparece de los filtros y de la portada, pero sus productos siguen publicados.</span></div>' +
        '<div id="adm-cat-error" class="aviso-caja aviso-caja--error ancho" hidden></div>' +
        '<div class="adm-modal__pie ancho">' +
          (esNueva ? "" : '<button type="button" class="btn btn--peligro btn--pequeno" data-borrar-categoria-modal>' + icono("basura") + " Eliminar categoría</button>") +
          '<button type="button" class="btn btn--claro" data-cancelar-modal>Cancelar</button>' +
          '<button type="submit" class="btn btn--oscuro">' + icono("check") + " " + (esNueva ? "Guardar categoría" : "Guardar cambios") + "</button>" +
        "</div>" +
      "</form>";
    let caja = GO.modal.abrir(html, { onCerrar: function () { caja = null; } });
    const form = caja.querySelector("#adm-form-categoria");
    const nombre = caja.querySelector("#adm-cat-nombre");
    const slug = caja.querySelector("#adm-cat-slug");
    let slugTocado = !esNueva;
    const aviso = function (mensaje) {
      const box = caja.querySelector("#adm-cat-error");
      if (!box) return;
      if (!mensaje) { box.hidden = true; box.innerHTML = ""; return; }
      box.hidden = false;
      box.innerHTML = icono("alerta") + "<span>" + esc(mensaje) + "</span>";
    };
    nombre.addEventListener("input", function () {
      if (!slugTocado) slug.value = GO.slugify(nombre.value);
    });
    slug.addEventListener("input", function () { slugTocado = slug.value.trim().length > 0; });

    caja.addEventListener("click", async function (evento) {
      if (evento.target.closest("[data-cancelar-modal]") || evento.target.closest(".modal__cerrar")) { GO.modal.cerrar(); return; }
      if (!evento.target.closest("[data-borrar-categoria-modal]")) return;
      const n = conteo && conteo[cat.id] ? conteo[cat.id] : 0;
      const seguro = await confirmar({
        titulo: "¿Eliminar esta categoría?",
        texto: "«" + cat.nombre + "» se elimina del catálogo." + (n ? " Sus " + n + (n === 1 ? " producto queda" : " productos quedan") + " sin categoría." : ""),
        textoAceptar: "Eliminar categoría",
        peligro: true
      });
      if (!seguro) return;
      try {
        const { error } = await GO.db.from("categorias").delete().eq("id", cat.id);
        if (error) throw error;
        GO.modal.cerrar(false);
        GO.toast("Categoría eliminada.");
        await cargarSeccion("categorias");
        refrescarContadores();
      } catch (error) {
        aviso(mensajeGuardado(error));
      }
    });

    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      aviso("");
      const nombreVal = nombre.value.trim();
      const slugVal = GO.slugify(slug.value.trim() || nombreVal);
      const ordenRaw = caja.querySelector("#adm-cat-orden").value.trim();
      const ordenNum = ordenRaw === "" ? 0 : Number(ordenRaw);
      const visible = !!form.querySelector('[name="visible"]').checked;
      const descripcion = caja.querySelector("#adm-cat-descripcion").value.trim();
      if (!nombreVal) { aviso("Escribe el nombre de la categoría."); nombre.focus(); return; }
      if (!slugVal) { aviso("El enlace (slug) no puede quedar vacío."); slug.focus(); return; }
      if (!Number.isInteger(ordenNum)) { aviso("El orden debe ser un número entero."); return; }
      const payload = { nombre: nombreVal, slug: slugVal, descripcion: descripcion || null, orden: ordenNum, visible: visible };
      const boton = form.querySelector('button[type="submit"]');
      if (boton) { boton.disabled = true; boton.setAttribute("aria-busy", "true"); }
      try {
        const respuesta = esNueva
          ? await GO.db.from("categorias").insert(payload)
          : await GO.db.from("categorias").update(payload).eq("id", cat.id);
        if (respuesta.error) throw respuesta.error;
        GO.modal.cerrar(false);
        GO.toast(esNueva ? "Categoría creada." : "Cambios guardados.");
        await cargarSeccion("categorias");
        refrescarContadores();
      } catch (error) {
        if (boton) { boton.disabled = false; boton.removeAttribute("aria-busy"); }
        aviso(mensajeGuardado(error));
      }
    });
    setTimeout(function () { try { nombre.focus({ preventScroll: true }); } catch (e) { /* nada */ } }, 70);
  }

  /* ======================================================================
     Pedidos
     ====================================================================== */

  function telefonoPedido(p) {
    const numero = numeroWa(p.cliente_telefono);
    return numero || "";
  }

  function htmlPedidoAdmin(p) {
    const items = Array.isArray(p.items) ? p.items : [];
    const filas = items.map((item) => {
      const cantidad = Number(item.cantidad) || 1;
      const subtotal = Number(item.subtotal);
      const importe = Number.isFinite(subtotal) ? subtotal : (Number(item.precio) || 0) * cantidad;
      return (
        "<li><span>" + esc(cantidad) + " × " + esc(item.nombre || "Producto") +
          (item.tamano ? ' <span style="color:var(--gris)">(' + esc(item.tamano) + ")</span>" : "") +
        "</span><span>" + GO.dinero(importe) + "</span></li>"
      );
    }).join("");
    const telefono = telefonoPedido(p);
    const nombre = String(p.cliente_nombre || "").trim();
    const mensaje = "Hola" + (nombre ? " " + nombre.split(/\s+/)[0] : "") + ", te escribimos de GO Skin Care & Beauty por tu pedido " + (p.codigo || "") + ". Estamos revisando los detalles para coordinar el envío y el pago.";
    const wa = telefono
      ? '<a class="btn btn--wa btn--pequeno" href="' + esc(GO.urlWhatsApp(mensaje, telefono)) + '" target="_blank" rel="noopener">' + icono("wa") + " Escribir al cliente</a>"
      : "";
    const opciones = ESTADOS_PEDIDO.map((e) => '<option value="' + e + '"' + (e === p.estado ? " selected" : "") + ">" + esc(GO.estadoEtiqueta(e)) + "</option>").join("");
    return (
      '<article class="adm-pedido" data-pedido="' + esc(p.id) + '">' +
        '<div class="adm-pedido__cabeza">' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:.55rem .9rem">' +
            '<span class="adm-pedido__codigo">' + esc(p.codigo || "") + "</span>" +
            pillPedido(p.estado) +
          "</div>" +
          '<span class="adm-pedido__fecha">' + esc(GO.fecha(p.creado_en, true)) + "</span>" +
        "</div>" +
        '<div class="adm-pedido__grid">' +
          '<div>' +
            '<ul class="adm-pedido__items">' + (filas || '<li><span>Sin detalle de productos</span></li>') + "</ul>" +
            '<div class="adm-pedido__total"><span>Total</span><span>' + GO.dinero(p.total) + "</span></div>" +
          "</div>" +
          '<div class="adm-pedido__cliente">' +
            "<b>" + esc(nombre || "Cliente sin nombre") + "</b>" +
            (p.cliente_telefono
              ? '<span>' + esc(GO.formatearTelefono(p.cliente_telefono)) + (telefono ? ' · <a href="' + esc(GO.urlWhatsApp(mensaje, telefono)) + '" target="_blank" rel="noopener">Abrir WhatsApp</a>' : "") + "</span>"
              : "<span>Sin teléfono registrado</span>") +
            (p.nota ? '<div class="adm-pedido__nota">Nota: ' + esc(p.nota) + "</div>" : "") +
          "</div>" +
        "</div>" +
        '<div class="adm-pedido__pie">' +
          '<div class="adm-pedido__estado">' +
            '<label for="pedido-estado-' + esc(p.id) + '">Estado del pedido</label>' +
            '<select class="adm-select" id="pedido-estado-' + esc(p.id) + '" data-select-estado="' + esc(p.id) + '" aria-label="Estado del pedido ' + esc(p.codigo || "") + '">' + opciones + "</select>" +
          "</div>" +
          '<div style="display:flex;flex-wrap:wrap;gap:.45rem">' +
            wa +
            '<button type="button" class="btn btn--oscuro btn--pequeno" data-guardar-estado="' + esc(p.id) + '">' + icono("check") + " Guardar estado</button>" +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function filtrarPedidos() {
    const q = GO.normalizar(estado.busquedaPedido || "");
    const digitos = GO.digitos(estado.busquedaPedido || "");
    const f = estado.filtroPedido || "todos";
    return (estado.pedidos || []).filter((p) => {
      if (f !== "todos" && p.estado !== f) return false;
      if (!q) return true;
      const items = Array.isArray(p.items) ? p.items : [];
      const texto = GO.normalizar([
        p.codigo, p.cliente_nombre, p.cliente_telefono, p.nota,
        items.map((i) => i.nombre || "").join(" ")
      ].join(" "));
      if (digitos && GO.digitos(p.cliente_telefono || "").includes(digitos)) return true;
      return q.split(/\s+/).every((parte) => texto.includes(parte));
    });
  }

  function pintarListaPedidos(cont) {
    const listaEl = cont.querySelector("#adm-pedidos-lista");
    if (!listaEl) return;
    const lista = filtrarPedidos();
    if (!lista.length) {
      const hayFiltros = !!(estado.busquedaPedido || (estado.filtroPedido && estado.filtroPedido !== "todos"));
      listaEl.innerHTML =
        '<div class="adm-panel"><div class="adm-vacio">' + icono(hayFiltros ? "buscar" : "pedidos") +
          "<strong>" + (hayFiltros ? "No hay pedidos que coincidan" : "Todavía no hay pedidos") + "</strong>" +
          "<span>" + (hayFiltros ? "Prueba con otro código, nombre o teléfono, o cambia el filtro de estado." : "Cuando un cliente concrete su pedido desde la web, lo vas a ver acá con su código, detalle y contacto para coordinar por WhatsApp.") + "</span>" +
          (hayFiltros ? '<button type="button" class="btn btn--claro btn--pequeno" data-limpiar-pedidos style="margin-top:.5rem">Limpiar filtros</button>' : "") +
        "</div></div>";
      return;
    }
    listaEl.innerHTML = lista.map(htmlPedidoAdmin).join("");
  }

  async function vistaPedidos(cont, seq) {
    const { data, error } = await GO.db.from("pedidos")
      .select("id, codigo, user_id, cliente_nombre, cliente_telefono, items, subtotal, total, nota, estado, creado_en")
      .order("creado_en", { ascending: false }).limit(200);
    if (error) throw error;
    if (seq !== estado.seq) return;
    estado.pedidos = data || [];
    estado.pedidosPendientes = estado.pedidos.filter((p) => p.estado === "pendiente").length;
    estado.solicitudesPendientes = esSuper() ? estado.solicitudesPendientes : 0;
    actualizarNav();

    cont.innerHTML =
      cabecera("Pedidos", "Cada pedido se guarda acá antes de abrir WhatsApp, con precios y disponibilidad validados por el sistema. Actualiza el estado a medida que avanzas.") +
      '<div class="adm-info">' + icono("info") +
        "<span>El envío y el pago se coordinan directamente por WhatsApp con el cliente. Usa «Escribir al cliente» para abrir el chat con el mensaje listo.</span>" +
      "</div>" +
      '<div class="adm-herramientas">' +
        '<label class="adm-buscador">' + icono("buscar") +
          '<input type="search" id="adm-ped-buscar" placeholder="Buscar por código, cliente, teléfono o producto…" aria-label="Buscar pedidos" autocomplete="off">' +
        "</label>" +
        '<select class="adm-select" id="adm-ped-filtro" aria-label="Filtrar pedidos por estado">' +
          '<option value="todos">Todos los estados</option>' +
          '<option value="pendiente">Pendientes</option>' +
          '<option value="confirmado">Confirmados</option>' +
          '<option value="entregado">Entregados</option>' +
          '<option value="cancelado">Cancelados</option>' +
        "</select>" +
      "</div>" +
      '<div class="adm-lista" id="adm-pedidos-lista"></div>';

    const buscar = cont.querySelector("#adm-ped-buscar");
    const filtro = cont.querySelector("#adm-ped-filtro");
    if (buscar) buscar.value = estado.busquedaPedido || "";
    if (filtro) filtro.value = estado.filtroPedido || "todos";
    pintarListaPedidos(cont);

    const alBuscar = GO.debounce(function () {
      estado.busquedaPedido = buscar ? buscar.value : "";
      pintarListaPedidos(cont);
    }, 140);

    cont.oninput = function (evento) {
      if (evento.target && evento.target.id === "adm-ped-buscar") alBuscar();
    };

    cont.onchange = function (evento) {
      const selector = evento.target.closest("#adm-ped-filtro");
      if (!selector) return;
      estado.filtroPedido = selector.value;
      pintarListaPedidos(cont);
    };

    cont.onclick = async function (evento) {
      if (evento.target.closest("[data-limpiar-pedidos]")) {
        estado.busquedaPedido = "";
        estado.filtroPedido = "todos";
        if (buscar) buscar.value = "";
        if (filtro) filtro.value = "todos";
        pintarListaPedidos(cont);
        return;
      }
      const guardar = evento.target.closest("[data-guardar-estado]");
      if (!guardar) return;
      const id = guardar.getAttribute("data-guardar-estado");
      const pedido = (estado.pedidos || []).find((p) => p.id === id);
      if (!pedido) return;
      const selector = cont.querySelector('[data-select-estado="' + id + '"]');
      const nuevo = selector ? selector.value : "";
      if (!ESTADOS_PEDIDO.includes(nuevo)) return;
      if (nuevo === pedido.estado) { GO.toast("El pedido ya está en ese estado."); return; }
      guardar.disabled = true;
      guardar.setAttribute("aria-busy", "true");
      try {
        const { error } = await GO.db.from("pedidos").update({ estado: nuevo, actualizado_en: new Date().toISOString() }).eq("id", id);
        if (error) throw error;
        pedido.estado = nuevo;
        GO.toast("Estado del pedido actualizado a «" + GO.estadoEtiqueta(nuevo) + "».");
        await refrescarContadores();
        pintarListaPedidos(cont);
      } catch (error) {
        guardar.disabled = false;
        guardar.removeAttribute("aria-busy");
        GO.toast(mensajeGuardado(error), "error");
      }
    };
  }

  /* ======================================================================
     Ajustes de la tienda
     ====================================================================== */

  async function vistaAjustes(cont, seq) {
    const { data, error } = await GO.db.from("ajustes").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    if (seq !== estado.seq) return;
    const a = Object.assign({}, GO.AJUSTES_DEFECTO, GO.ajustes || {}, data || {});

    cont.innerHTML =
      cabecera("Ajustes", "Estos datos alimentan la portada, el pie de página y todos los botones de WhatsApp. Los cambios se ven al instante en el panel y al recargar la tienda.") +
      '<div class="adm-panel">' +
        '<form id="adm-form-ajustes" class="adm-form" novalidate autocomplete="off">' +
          '<div class="adm-form__seccion" style="margin-top:0;padding-top:0;border-top:0">Contacto y redes</div>' +
          '<div class="campo"><label for="adm-aj-whatsapp">WhatsApp de la tienda *</label>' +
            '<input id="adm-aj-whatsapp" name="whatsapp" type="tel" inputmode="tel" maxlength="24" value="' + esc(a.whatsapp || "") + '" placeholder="584121084502" required>' +
            '<span class="campo__ayuda">Código de país + número, solo dígitos. Ej. 58 412 108 4502 → 584121084502.</span></div>' +
          '<div class="campo"><label for="adm-aj-email">Correo de contacto</label>' +
            '<input id="adm-aj-email" name="email_contacto" type="email" maxlength="120" value="' + esc(a.email_contacto || "") + '" placeholder="hola@tutienda.com (opcional)">' +
            '<span class="campo__ayuda">Si lo dejas vacío, no se muestra en el pie de página.</span></div>' +
          '<div class="campo"><label for="adm-aj-ig-usuario">Usuario de Instagram *</label>' +
            '<input id="adm-aj-ig-usuario" name="instagram_usuario" maxlength="60" value="' + esc(a.instagram_usuario || "") + '" placeholder="skincarebeautygoma" required>' +
            '<span class="campo__ayuda">Sin la arroba. Se muestra como @usuario en el pie.</span></div>' +
          '<div class="campo"><label for="adm-aj-ig-url">Enlace de Instagram *</label>' +
            '<input id="adm-aj-ig-url" name="instagram" type="url" maxlength="200" value="' + esc(a.instagram || "") + '" placeholder="https://www.instagram.com/skincarebeautygoma/" required>' +
            '<span class="campo__ayuda">Si lo dejas vacío, se arma solo con el usuario.</span></div>' +
          '<div class="adm-form__seccion">Portada</div>' +
          '<div class="campo"><label for="adm-aj-hero-etiqueta">Etiqueta superior *</label>' +
            '<input id="adm-aj-hero-etiqueta" name="hero_etiqueta" maxlength="90" value="' + esc(a.hero_etiqueta || "") + '" required></div>' +
          '<div class="campo"><label for="adm-aj-hero-titulo">Titular principal *</label>' +
            '<input id="adm-aj-hero-titulo" name="hero_titulo" maxlength="90" value="' + esc(a.hero_titulo || "") + '" required>' +
            '<span class="campo__ayuda">Si incluye una coma, la frase después de la coma se muestra en cursiva y en segundo renglón.</span></div>' +
          '<div class="campo ancho"><label for="adm-aj-hero-subtitulo">Bajada del titular *</label>' +
            '<textarea id="adm-aj-hero-subtitulo" name="hero_subtitulo" maxlength="220" rows="3" required>' + esc(a.hero_subtitulo || "") + "</textarea></div>" +
          '<div class="adm-form__seccion">Cintillo y envíos</div>' +
          '<div class="campo ancho"><label for="adm-aj-banner">Texto del cintillo superior *</label>' +
            '<textarea id="adm-aj-banner" name="banner_texto" maxlength="180" rows="2" required>' + esc(a.banner_texto || "") + "</textarea>" +
            '<span class="campo__ayuda">Separa cada frase con «·» o «|». Se usa en la barra de anuncio y en la cinta animada de la portada.</span></div>' +
          '<div class="campo ancho"><label for="adm-aj-envios">Mensaje de envíos y pagos *</label>' +
            '<textarea id="adm-aj-envios" name="envios_texto" maxlength="260" rows="3" required>' + esc(a.envios_texto || "") + "</textarea>" +
            '<span class="campo__ayuda">Aparece en la ficha de cada producto, en el carrito y en el pie. Debe dejar claro que el envío y el pago se coordinan por WhatsApp.</span></div>' +
          '<div id="adm-aj-error" class="aviso-caja aviso-caja--error ancho" hidden></div>' +
          '<div class="adm-modal__pie ancho">' +
            '<button type="button" class="btn btn--claro" data-reiniciar-ajustes>Descartar cambios</button>' +
            '<button type="submit" class="btn btn--oscuro">' + icono("check") + " Guardar ajustes</button>" +
          "</div>" +
        "</form>" +
      "</div>";

    const form = cont.querySelector("#adm-form-ajustes");
    const aviso = function (mensaje, tipo) {
      const box = cont.querySelector("#adm-aj-error");
      if (!box) return;
      if (!mensaje) { box.hidden = true; box.innerHTML = ""; return; }
      box.hidden = false;
      box.className = "aviso-caja aviso-caja--" + (tipo || "error") + " ancho";
      box.innerHTML = icono(tipo === "exito" ? "check" : "alerta") + "<span>" + esc(mensaje) + "</span>";
    };
    const v = (id) => { const el = cont.querySelector("#" + id); return el ? el.value.trim() : ""; };

    cont.onclick = function (evento) {
      if (!evento.target.closest("[data-reiniciar-ajustes]")) return;
      const actual = Object.assign({}, GO.ajustes || {});
      const poner = (id, val) => { const el = cont.querySelector("#" + id); if (el) el.value = val == null ? "" : val; };
      poner("adm-aj-whatsapp", actual.whatsapp);
      poner("adm-aj-email", actual.email_contacto);
      poner("adm-aj-ig-usuario", actual.instagram_usuario);
      poner("adm-aj-ig-url", actual.instagram);
      poner("adm-aj-hero-etiqueta", actual.hero_etiqueta);
      poner("adm-aj-hero-titulo", actual.hero_titulo);
      poner("adm-aj-hero-subtitulo", actual.hero_subtitulo);
      poner("adm-aj-banner", actual.banner_texto);
      poner("adm-aj-envios", actual.envios_texto);
      aviso("");
      GO.toast("Volvimos a los últimos ajustes guardados.");
    };

    form.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      aviso("");
      const whatsappCrudo = GO.digitos(v("adm-aj-whatsapp"));
      let whatsapp = whatsappCrudo;
      if (whatsapp.length === 11 && whatsapp.charAt(0) === "0" && whatsapp.charAt(1) === "4") whatsapp = "58" + whatsapp.slice(1);
      else if (whatsapp.length === 10 && whatsapp.charAt(0) === "4") whatsapp = "58" + whatsapp;
      if (whatsapp.length < 10) { aviso("Revisa el número de WhatsApp: incluye el código de país y el número completo (solo dígitos)."); return; }

      const email = v("adm-aj-email");
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { aviso("Revisa que el correo de contacto esté bien escrito o déjalo vacío."); return; }

      let usuarioIg = v("adm-aj-ig-usuario").replace(/^@+/, "").replace(/\s+/g, "");
      let urlIg = v("adm-aj-ig-url");
      if (!usuarioIg && urlIg) {
        const coincide = urlIg.match(/instagram\.com\/([^/?#]+)/i);
        if (coincide) usuarioIg = coincide[1].replace(/^@+/, "");
      }
      if (!urlIg && usuarioIg) urlIg = "https://www.instagram.com/" + usuarioIg + "/";
      else if (urlIg && !/^https?:\/\//i.test(urlIg)) urlIg = "https://www.instagram.com/" + urlIg.replace(/^@+/, "").replace(/\/+$/, "") + "/";
      if (!usuarioIg) { aviso("Escribe el usuario de Instagram (sin la arroba)."); return; }
      if (!/^https?:\/\/[^\s]+$/i.test(urlIg)) { aviso("Revisa el enlace de Instagram: debe empezar con https://"); return; }

      const textos = {
        hero_etiqueta: v("adm-aj-hero-etiqueta"),
        hero_titulo: v("adm-aj-hero-titulo"),
        hero_subtitulo: v("adm-aj-hero-subtitulo"),
        banner_texto: v("adm-aj-banner"),
        envios_texto: v("adm-aj-envios")
      };
      const etiquetas = {
        hero_etiqueta: "la etiqueta superior de la portada",
        hero_titulo: "el titular principal",
        hero_subtitulo: "la bajada del titular",
        banner_texto: "el texto del cintillo",
        envios_texto: "el mensaje de envíos y pagos"
      };
      for (const clave of Object.keys(textos)) {
        if (!textos[clave]) { aviso("Completa " + etiquetas[clave] + ": es un texto obligatorio."); return; }
      }

      const payload = Object.assign({
        whatsapp: whatsapp,
        instagram: urlIg,
        instagram_usuario: usuarioIg,
        email_contacto: email || null,
        actualizado_en: new Date().toISOString()
      }, textos);

      const boton = form.querySelector('button[type="submit"]');
      if (boton) { boton.disabled = true; boton.setAttribute("aria-busy", "true"); }
      try {
        const { error } = await GO.db.from("ajustes").update(payload).eq("id", 1);
        if (error) throw error;
        GO.ajustes = Object.assign({}, GO.ajustes, payload);
        if (!GO.ajustes.email_contacto) GO.ajustes.email_contacto = null;
        const wa = cont.querySelector("#adm-aj-whatsapp");
        if (wa) wa.value = whatsapp;
        const igU = cont.querySelector("#adm-aj-ig-usuario");
        if (igU) igU.value = usuarioIg;
        const igUrl = cont.querySelector("#adm-aj-ig-url");
        if (igUrl) igUrl.value = urlIg;
        GO.aplicarEnlacesWa(document);
        GO.toast("Ajustes guardados. Ya se aplican en la tienda.");
        aviso("Ajustes guardados. Recarga la tienda para verlos si la tenías abierta en otra pestaña.", "exito");
      } catch (error) {
        aviso(mensajeGuardado(error));
      }
      if (boton) { boton.disabled = false; boton.removeAttribute("aria-busy"); }
    });
  }

  /* ======================================================================
     Equipo (solo superadministradora)
     ====================================================================== */

  function etiquetaRolOpcion(r) {
    return { cliente: "Cliente", admin: "Administradora", superadmin: "Superadministradora" }[r] || r;
  }

  function htmlSolicitud(s, esPendiente) {
    const fecha = s.creado_en ? fechaCorta(s.creado_en) : "";
    const mensaje = s.mensaje ? "«" + s.mensaje + "»" : "Sin mensaje.";
    if (esPendiente) {
      return (
        '<div class="adm-solicitud" data-solicitud="' + esc(s.id) + '">' +
          '<div class="adm-solicitud__datos">' +
            "<strong>" + esc(s.email || "Sin correo") + "</strong>" +
            "<span>Solicitud del " + esc(fecha) + " · " + esc(mensaje) + "</span>" +
          "</div>" +
          '<div class="adm-solicitud__acciones">' +
            '<button type="button" class="btn btn--oscuro btn--mini" data-resolver-solicitud="' + esc(s.id) + '" data-aprobar="1">' + icono("check") + " Aprobar</button>" +
            '<button type="button" class="btn btn--claro btn--mini" data-resolver-solicitud="' + esc(s.id) + '" data-aprobar="0">' + icono("cerrar") + " Rechazar</button>" +
          "</div>" +
        "</div>"
      );
    }
    return (
      '<div class="adm-solicitud" style="background:var(--crema);border-color:var(--linea)">' +
        '<div class="adm-solicitud__datos">' +
          "<strong>" + esc(s.email || "Sin correo") + "</strong>" +
          "<span>Del " + esc(fecha) + (s.resuelto_en ? " · Resuelta el " + esc(fechaCorta(s.resuelto_en)) : "") + " · " + esc(mensaje) + "</span>" +
        "</div>" +
        '<span class="estado-pill estado-pill--' + esc(s.estado) + '">' + esc(GO.estadoEtiqueta(s.estado)) + "</span>" +
      "</div>"
    );
  }

  function filtrarUsuarios() {
    const q = GO.normalizar(estado.busquedaEquipo || "");
    if (!q) return estado.usuarios || [];
    return (estado.usuarios || []).filter((u) =>
      GO.normalizar([u.nombre, u.email, u.telefono, u.rol, nombreEstadoUsuario(u.estado)].join(" ")).includes(q)
    );
  }

  function htmlUsuarioAdmin(u) {
    const esYo = !!(estado.user && u.id === estado.user.id);
    const nombre = u.nombre || (u.email || "").split("@")[0] || "Sin nombre";
    return (
      '<article class="adm-usuario" data-usuario="' + esc(u.id) + '">' +
        '<div class="adm-usuario__datos">' +
          "<strong>" + esc(nombre) + (esYo ? " (tú)" : "") + "</strong>" +
          "<span>" + esc(u.email || "Sin correo") + (u.telefono ? " · " + esc(GO.formatearTelefono(u.telefono)) : "") + "</span>" +
        "</div>" +
        '<select class="adm-select adm-usuario__rol" data-rol-usuario="' + esc(u.id) + '" aria-label="Rol de ' + esc(u.email || nombre) + '"' + (esYo ? ' disabled title="No puedes cambiar tu propio rol."' : "") + ">" +
          ROLES.map((r) => '<option value="' + r + '"' + (u.rol === r ? " selected" : "") + ">" + esc(etiquetaRolOpcion(r)) + "</option>").join("") +
        "</select>" +
        '<select class="adm-select adm-usuario__estado" data-estado-usuario="' + esc(u.id) + '" aria-label="Estado de ' + esc(u.email || nombre) + '"' + (esYo ? ' disabled title="No puedes cambiar tu propio estado."' : "") + ">" +
          ESTADOS_USUARIO.map((e) => '<option value="' + e + '"' + (u.estado === e ? " selected" : "") + ">" + esc(nombreEstadoUsuario(e)) + "</option>").join("") +
        "</select>" +
        '<div class="adm-usuario__guardar">' +
          '<button type="button" class="btn btn--oscuro btn--mini" data-guardar-usuario="' + esc(u.id) + '"' + (esYo ? ' disabled title="Tu propia cuenta no se puede modificar desde acá."' : "") + ">" + (esYo ? "Tu cuenta" : "Guardar") + "</button>" +
        "</div>" +
      "</article>"
    );
  }

  function pintarUsuarios(cont) {
    const lista = cont.querySelector("#adm-usuarios-lista");
    if (!lista) return;
    const usuarios = filtrarUsuarios();
    if (!usuarios.length) {
      lista.innerHTML =
        '<div class="adm-vacio">' + icono(estado.busquedaEquipo ? "buscar" : "usuarios") +
          "<strong>" + (estado.busquedaEquipo ? "No encontramos usuarios con esa búsqueda" : "Todavía no hay usuarios registrados") + "</strong>" +
          "<span>" + (estado.busquedaEquipo ? "Prueba con otro nombre, correo o teléfono." : "Cuando alguien cree su cuenta en la tienda, va a aparecer acá para que puedas asignarle un rol.") + "</span>" +
        "</div>";
      return;
    }
    lista.innerHTML = usuarios.map(htmlUsuarioAdmin).join("");
  }

  async function vistaEquipo(cont, seq) {
    if (!esSuper()) { irA("inicio", { sinHash: true }); return; }
    const [resSolicitudes, resUsuarios] = await Promise.all([
      GO.db.from("solicitudes_admin").select("id, user_id, email, mensaje, estado, creado_en, resuelto_en").order("creado_en", { ascending: false }).limit(100),
      GO.db.from("perfiles").select("id, email, nombre, telefono, rol, estado, creado_en").order("creado_en", { ascending: false }).limit(250)
    ]);
    if (resSolicitudes.error) throw resSolicitudes.error;
    if (resUsuarios.error) throw resUsuarios.error;
    if (seq !== estado.seq) return;

    estado.solicitudes = resSolicitudes.data || [];
    estado.usuarios = resUsuarios.data || [];
    const pendientes = estado.solicitudes.filter((s) => s.estado === "pendiente");
    const resueltas = estado.solicitudes.filter((s) => s.estado !== "pendiente").slice(0, 8);
    estado.solicitudesPendientes = pendientes.length;
    estado.pedidosPendientes = estado.pedidosPendientes || 0;
    actualizarNav();

    const bloquePendientes = pendientes.length
      ? pendientes.map((s) => htmlSolicitud(s, true)).join("")
      : '<div class="adm-vacio" style="padding:1.35rem 1rem">' + icono("check") +
          "<strong>No hay solicitudes pendientes</strong>" +
          "<span>Cuando una clienta pida acceso al panel desde Mi cuenta, la vas a ver acá para aprobarla o rechazarla.</span>" +
        "</div>";
    const bloqueResueltas = resueltas.length
      ? '<div style="margin-top:1.15rem"><p class="adm-panel__sub" style="margin-bottom:.5rem">Últimas solicitudes resueltas</p>' + resueltas.map((s) => htmlSolicitud(s, false)).join("") + "</div>"
      : "";

    cont.innerHTML =
      cabecera("Equipo", "Aprueba quién puede entrar al panel y administra los roles de las cuentas registradas. Solo la superadministradora tiene acceso a esta sección.") +
      '<section class="adm-panel">' +
        '<div class="adm-panel__cabeza">' +
          '<div><h2 class="adm-panel__titulo">Solicitudes de acceso' + (pendientes.length ? ' <span class="estado-pill estado-pill--pendiente">' + pendientes.length + " pendiente" + (pendientes.length === 1 ? "" : "s") + "</span>" : "") + "</h2>" +
          '<p class="adm-panel__sub">Al aprobar una solicitud, esa cuenta pasa a ser <b>Administradora</b> con estado aprobado. Al rechazarla, sigue siendo clienta.</p></div>' +
        "</div>" +
        bloquePendientes + bloqueResueltas +
      "</section>" +
      '<section class="adm-panel" style="margin-top:1.15rem">' +
        '<div class="adm-panel__cabeza">' +
          '<div><h2 class="adm-panel__titulo">Usuarios registrados</h2>' +
          '<p class="adm-panel__sub">' + estado.usuarios.length + (estado.usuarios.length === 1 ? " cuenta en total" : " cuentas en total") + ". Cambia el rol o el estado y toca «Guardar». Las cuentas bloqueadas no pueden ingresar ni solicitar acceso.</p></div>" +
        "</div>" +
        '<div class="adm-herramientas">' +
          '<label class="adm-buscador">' + icono("buscar") +
            '<input type="search" id="adm-equipo-buscar" placeholder="Buscar por nombre, correo, teléfono o rol…" aria-label="Buscar usuarios" autocomplete="off">' +
          "</label>" +
        "</div>" +
        '<div class="adm-lista" id="adm-usuarios-lista"></div>' +
      "</section>";

    const buscar = cont.querySelector("#adm-equipo-buscar");
    if (buscar) buscar.value = estado.busquedaEquipo || "";
    pintarUsuarios(cont);

    const alBuscar = GO.debounce(function () {
      estado.busquedaEquipo = buscar ? buscar.value : "";
      pintarUsuarios(cont);
    }, 140);
    cont.oninput = function (evento) {
      if (evento.target && evento.target.id === "adm-equipo-buscar") alBuscar();
    };
    cont.onchange = null;

    cont.onclick = async function (evento) {
      const resolver = evento.target.closest("[data-resolver-solicitud]");
      if (resolver) {
        const id = resolver.getAttribute("data-resolver-solicitud");
        const aprobar = resolver.getAttribute("data-aprobar") === "1";
        const sol = (estado.solicitudes || []).find((s) => s.id === id);
        if (!sol) return;
        const seguro = await confirmar({
          titulo: aprobar ? "¿Aprobar esta solicitud?" : "¿Rechazar esta solicitud?",
          texto: aprobar
            ? "«" + (sol.email || "esta cuenta") + "» va a recibir acceso completo al panel como Administradora: podrá gestionar productos, categorías, pedidos y ajustes."
            : "La solicitud de «" + (sol.email || "esta cuenta") + "» va a quedar rechazada. La persona va a poder enviar una nueva solicitud más adelante.",
          textoAceptar: aprobar ? "Aprobar acceso" : "Rechazar solicitud",
          peligro: !aprobar
        });
        if (!seguro) return;
        resolver.disabled = true;
        resolver.setAttribute("aria-busy", "true");
        try {
          const { data, error } = await GO.db.rpc("resolver_solicitud_admin", { p_solicitud: id, p_aprobar: aprobar });
          if (error) throw error;
          if (data && data.aviso) GO.toast(data.aviso);
          else GO.toast(aprobar ? "Acceso aprobado. La cuenta ya es administradora." : "Solicitud rechazada.");
          await cargarSeccion("equipo");
          refrescarContadores();
        } catch (error) {
          resolver.disabled = false;
          resolver.removeAttribute("aria-busy");
          GO.toast(mensajeGuardado(error), "error");
        }
        return;
      }

      const guardar = evento.target.closest("[data-guardar-usuario]");
      if (guardar) {
        const id = guardar.getAttribute("data-guardar-usuario");
        const usuario = (estado.usuarios || []).find((u) => u.id === id);
        if (!usuario) return;
        if (estado.user && id === estado.user.id) { GO.toast("Tu propia cuenta no se puede modificar desde acá."); return; }
        const fila = guardar.closest(".adm-usuario");
        const selRol = fila ? fila.querySelector("[data-rol-usuario]") : null;
        const selEstado = fila ? fila.querySelector("[data-estado-usuario]") : null;
        const rol = selRol ? selRol.value : usuario.rol;
        const estadoNuevo = selEstado ? selEstado.value : usuario.estado;
        if (!ROLES.includes(rol) || !ESTADOS_USUARIO.includes(estadoNuevo)) return;
        if (rol === usuario.rol && estadoNuevo === usuario.estado) { GO.toast("No cambiaste el rol ni el estado de esta cuenta."); return; }
        const seguro = await confirmar({
          titulo: "¿Guardar cambios en esta cuenta?",
          texto: "«" + (usuario.email || usuario.nombre || "esta cuenta") + "» va a pasar de " + etiquetaRolOpcion(usuario.rol) + " / " + nombreEstadoUsuario(usuario.estado) + " a " + etiquetaRolOpcion(rol) + " / " + nombreEstadoUsuario(estadoNuevo) + ".",
          textoAceptar: "Guardar cambios",
          peligro: rol === "cliente" || estadoNuevo === "bloqueado"
        });
        if (!seguro) {
          if (selRol) selRol.value = usuario.rol;
          if (selEstado) selEstado.value = usuario.estado;
          return;
        }
        guardar.disabled = true;
        guardar.setAttribute("aria-busy", "true");
        try {
          const { error } = await GO.db.rpc("admin_actualizar_usuario", { p_user_id: id, p_rol: rol, p_estado: estadoNuevo });
          if (error) throw error;
          GO.toast("Cuenta actualizada.");
          await cargarSeccion("equipo");
          refrescarContadores();
        } catch (error) {
          if (selRol) selRol.value = usuario.rol;
          if (selEstado) selEstado.value = usuario.estado;
          guardar.disabled = false;
          guardar.removeAttribute("aria-busy");
          GO.toast(mensajeGuardado(error), "error");
        }
      }
    };
  }



  /* ======================================================================
     Arranque
     ====================================================================== */

  function conectarDelegados() {
    const raiz = RAIZ();
    if (!raiz) return;
    raiz.addEventListener("click", function (evento) {
      const ver = evento.target.closest("[data-ver-clave]");
      if (ver) {
        const input = $(ver.getAttribute("data-ver-clave"));
        if (!input) return;
        const mostrar = input.type === "password";
        input.type = mostrar ? "text" : "password";
        ver.innerHTML = icono(mostrar ? "ojo_off" : "ojo");
        ver.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");
        ver.setAttribute("aria-pressed", mostrar ? "true" : "false");
        return;
      }
      const btnSeccion = evento.target.closest("[data-seccion]");
      if (btnSeccion) { irA(btnSeccion.getAttribute("data-seccion")); return; }
      const btnSalir = evento.target.closest("[data-salir]");
      if (btnSalir) { evento.preventDefault(); salir(); return; }
      const btnSolicitar = evento.target.closest("[data-solicitar-admin]");
      if (btnSolicitar) { evento.preventDefault(); solicitarAcceso(btnSolicitar); }
    });
  }

  async function iniciar() {
    if (!RAIZ()) return;
    conectarDelegados();
    window.addEventListener("hashchange", function () {
      if (!estado.user || !esAdminPerfil(estado.perfil)) return;
      const hash = (window.location.hash || "").replace("#", "");
      const permitidas = seccionesPermitidas().map((s) => s.id);
      if (permitidas.includes(hash) && hash !== estado.seccion) irA(hash, { sinHash: true });
    });
    GO.db.auth.onAuthStateChange(function (evento) {
      if (evento === "SIGNED_OUT" && estado.user) {
        estado.user = null;
        estado.perfil = null;
        mostrarLogin();
      }
    });
    try { await GO.cargarAjustes(); } catch (error) { /* usa valores por defecto */ }
    await comprobarSesion();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
