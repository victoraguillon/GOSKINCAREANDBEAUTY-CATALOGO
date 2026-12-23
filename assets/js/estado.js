/* ==========================================================================
   GO SKIN CARE & BEAUTY · estado de la tienda
   Cuenta, favoritos, carrito local, sincronización y cajón lateral.
   ========================================================================== */

(function () {
  "use strict";

  const GO = window.GO;
  const CLAVE_CARRITO = "go_carrito_v1";
  const CLAVE_FAVORITOS = "go_favoritos_v1";
  const CLAVE_NOMBRE = "go_pedido_nombre";
  const MAX_CANTIDAD = 50;

  let carrito = [];
  let favoritos = [];
  let temporizadorSync = null;
  let sincronizando = false;
  let iniciado = false;

  function leerJSON(clave, respaldo) {
    try {
      const valor = JSON.parse(localStorage.getItem(clave) || "null");
      return valor == null ? respaldo : valor;
    } catch (e) { return respaldo; }
  }

  function guardarJSON(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) { /* modo privado */ }
  }

  function normalizarItems(items) {
    if (!Array.isArray(items)) return [];
    const mapa = new Map();
    items.forEach((item) => {
      const id = item && typeof item.producto_id === "string" ? item.producto_id : null;
      if (!id) return;
      const cantidad = Math.min(MAX_CANTIDAD, Math.max(1, parseInt(item.cantidad, 10) || 1));
      mapa.set(id, Math.min(MAX_CANTIDAD, (mapa.get(id) || 0) + cantidad));
    });
    return Array.from(mapa, ([producto_id, cantidad]) => ({ producto_id, cantidad }));
  }

  function normalizarFavoritos(items) {
    if (!Array.isArray(items)) return [];
    return Array.from(new Set(items.filter((x) => typeof x === "string" && x.trim())));
  }

  function leerCarrito() { return normalizarItems(leerJSON(CLAVE_CARRITO, [])); }
  function leerFavoritos() { return normalizarFavoritos(leerJSON(CLAVE_FAVORITOS, [])); }

  function guardarCarritoLocal() { guardarJSON(CLAVE_CARRITO, carrito); }
  function guardarFavoritosLocal() { guardarJSON(CLAVE_FAVORITOS, favoritos); }

  const api = {};
  GO.estado = api;

  /* ---------- Datos y utilidades ---------- */

  api.items = () => carrito.map((x) => Object.assign({}, x));
  api.favoritos = () => favoritos.slice();
  api.contar = () => carrito.reduce((total, item) => total + item.cantidad, 0);
  api.esFavorito = (id) => favoritos.includes(id);
  api.nombreRecordado = () => { try { return localStorage.getItem(CLAVE_NOMBRE) || ""; } catch (e) { return ""; } };
  api.recordarNombre = (nombre) => { try { if (nombre) localStorage.setItem(CLAVE_NOMBRE, nombre); } catch (e) { /* nada */ } };

  api.cargarLineas = async function () {
    if (!carrito.length) return [];
    const ids = carrito.map((x) => x.producto_id);
    const { data, error } = await GO.db
      .from("productos")
      .select("id, slug, nombre, marca, precio, tamano, imagenes, disponible, visible, categoria_id")
      .in("id", ids)
      .eq("visible", true);
    if (error) throw error;
    const mapa = new Map((data || []).map((p) => [p.id, p]));
    return carrito.map((item) => {
      const producto = mapa.get(item.producto_id) || null;
      const disponible = !!(producto && producto.disponible);
      return {
        producto_id: item.producto_id,
        cantidad: item.cantidad,
        producto: producto,
        disponible: disponible,
        subtotal: producto ? Number(producto.precio) * item.cantidad : 0
      };
    });
  };

  /* ---------- Interfaz del carrito ---------- */

  api.actualizarContadores = function () {
    const total = api.contar();
    GO.qsa("[data-badge-carrito]").forEach((el) => {
      el.textContent = total > 99 ? "99+" : String(total);
      el.hidden = total === 0;
    });
    GO.qsa("[data-badge-fav]").forEach((el) => {
      el.textContent = favoritos.length > 99 ? "99+" : String(favoritos.length);
      el.hidden = favoritos.length === 0;
    });
    api.actualizarBotonesFavoritos();
  };

  api.actualizarBotonesFavoritos = function () {
    GO.qsa("[data-fav]").forEach((boton) => {
      const id = boton.getAttribute("data-fav");
      const activo = favoritos.includes(id);
      boton.setAttribute("aria-pressed", activo ? "true" : "false");
      boton.setAttribute("aria-label", activo ? "Quitar de favoritos" : "Sumar a favoritos");
      boton.setAttribute("title", activo ? "Quitar de favoritos" : "Sumar a favoritos");
    });
  };

  function htmlVacioCajon() {
    return (
      '<div class="cajon-vacio">' +
        '<div class="vacio__icono">' + GO.icono("bolsa") + "</div>" +
        '<h3 class="vacio__titulo">Tu carrito está vacío</h3>' +
        '<p class="vacio__texto">Todavía no elegiste nada. Explora el catálogo y arma tu rutina con calma.</p>' +
        '<a class="btn btn--oscuro" href="catalogo.html" data-cerrar-carrito>Ver el catálogo</a>' +
      "</div>"
    );
  }

  function htmlLineaCajon(linea) {
    const p = linea.producto;
    const foto = p ? GO.imagen(p) : GO.cfg.IMAGEN_FALLBACK;
    const nombre = p ? p.nombre : "Producto no disponible";
    const marca = p ? p.marca : "GO Skin Care";
    const link = p ? GO.urlProducto(p.slug) : "carrito.html";
    const agotado = !p || !p.disponible;
    const aviso = !p ? "Este producto ya no está publicado." : (!p.disponible ? "Agotado temporalmente." : "");
    return (
      '<article class="linea-carrito' + (agotado ? " linea-carrito--fuera" : "") + '">' +
        '<a class="linea-carrito__foto" href="' + GO.esc(link) + '"><img src="' + GO.esc(foto) + '" alt="' + GO.esc(nombre) + '" loading="lazy"></a>' +
        '<div class="linea-carrito__info">' +
          '<span class="linea-carrito__marca">' + GO.esc(marca) + "</span>" +
          '<h3 class="linea-carrito__nombre"><a href="' + GO.esc(link) + '">' + GO.esc(nombre) + "</a></h3>" +
          (p && p.tamano ? '<span class="linea-carrito__meta">' + GO.esc(p.tamano) + "</span>" : "") +
          (aviso ? '<span class="linea-carrito__aviso">' + GO.esc(aviso) + "</span>" : "") +
          '<div class="linea-carrito__fila">' +
            '<span class="linea-carrito__precio">' + (p ? GO.dinero(linea.subtotal) : "—") + "</span>" +
            '<div class="cantidad" role="group" aria-label="Cantidad de ' + GO.esc(nombre) + '">' +
              '<button type="button" data-carrito-accion="restar" data-id="' + GO.esc(linea.producto_id) + '" aria-label="Restar una unidad" ' + (linea.cantidad <= 1 || agotado ? "disabled" : "") + ">" + GO.icono("menos") + "</button>" +
              '<span aria-live="polite">' + linea.cantidad + "</span>" +
              '<button type="button" data-carrito-accion="sumar" data-id="' + GO.esc(linea.producto_id) + '" aria-label="Sumar una unidad" ' + (linea.cantidad >= MAX_CANTIDAD || agotado ? "disabled" : "") + ">" + GO.icono("mas") + "</button>" +
            "</div>" +
          "</div>" +
          '<button type="button" class="quitar" data-carrito-accion="quitar" data-id="' + GO.esc(linea.producto_id) + '">' + GO.icono("basura") + " Quitar</button>" +
        "</div>" +
      "</article>"
    );
  }

  api.renderCarrito = async function () {
    const cuerpo = document.querySelector("[data-cajon-cuerpo]");
    const pie = document.querySelector("[data-cajon-pie]");
    const conteo = document.querySelector("[data-cajon-conteo]");
    if (!cuerpo || !pie) return;
    if (!carrito.length) {
      cuerpo.innerHTML = htmlVacioCajon();
      pie.hidden = true;
      if (conteo) conteo.textContent = "";
      return;
    }
    cuerpo.innerHTML = '<div class="cajon-vacio"><div class="adm-spinner"></div><p class="vacio__texto">Cargando tu carrito…</p></div>';
    try {
      const lineas = await api.cargarLineas();
      const disponibles = lineas.filter((l) => l.disponible);
      const hayProblema = lineas.some((l) => !l.disponible);
      const subtotal = disponibles.reduce((t, l) => t + l.subtotal, 0);
      cuerpo.innerHTML = lineas.map(htmlLineaCajon).join("");
      if (conteo) conteo.textContent = "(" + api.contar() + (api.contar() === 1 ? " artículo" : " artículos") + ")";
      pie.hidden = false;
      pie.innerHTML =
        '<div class="cajon__subtotal"><span>Subtotal</span><strong>' + GO.dinero(subtotal) + "</strong></div>" +
        '<p class="cajon__nota">Precios en USD. El envío y el pago se coordinan por WhatsApp.</p>' +
        (hayProblema
          ? '<div class="aviso-caja aviso-caja--error" style="margin-bottom:.75rem">' + GO.icono("alerta") + " Quita los productos no disponibles para concretar el pedido.</div>" +
            '<div class="cajon__acciones"><a class="btn btn--oscuro btn--bloque" href="carrito.html">Revisar mi carrito</a></div>'
          : '<div class="cajon__acciones">' +
              '<button type="button" class="btn btn--wa btn--bloque" data-revisar-pedido>' + GO.icono("wa") + " Concretar pedido</button>" +
              '<a class="btn btn--claro btn--bloque" href="carrito.html">Ver mi carrito</a>' +
            "</div>");
    } catch (error) {
      cuerpo.innerHTML =
        '<div class="cajon-vacio"><div class="vacio__icono">' + GO.icono("alerta") + "</div>" +
        '<h3 class="vacio__titulo">No pudimos cargar el carrito</h3>' +
        '<p class="vacio__texto">' + GO.esc(GO.errorMsg(error)) + "</p>" +
        '<button class="btn btn--claro" type="button" data-reintentar-carrito>Reintentar</button></div>';
    }
  };

  /* ---------- Operaciones del carrito ---------- */

  function emitirCarrito() {
    document.dispatchEvent(new CustomEvent("go:carrito", { detail: { items: api.items(), total: api.contar() } }));
    api.actualizarContadores();
  }

  function programarSync() {
    if (!GO.sesion.user) return;
    clearTimeout(temporizadorSync);
    temporizadorSync = setTimeout(() => { sincronizarAhora(); }, 450);
  }

  async function sincronizarAhora() {
    if (!GO.sesion.user || sincronizando) return;
    sincronizando = true;
    try {
      const { error } = await GO.db.from("carritos").upsert({
        user_id: GO.sesion.user.id,
        items: api.items(),
        actualizado_en: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw error;
    } catch (error) {
      console.warn("No se pudo sincronizar el carrito.", error);
    } finally {
      sincronizando = false;
    }
  }

  api.agregar = function (productoId, cantidad, opciones) {
    opciones = opciones || {};
    if (!productoId) return;
    const n = Math.min(MAX_CANTIDAD, Math.max(1, parseInt(cantidad, 10) || 1));
    const existente = carrito.find((x) => x.producto_id === productoId);
    if (existente) existente.cantidad = Math.min(MAX_CANTIDAD, existente.cantidad + n);
    else carrito.push({ producto_id: productoId, cantidad: n });
    guardarCarritoLocal();
    emitirCarrito();
    programarSync();
    api.renderCarrito();
    if (opciones.silencioso !== true) GO.toast(opciones.mensaje || "Producto sumado al carrito.");
    if (opciones.abrir) GO.abrirCajon();
  };

  api.cambiarCantidad = function (productoId, cantidad) {
    const item = carrito.find((x) => x.producto_id === productoId);
    if (!item) return;
    const n = parseInt(cantidad, 10) || 1;
    if (n <= 0) return api.quitar(productoId);
    item.cantidad = Math.min(MAX_CANTIDAD, n);
    guardarCarritoLocal();
    emitirCarrito();
    programarSync();
    api.renderCarrito();
  };

  api.quitar = function (productoId, opciones) {
    opciones = opciones || {};
    carrito = carrito.filter((x) => x.producto_id !== productoId);
    guardarCarritoLocal();
    emitirCarrito();
    programarSync();
    api.renderCarrito();
    if (opciones.silencioso !== true) GO.toast("Producto quitado del carrito.");
  };

  api.vaciar = function (opciones) {
    opciones = opciones || {};
    carrito = [];
    guardarCarritoLocal();
    clearTimeout(temporizadorSync);
    emitirCarrito();
    api.renderCarrito();
    if (GO.sesion.user) {
      GO.db.from("carritos").upsert({
        user_id: GO.sesion.user.id,
        items: [],
        actualizado_en: new Date().toISOString()
      }, { onConflict: "user_id" }).then(({ error }) => {
        if (error) console.warn("No se pudo vaciar el carrito remoto.", error);
      });
    }
    if (opciones.silencioso !== true) GO.toast("Tu carrito quedó vacío.");
  };

  api.limpiarTrasPedido = function () {
    carrito = [];
    guardarCarritoLocal();
    clearTimeout(temporizadorSync);
    emitirCarrito();
    api.renderCarrito();
    if (GO.sesion.user) {
      GO.db.from("carritos").upsert({
        user_id: GO.sesion.user.id,
        items: [],
        actualizado_en: new Date().toISOString()
      }, { onConflict: "user_id" }).then(({ error }) => {
        if (error) console.warn("No se pudo limpiar el carrito remoto.", error);
      });
    }
  };

  /* ---------- Favoritos ---------- */

  async function guardarFavoritoRemoto(productoId, agregar) {
    if (!GO.sesion.user) return;
    if (agregar) {
      const { error } = await GO.db.from("favoritos").insert({ user_id: GO.sesion.user.id, producto_id: productoId });
      if (error && error.code !== "23505") throw error;
    } else {
      const { error } = await GO.db.from("favoritos").delete()
        .eq("user_id", GO.sesion.user.id).eq("producto_id", productoId);
      if (error) throw error;
    }
  }

  api.alternarFavorito = async function (productoId) {
    if (!productoId) return;
    const estaba = favoritos.includes(productoId);
    const antes = favoritos.slice();
    if (estaba) favoritos = favoritos.filter((x) => x !== productoId);
    else favoritos.push(productoId);
    guardarFavoritosLocal();
    api.actualizarContadores();
    try {
      await guardarFavoritoRemoto(productoId, !estaba);
      GO.toast(estaba ? "Quitado de tus favoritos." : (GO.sesion.user ? "Guardado en tus favoritos." : "Guardado en favoritos. Inicia sesión para conservarlo en tu cuenta."));
      document.dispatchEvent(new CustomEvent("go:favoritos", { detail: { favoritos: favoritos.slice() } }));
    } catch (error) {
      favoritos = antes;
      guardarFavoritosLocal();
      api.actualizarContadores();
      GO.toast(GO.errorMsg(error), "error");
    }
  };

  /* ---------- Cuenta ---------- */

  async function cargarPerfil(usuario) {
    if (!usuario) return null;
    const { data, error } = await GO.db.from("perfiles")
      .select("id, email, nombre, telefono, rol, estado")
      .eq("id", usuario.id).maybeSingle();
    if (error) {
      console.warn("No se pudo cargar el perfil.", error);
      return { id: usuario.id, email: usuario.email, nombre: (usuario.user_metadata || {}).nombre || "", telefono: "", rol: "cliente", estado: "aprobado" };
    }
    if (!data) {
      return { id: usuario.id, email: usuario.email, nombre: (usuario.user_metadata || {}).nombre || "", telefono: "", rol: "cliente", estado: "aprobado" };
    }
    return data;
  }

  async function cargarCarritoRemoto() {
    const { data, error } = await GO.db.from("carritos").select("items").eq("user_id", GO.sesion.user.id).maybeSingle();
    if (error) throw error;
    if (data) carrito = normalizarItems(data.items);
    guardarCarritoLocal();
    emitirCarrito();
    api.renderCarrito();
  }

  async function fusionarCarritoRemoto() {
    const { data, error } = await GO.db.from("carritos").select("items").eq("user_id", GO.sesion.user.id).maybeSingle();
    if (error) throw error;
    const remoto = data ? normalizarItems(data.items) : [];
    const mapa = new Map();
    remoto.concat(carrito).forEach((item) => {
      mapa.set(item.producto_id, Math.min(MAX_CANTIDAD, (mapa.get(item.producto_id) || 0) + item.cantidad));
    });
    carrito = Array.from(mapa, ([producto_id, cantidad]) => ({ producto_id, cantidad }));
    guardarCarritoLocal();
    emitirCarrito();
    api.renderCarrito();
    await sincronizarAhora();
  }

  async function cargarFavoritosRemoto() {
    const { data, error } = await GO.db.from("favoritos").select("producto_id").eq("user_id", GO.sesion.user.id);
    if (error) throw error;
    favoritos = normalizarFavoritos((data || []).map((x) => x.producto_id));
    guardarFavoritosLocal();
    api.actualizarContadores();
    document.dispatchEvent(new CustomEvent("go:favoritos", { detail: { favoritos: favoritos.slice() } }));
  }

  async function fusionarFavoritosRemoto() {
    const { data, error } = await GO.db.from("favoritos").select("producto_id").eq("user_id", GO.sesion.user.id);
    if (error) throw error;
    const remotos = (data || []).map((x) => x.producto_id);
    const nuevos = favoritos.filter((id) => !remotos.includes(id));
    const unidos = normalizarFavoritos(remotos.concat(favoritos));
    if (nuevos.length) {
      const { error: errorInsert } = await GO.db.from("favoritos").insert(nuevos.map((producto_id) => ({
        user_id: GO.sesion.user.id, producto_id
      })));
      if (errorInsert && errorInsert.code !== "23505") throw errorInsert;
    }
    favoritos = unidos;
    guardarFavoritosLocal();
    api.actualizarContadores();
    document.dispatchEvent(new CustomEvent("go:favoritos", { detail: { favoritos: favoritos.slice() } }));
  }

  async function aplicarSesion(session, fusionar) {
    if (!session || !session.user) {
      GO.sesion = { user: null, perfil: null };
      GO.actualizarCabeceraSesion();
      return GO.sesion;
    }
    GO.sesion.user = session.user;
    GO.sesion.perfil = await cargarPerfil(session.user);
    try {
      if (fusionar) {
        await fusionarCarritoRemoto();
        await fusionarFavoritosRemoto();
      } else {
        await cargarCarritoRemoto();
        await cargarFavoritosRemoto();
      }
    } catch (error) {
      console.warn("No se pudo sincronizar la cuenta.", error);
    }
    GO.actualizarCabeceraSesion();
    api.actualizarContadores();
    document.dispatchEvent(new CustomEvent("go:sesion", { detail: { sesion: GO.sesion } }));
    return GO.sesion;
  }

  api.recuperarSesion = async function () {
    try {
      const { data } = await GO.db.auth.getSession();
      if (data && data.session) await aplicarSesion(data.session, false);
      else {
        GO.sesion = { user: null, perfil: null };
        GO.actualizarCabeceraSesion();
        api.actualizarContadores();
      }
    } catch (error) {
      console.warn("No se pudo recuperar la sesión.", error);
    }
  };

  api.ingresar = async function (email, password) {
    const { data, error } = await GO.db.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    await aplicarSesion(data.session, true);
    return GO.sesion;
  };

  api.registrar = async function (email, password, nombre) {
    const { data, error } = await GO.db.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { nombre: (nombre || "").trim() } }
    });
    if (error) throw error;
    if (data.session) await aplicarSesion(data.session, true);
    return data;
  };

  api.solicitarRecuperacion = async function (email) {
    // El enlace vuelve siempre al dominio actual (producción, dominio propio o local).
    // Supabase solo respeta este redirect si el dominio está en Redirect URLs.
    const opciones = { redirectTo: window.location.origin + "/cuenta.html" };
    const { error } = await GO.db.auth.resetPasswordForEmail(email.trim(), opciones);
    if (error) throw error;
  };

  api.actualizarClave = async function (password) {
    const { data, error } = await GO.db.auth.updateUser({ password });
    if (error) throw error;
    return data;
  };

  api.salir = async function () {
    GO.cerrarCajon();
    await GO.db.auth.signOut();
    GO.sesion = { user: null, perfil: null };
    carrito = [];
    favoritos = [];
    guardarCarritoLocal();
    guardarFavoritosLocal();
    api.actualizarContadores();
    api.renderCarrito();
    GO.actualizarCabeceraSesion();
    document.dispatchEvent(new CustomEvent("go:sesion", { detail: { sesion: GO.sesion } }));
  };

  api.actualizarPerfil = async function (datos) {
    if (!GO.sesion.user) throw new Error("Tienes que iniciar sesión.");
    const { data, error } = await GO.db.from("perfiles").update({
      nombre: (datos.nombre || "").trim(),
      telefono: (datos.telefono || "").trim()
    }).eq("id", GO.sesion.user.id).select("id, email, nombre, telefono, rol, estado").single();
    if (error) throw error;
    GO.sesion.perfil = data;
    GO.actualizarCabeceraSesion();
    document.dispatchEvent(new CustomEvent("go:sesion", { detail: { sesion: GO.sesion } }));
    return data;
  };

  api.mensajeAuth = function (error) {
    const m = String((error && (error.message || error.error_description)) || "");
    if (/invalid login credentials/i.test(m)) return "Correo o contraseña incorrectos. Revisa los datos e intenta de nuevo.";
    if (/email not confirmed/i.test(m)) return "Tu correo todavía no está confirmado. Revisa tu bandeja de entrada o escríbenos por WhatsApp.";
    if (/user already registered/i.test(m)) return "Ya existe una cuenta con este correo. Prueba iniciar sesión.";
    if (/password should be at least/i.test(m)) return "La contraseña debe tener al menos 8 caracteres.";
    if (/unable to validate email/i.test(m)) return "Revisa que el correo esté bien escrito.";
    if (/for security purposes/i.test(m)) return "Espera unos segundos antes de volver a intentarlo.";
    if (/signups not allowed/i.test(m)) return "El registro está desactivado por el momento. Escríbenos por WhatsApp.";
    if (/auth session missing|session.*missing/i.test(m)) return "El enlace ya venció o se abrió en otro navegador. Solicita uno nuevo.";
    if (/should be different|same.*password|password.*same/i.test(m)) return "La contraseña nueva debe ser distinta a la anterior.";
    if (/expired|invalid.*token|token.*invalid/i.test(m)) return "El enlace ya venció o se usó antes. Solicita uno nuevo.";
    if (/rate limit|only request this after|too many/i.test(m)) return "Hiciste varias solicitudes seguidas. Espera un momento antes de reintentar.";
    if (/unable to send|error sending|smtp/i.test(m)) return "No pudimos enviar el correo en este momento. Inténtalo más tarde o escríbenos por WhatsApp.";
    return GO.errorMsg(error);
  };

  /* ---------- Eventos globales ---------- */

  document.addEventListener("click", (e) => {
    const boton = e.target.closest("[data-carrito-accion]");
    if (boton) {
      e.preventDefault();
      const id = boton.getAttribute("data-id");
      const accion = boton.getAttribute("data-carrito-accion");
      const actual = (carrito.find((x) => x.producto_id === id) || {}).cantidad || 1;
      if (accion === "sumar") api.cambiarCantidad(id, actual + 1);
      else if (accion === "restar") api.cambiarCantidad(id, actual - 1);
      else if (accion === "quitar") api.quitar(id);
      return;
    }
    const fav = e.target.closest("[data-fav]");
    if (fav) {
      e.preventDefault();
      api.alternarFavorito(fav.getAttribute("data-fav"));
      return;
    }
    const agregar = e.target.closest("[data-agregar]");
    if (agregar) {
      e.preventDefault();
      const abrir = agregar.getAttribute("data-abrir") === "1";
      api.agregar(agregar.getAttribute("data-agregar"), 1, { abrir: abrir });
      return;
    }
    if (e.target.closest("[data-revisar-pedido]")) {
      e.preventDefault();
      if (typeof GO.abrirRevision === "function") GO.abrirRevision();
      else window.location.href = "carrito.html";
      return;
    }
    if (e.target.closest("[data-reintentar-carrito]")) {
      e.preventDefault();
      api.renderCarrito();
    }
  });

  GO.db.auth.onAuthStateChange((evento, sesion) => {
    if (evento === "SIGNED_OUT") {
      GO.sesion = { user: null, perfil: null };
      carrito = [];
      favoritos = [];
      guardarCarritoLocal();
      guardarFavoritosLocal();
      api.actualizarContadores();
      api.renderCarrito();
      GO.actualizarCabeceraSesion();
      document.dispatchEvent(new CustomEvent("go:sesion", { detail: { sesion: GO.sesion } }));
    } else if (evento === "PASSWORD_RECOVERY") {
      // No llamar a Supabase dentro del callback: se agenda en el siguiente tick.
      GO.recuperacionActiva = true;
      if (sesion && sesion.user) {
        setTimeout(function () { aplicarSesion(sesion, false).catch(function () { /* seguimos */ }); }, 0);
      }
    } else if (evento === "SIGNED_IN" && GO.recuperacionActiva && sesion && sesion.user) {
      setTimeout(function () {
        if (GO.recuperacionActiva && GO.sesion.user && GO.sesion.user.id !== sesion.user.id) {
          aplicarSesion(sesion, false).catch(function () { /* seguimos */ });
        }
      }, 0);
    } else if (evento === "TOKEN_REFRESHED" && sesion && GO.sesion.user) {
      GO.sesion.user = sesion.user;
    }
  });

  /* ---------- Arranque ---------- */

  GO.alCargar(async function () {
    if (iniciado) return;
    iniciado = true;
    carrito = leerCarrito();
    favoritos = leerFavoritos();
    api.actualizarContadores();
    api.renderCarrito();
    await api.recuperarSesion();
    api.renderCarrito();
  });
})();
