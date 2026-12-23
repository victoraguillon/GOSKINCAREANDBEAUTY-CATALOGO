/* ==========================================================================
   GO SKIN CARE & BEAUTY · núcleo del sitio
   Utilidades, ajustes, cabecera, pie, cajón de carrito, modales y avisos.
   ========================================================================== */

(function () {
  "use strict";

  const cfg = window.GO_CONFIG;
  const GO = (window.GO = window.GO || {});
  GO.cfg = cfg;

  // Enlaces de recuperación de contraseña: Supabase los devuelve en el hash.
  // Si llegan a otra página, se llevan a cuenta.html sin perder el enlace.
  const parametrosHash = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
  const tipoHash = parametrosHash.get("type");
  const traeTokens = parametrosHash.has("access_token") && parametrosHash.has("refresh_token");
  const traeError = parametrosHash.has("error_code") || parametrosHash.has("error");
  const enCuenta = /\/cuenta\.html$/i.test(window.location.pathname);
  if (/\/admin\.html$/i.test(window.location.pathname)) {
    // El panel no usa el hash de recuperación: si llega aquí, se atiende en Mi cuenta.
    if ((traeTokens && tipoHash === "recovery") || traeError) {
      window.location.replace("cuenta.html" + window.location.hash);
      return;
    }
  } else if (!enCuenta) {
    if (traeError) {
      window.location.replace("cuenta.html" + window.location.hash);
      return;
    }
    if (traeTokens && tipoHash === "recovery") {
      window.location.replace("cuenta.html" + window.location.hash);
      return;
    }
  }
  GO.recuperacionActiva = enCuenta && traeTokens && tipoHash === "recovery";
  GO.hashRecuperacionConError = enCuenta && traeError;

  GO.db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  GO.AJUSTES_DEFECTO = {
    whatsapp: cfg.WHATSAPP,
    instagram: "https://www.instagram.com/skincarebeautygoma/",
    instagram_usuario: "skincarebeautygoma",
    email_contacto: null,
    hero_etiqueta: "Skin Care & Beauty",
    hero_titulo: "Productos originales para tu rutina.",
    hero_subtitulo: "Skincare y belleza seleccionados para acompañar tu día a día. Pedidos y asesoría por WhatsApp.",
    banner_texto: "Productos originales · Asesoría personalizada · Pedidos por WhatsApp",
    envios_texto: "El envío y el pago se coordinan por WhatsApp con una persona del equipo."
  };
  GO.ajustes = Object.assign({}, GO.AJUSTES_DEFECTO);
  GO.sesion = { user: null, perfil: null };
  GO.tareas = [];
  GO.iniciado = false;

  /* ---------- Utilidades ---------- */

  GO.qs = (sel, raiz) => (raiz || document).querySelector(sel);
  GO.qsa = (sel, raiz) => Array.from((raiz || document).querySelectorAll(sel));

  GO.esc = function (valor) {
    return String(valor == null ? "" : valor).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  };

  GO.dinero = function (valor) {
    const n = Number(valor);
    return "$" + (Number.isFinite(n) ? n : 0).toLocaleString("en-US", {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
  };

  GO.digitos = (texto) => String(texto || "").replace(/\D/g, "");

  GO.normalizar = function (texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  };

  GO.slugify = function (texto) {
    return GO.normalizar(texto).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  };

  GO.formatearTelefono = function (numero) {
    const d = GO.digitos(numero);
    if (!d) return "";
    if (d.length === 12 && d.startsWith("58")) return "+58 " + d.slice(2, 5) + "-" + d.slice(5);
    return "+" + d;
  };

  GO.urlWhatsApp = function (texto, numero) {
    const n = GO.digitos(numero || GO.ajustes.whatsapp || cfg.WHATSAPP) || cfg.WHATSAPP;
    return "https://wa.me/" + n + "?text=" + encodeURIComponent(texto || "");
  };

  GO.urlProducto = (slug) => "producto.html?slug=" + encodeURIComponent(slug || "");

  GO.imagen = function (producto) {
    const lista = Array.isArray(producto && producto.imagenes) ? producto.imagenes : [];
    return lista.find((x) => typeof x === "string" && x.trim()) || cfg.IMAGEN_FALLBACK;
  };

  GO.fecha = function (iso, conHora) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const opciones = { day: "2-digit", month: "short", year: "numeric" };
    if (conHora !== false) Object.assign(opciones, { hour: "2-digit", minute: "2-digit" });
    try { return new Intl.DateTimeFormat("es-VE", opciones).format(d).replace(".", ""); }
    catch (e) { return d.toLocaleDateString("es-VE"); }
  };

  GO.icono = function (nombre) {
    return (window.GO_ICONOS && window.GO_ICONOS[nombre]) || "";
  };

  GO.estadoEtiqueta = function (estado) {
    const mapa = {
      pendiente: "Pendiente", confirmado: "Confirmado", entregado: "Entregado", cancelado: "Cancelado",
      aprobada: "Aprobada", rechazada: "Rechazada", aprobado: "Aprobado", bloqueado: "Bloqueado"
    };
    return mapa[estado] || estado || "";
  };

  GO.errorMsg = function (error) {
    if (!error) return "Ocurrió un error inesperado.";
    if (typeof error === "string") return error;
    return error.message || error.error_description || error.details || "Ocurrió un error inesperado.";
  };

  GO.debounce = function (fn, ms) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), ms);
    };
  };

  /* ---------- Carga de ajustes ---------- */

  let promesaAjustes = null;
  GO.cargarAjustes = function (forzar) {
    if (promesaAjustes && !forzar) return promesaAjustes;
    promesaAjustes = (async () => {
      try {
        const { data, error } = await GO.db.from("ajustes").select("*").limit(1).maybeSingle();
        if (!error && data) {
          const limpio = {};
          Object.keys(data).forEach((k) => { if (data[k] !== null && data[k] !== undefined) limpio[k] = data[k]; });
          GO.ajustes = Object.assign({}, GO.AJUSTES_DEFECTO, limpio);
          if (!GO.digitos(GO.ajustes.whatsapp)) GO.ajustes.whatsapp = cfg.WHATSAPP;
        }
      } catch (e) {
        console.warn("No se pudieron cargar los ajustes, se usan los valores por defecto.", e);
      }
      return GO.ajustes;
    })();
    return promesaAjustes;
  };

  GO.aplicarEnlacesWa = function (raiz) {
    GO.qsa("[data-wa]", raiz || document).forEach((a) => {
      const msg = a.getAttribute("data-wa") || "¡Hola GO Skin Care & Beauty! Quiero recibir asesoría para elegir mis productos.";
      a.setAttribute("href", GO.urlWhatsApp(msg));
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    });
  };

  /* ---------- Avisos (toast) ---------- */

  let toastTimer = null;
  GO.toast = function (mensaje, tipo) {
    let el = document.getElementById("go-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "go-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = mensaje;
    el.className = "toast visible" + (tipo === "error" ? " toast--error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove("visible"); }, 3600);
  };

  /* ---------- Bloqueo de scroll y capas ---------- */

  GO.recalcularScroll = function () {
    const hayModal = !!document.querySelector(".modal");
    const cajonAbierto = !!(document.getElementById("go-cajon") || {}).classList && document.getElementById("go-cajon").classList.contains("abierto");
    const menu = document.getElementById("go-menu");
    const menuAbierto = !!(menu && !menu.hidden);
    document.body.classList.toggle("sin-scroll", hayModal || cajonAbierto || menuAbierto);
  };

  /* ---------- Modal genérico ---------- */

  let modalActual = null;
  GO.modal = {
    abrir: function (html, opciones) {
      opciones = opciones || {};
      if (modalActual) GO.modal.cerrar(false);
      const anteriorFoco = document.activeElement;
      const root = document.createElement("div");
      root.className = "modal";
      root.id = "go-modal";
      root.setAttribute("role", "dialog");
      root.setAttribute("aria-modal", "true");
      root.innerHTML =
        '<div class="modal__caja' + (opciones.ancho ? " modal__caja--ancho" : "") + '" role="document">' +
        '<button type="button" class="modal__cerrar" aria-label="Cerrar">' + GO.icono("cerrar") + "</button>" +
        html + "</div>";
      document.body.appendChild(root);
      modalActual = { root: root, onCerrar: opciones.onCerrar || null, foco: anteriorFoco };
      root.addEventListener("mousedown", (e) => { if (e.target === root) GO.modal.cerrar(); });
      root.querySelector(".modal__cerrar").addEventListener("click", () => GO.modal.cerrar());
      GO.recalcularScroll();
      setTimeout(() => {
        const objetivo = root.querySelector("[autofocus]") || root.querySelector("input:not([type=hidden]), textarea, select, .btn--oscuro, .btn--wa");
        if (objetivo) { try { objetivo.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
      }, 40);
      return root.querySelector(".modal__caja");
    },
    cerrar: function (disparar) {
      if (!modalActual) return;
      const actual = modalActual;
      modalActual = null;
      actual.root.remove();
      GO.recalcularScroll();
      if (disparar !== false && typeof actual.onCerrar === "function") {
        try { actual.onCerrar(); } catch (e) { console.error(e); }
      }
      if (actual.foco && typeof actual.foco.focus === "function") {
        try { actual.foco.focus({ preventScroll: true }); } catch (e) { /* nada */ }
      }
    },
    abierto: () => !!modalActual
  };

  /* ---------- Cajón de carrito y menú móvil ---------- */

  GO.abrirCajon = function () {
    GO.cerrarMenu();
    const cajon = document.getElementById("go-cajon");
    const velo = document.getElementById("go-velo");
    if (!cajon) return;
    cajon.classList.add("abierto");
    cajon.setAttribute("aria-hidden", "false");
    if (velo) velo.classList.add("abierto");
    GO.recalcularScroll();
    if (GO.estado && typeof GO.estado.renderCarrito === "function") GO.estado.renderCarrito();
  };

  GO.cerrarCajon = function () {
    const cajon = document.getElementById("go-cajon");
    const velo = document.getElementById("go-velo");
    if (!cajon) return;
    cajon.classList.remove("abierto");
    cajon.setAttribute("aria-hidden", "true");
    if (velo) velo.classList.remove("abierto");
    GO.recalcularScroll();
  };

  GO.abrirMenu = function () {
    GO.cerrarCajon();
    const menu = document.getElementById("go-menu");
    const boton = document.querySelector("[data-abrir-menu]");
    if (!menu) return;
    menu.hidden = false;
    if (boton) boton.setAttribute("aria-expanded", "true");
    GO.recalcularScroll();
  };

  GO.cerrarMenu = function () {
    const menu = document.getElementById("go-menu");
    const boton = document.querySelector("[data-abrir-menu]");
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    if (boton) boton.setAttribute("aria-expanded", "false");
    GO.recalcularScroll();
  };

  /* ---------- Construcción de la cabecera, pie y capas ---------- */

  function marcaHtml(claseExtra) {
    return (
      '<a class="marca ' + (claseExtra || "") + '" href="index.html" aria-label="GO Skin Care & Beauty, ir al inicio">' +
      '<img class="marca__logo" src="assets/img/brand/logo-mono.png" alt="GO" width="62" height="34">' +
      '<span class="marca__texto"><span>Skin Care</span><span>&amp; Beauty</span></span>' +
      "</a>"
    );
  }
  GO.marcaHtml = marcaHtml;

  function montarShell() {
    const top = document.getElementById("go-shell-top");
    const bottom = document.getElementById("go-shell-bottom");
    const pagina = document.body.dataset.pagina || "";
    const esInicio = pagina === "inicio";
    const links = [
      { id: "inicio", texto: "Inicio", href: esInicio ? "#inicio" : "index.html", num: "01" },
      { id: "catalogo", texto: "Catálogo", href: "catalogo.html", num: "02" },
      { id: "esencia", texto: "Nosotros", href: esInicio ? "#esencia" : "index.html#esencia", num: "03" },
      { id: "como", texto: "Cómo comprar", href: esInicio ? "#como" : "index.html#como", num: "04" },
      { id: "faq", texto: "Preguntas", href: esInicio ? "#faq" : "index.html#faq", num: "05" }
    ];
    const activo = pagina === "inicio" ? "inicio" : (pagina === "catalogo" || pagina === "producto") ? "catalogo" : "";
    const nav = links.map((l) =>
      '<a href="' + l.href + '"' + (l.id === activo ? ' class="activo" aria-current="page"' : "") + ">" + l.texto + "</a>"
    ).join("");
    const ajustes = GO.ajustes;
    const anio = new Date().getFullYear();

    const header =
      '<div class="anuncio" data-anuncio>' + GO.esc(ajustes.banner_texto) + "</div>" +
      '<header class="cabecera" id="go-cabecera">' +
        '<div class="contenedor cabecera__fila">' +
          marcaHtml() +
          '<nav class="nav" aria-label="Navegación principal">' + nav + "</nav>" +
          '<div class="cabecera__acciones">' +
            '<a class="icono-btn" href="cuenta.html#favoritos" aria-label="Mis favoritos">' + GO.icono("corazon") + '<span class="badge" data-badge-fav hidden>0</span></a>' +
            '<a class="icono-btn" href="admin.html" data-acceso-admin aria-label="Panel administrativo" title="Panel administrativo" hidden>' + GO.icono("escudo") + "</a>" +
            '<a class="icono-btn" href="cuenta.html" data-enlace-cuenta aria-label="Mi cuenta">' + GO.icono("usuario") + "</a>" +
            '<button class="icono-btn" type="button" data-abrir-carrito aria-label="Abrir carrito">' + GO.icono("bolsa") + '<span class="badge" data-badge-carrito hidden>0</span></button>' +
            '<button class="icono-btn nav-toggle" type="button" data-abrir-menu aria-label="Abrir menú" aria-controls="go-menu" aria-expanded="false">' + GO.icono("menu") + "</button>" +
          "</div>" +
        "</div>" +
      "</header>";

    const enlacesMenu = links.concat([
      { id: "cuenta", texto: "Mi cuenta", href: "cuenta.html", num: "06" },
      { id: "favoritos", texto: "Mis favoritos", href: "cuenta.html#favoritos", num: "07" }
    ]).map((l) =>
      '<a href="' + l.href + '"><span>' + l.num + "</span>" + l.texto + "</a>"
    ).join("");

    const menu =
      '<div class="menu-movil" id="go-menu" hidden role="dialog" aria-modal="true" aria-label="Menú de navegación">' +
        '<div class="menu-movil__cabeza">' + marcaHtml() +
          '<button class="icono-btn" type="button" data-cerrar-menu aria-label="Cerrar menú">' + GO.icono("cerrar") + "</button>" +
        "</div>" +
        '<nav class="menu-movil__enlaces" aria-label="Menú móvil">' + enlacesMenu +
          '<a href="admin.html" data-acceso-admin hidden><span>08</span>Panel administrativo</a>' +
        "</nav>" +
        '<div class="menu-movil__pie">' +
          '<a class="btn btn--wa btn--bloque" data-wa target="_blank" rel="noopener">' + GO.icono("wa") + " Escríbenos por WhatsApp</a>" +
          '<a class="btn btn--claro btn--bloque" href="catalogo.html">Ver catálogo</a>' +
          '<p class="menu-movil__nota">Precios en USD · Envío y pago se coordinan por WhatsApp.</p>' +
        "</div>" +
      "</div>";

    const pie =
      '<footer class="pie">' +
        '<div class="contenedor">' +
          '<div class="pie__grid">' +
            '<div class="pie__marca">' + marcaHtml() +
              '<p class="pie__texto">Skincare original, asesoría cercana y pedidos sencillos por WhatsApp. Elige con calma, nosotras te acompañamos.</p>' +
              '<div class="pie__redes">' +
                '<a data-wa target="_blank" rel="noopener" aria-label="WhatsApp">' + GO.icono("wa") + "</a>" +
                '<a data-ig target="_blank" rel="noopener" aria-label="Instagram">' + GO.icono("instagram") + "</a>" +
              "</div>" +
            "</div>" +
            "<div>" +
              '<h4 class="pie__titulo">Tienda</h4>' +
              '<ul class="pie__lista">' +
                '<li><a href="' + (esInicio ? "#inicio" : "index.html") + '">Inicio</a></li>' +
                '<li><a href="catalogo.html">Catálogo</a></li>' +
                '<li><a href="' + (esInicio ? "#como" : "index.html#como") + '">Cómo comprar</a></li>' +
                '<li><a href="' + (esInicio ? "#faq" : "index.html#faq") + '">Preguntas frecuentes</a></li>' +
              "</ul>" +
            "</div>" +
            "<div>" +
              '<h4 class="pie__titulo">Tu cuenta</h4>' +
              '<ul class="pie__lista">' +
                '<li><a href="cuenta.html">Mi cuenta</a></li>' +
                '<li><a href="cuenta.html#favoritos">Mis favoritos</a></li>' +
                '<li><a href="carrito.html">Mi carrito</a></li>' +
                '<li><a href="admin.html">Acceso administrativo</a></li>' +
              "</ul>" +
            "</div>" +
            "<div>" +
              '<h4 class="pie__titulo">Contacto</h4>' +
              '<ul class="pie__lista">' +
                '<li><a data-wa target="_blank" rel="noopener">' + GO.icono("wa") + " " + GO.esc(GO.formatearTelefono(ajustes.whatsapp)) + "</a></li>" +
                '<li><a data-ig target="_blank" rel="noopener">' + GO.icono("instagram") + " @" + GO.esc(ajustes.instagram_usuario || "skincarebeautygoma") + "</a></li>" +
                (ajustes.email_contacto ? '<li><a href="mailto:' + GO.esc(ajustes.email_contacto) + '">' + GO.icono("correo") + " " + GO.esc(ajustes.email_contacto) + "</a></li>" : "") +
              "</ul>" +
              '<p class="pie__nota">' + GO.esc(ajustes.envios_texto) + "</p>" +
            "</div>" +
          "</div>" +
          '<div class="pie__legal">' +
            "<span>© " + anio + " GO Skin Care &amp; Beauty. Todos los derechos reservados.</span>" +
            '<nav class="pie__enlaces" aria-label="Información legal">' +
              '<a href="terminos.html">Términos y condiciones</a>' +
              '<a href="privacidad.html">Política de privacidad</a>' +
            "</nav>" +
            "<span>Precios en USD · Envío y pago coordinados por WhatsApp</span>" +
          "</div>" +
        "</div>" +
      "</footer>";

    const capas =
      '<div class="velo" id="go-velo" data-cerrar-carrito></div>' +
      '<aside class="cajon" id="go-cajon" aria-label="Carrito de compras" aria-hidden="true">' +
        '<div class="cajon__cabeza">' +
          '<h2 class="cajon__titulo">Tu carrito <small data-cajon-conteo></small></h2>' +
          '<button class="icono-btn" type="button" data-cerrar-carrito aria-label="Cerrar carrito">' + GO.icono("cerrar") + "</button>" +
        "</div>" +
        '<div class="cajon__cuerpo" data-cajon-cuerpo></div>' +
        '<div class="cajon__pie" data-cajon-pie hidden></div>' +
      "</aside>" +
      '<a class="wa-flotante" data-wa target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp">' + GO.icono("wa") + "</a>";

    if (top) top.innerHTML = header;
    else document.body.insertAdjacentHTML("afterbegin", header);

    if (bottom) bottom.innerHTML = pie + capas;
    else document.body.insertAdjacentHTML("beforeend", pie + capas);

    document.body.insertAdjacentHTML("beforeend", menu);

    GO.aplicarEnlacesWa(document);
    GO.qsa("[data-ig]").forEach((a) => a.setAttribute("href", ajustes.instagram || "https://www.instagram.com/skincarebeautygoma/"));
    const menuEl = document.getElementById("go-menu");
    if (menuEl) {
      menuEl.addEventListener("click", (e) => { if (e.target.closest("a")) GO.cerrarMenu(); });
    }
    // En inicio, los enlaces internos hacen scroll suave sin recargar.
    if (esInicio) {
      GO.qsa('a[href^="#"]').forEach((a) => {
        a.addEventListener("click", (e) => {
          const id = a.getAttribute("href").slice(1);
          const destino = id && document.getElementById(id);
          if (destino) {
            e.preventDefault();
            destino.scrollIntoView({ behavior: "smooth", block: "start" });
            history.replaceState(null, "", "#" + id);
          }
        });
      });
    }
  }

  function configurarEventos() {
    const cabecera = document.getElementById("go-cabecera");
    const alScroll = () => { if (cabecera) cabecera.classList.toggle("cabecera--compacta", window.scrollY > 14); };
    alScroll();
    window.addEventListener("scroll", alScroll, { passive: true });

    document.addEventListener("click", (e) => {
      const abrirCarrito = e.target.closest("[data-abrir-carrito]");
      if (abrirCarrito) { e.preventDefault(); GO.abrirCajon(); return; }
      const cerrarCarrito = e.target.closest("[data-cerrar-carrito]");
      if (cerrarCarrito) { GO.cerrarCajon(); return; }
      if (e.target.closest("[data-abrir-menu]")) { GO.abrirMenu(); return; }
      if (e.target.closest("[data-cerrar-menu]")) { GO.cerrarMenu(); return; }
      const enlaceCuenta = e.target.closest("[data-enlace-cuenta]");
      if (enlaceCuenta && GO.sesion && GO.sesion.user) { /* la cuenta sigue siendo el destino */ }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (GO.modal.abierto()) { GO.modal.cerrar(); return; }
      const menu = document.getElementById("go-menu");
      if (menu && !menu.hidden) { GO.cerrarMenu(); return; }
      const cajon = document.getElementById("go-cajon");
      if (cajon && cajon.classList.contains("abierto")) GO.cerrarCajon();
    });

    if ("IntersectionObserver" in window) {
      GO.observadorRevelar = new IntersectionObserver((entradas, obs) => {
        entradas.forEach((entrada) => {
          if (entrada.isIntersecting) {
            entrada.target.classList.add("visible");
            obs.unobserve(entrada.target);
          }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    }
    GO.observarRevelar(document);
  }

  GO.observarRevelar = function (raiz) {
    GO.qsa(".revelar", raiz || document).forEach((el) => {
      if (el.classList.contains("visible")) return;
      if (GO.observadorRevelar) GO.observadorRevelar.observe(el);
      else el.classList.add("visible");
    });
  };

  /* Actualiza la cabecera cuando cambia la sesión */
  GO.actualizarCabeceraSesion = function () {
    const perfil = GO.sesion && GO.sesion.perfil;
    const esAdmin = !!(perfil && perfil.estado === "aprobado" && (perfil.rol === "admin" || perfil.rol === "superadmin"));
    GO.qsa("[data-acceso-admin]").forEach((el) => { el.hidden = !esAdmin; });
    const enlace = document.querySelector("[data-enlace-cuenta]");
    if (enlace) {
      enlace.setAttribute("aria-label", perfil ? ("Mi cuenta de " + (perfil.nombre || perfil.email)) : "Mi cuenta");
      enlace.setAttribute("href", "cuenta.html");
    }
  };

  /* ---------- Arranque ---------- */

  GO.alCargar = function (fn) {
    if (GO.iniciado) {
      Promise.resolve().then(fn).catch((err) => console.error("GO tarea:", err));
    } else {
      GO.tareas.push(fn);
    }
  };

  async function iniciarNucleo() {
    if (document.body.dataset.pagina === "admin") return;
    GO.iniciado = true;
    await GO.cargarAjustes();
    montarShell();
    configurarEventos();
    for (const tarea of GO.tareas) {
      try { await tarea(); }
      catch (err) { console.error("GO tarea:", err); }
    }
    GO.listo = true;
    document.dispatchEvent(new CustomEvent("go:listo"));
  }

  // Respaldo visual si una imagen no carga (solo una vez por imagen).
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img && img.tagName === "IMG" && !img.dataset.fallo) {
      img.dataset.fallo = "1";
      img.src = cfg.IMAGEN_FALLBACK;
    }
  }, true);

  // Botones "Reintentar" generados por JS (sin manejadores inline, compatibles con CSP).
  document.addEventListener("click", (e) => {
    const boton = e.target && e.target.closest ? e.target.closest("[data-reintentar]") : null;
    if (boton) window.location.reload();
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciarNucleo);
  else iniciarNucleo();
})();
