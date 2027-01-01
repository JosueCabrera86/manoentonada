import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  PiEye,
  PiEyeSlash,
  PiUsers,
  PiTrash,
  PiPencilSimple,
  PiPlusCircle,
} from "react-icons/pi";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "../../Components/client/supabaseClient";

const API = "https://backendmanoentonada.onrender.com";

function esCuentaSeleccionable(usuario, idActual) {
  return Boolean(usuario?.auth_id) &&
    usuario.rol === "user" &&
    usuario.auth_id !== idActual;
}

function EtiquetaRol({ rol }) {
  return (
    <span
      className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
        rol === "admin"
          ? "bg-[#E8DDEF] text-[#6B5E72]"
          : rol === "user"
            ? "bg-[#9eb0a2]/30 text-[#4B5320]"
            : "bg-zinc-100 text-zinc-600"
      }`}
    >
      {rol || "Sin rol"}
    </span>
  );
}

function SeleccionarTodos({ total, cantidad, onChange, disabled = false }) {
  const todos = total > 0 && cantidad === total;
  return (
    <input
      type="checkbox"
      aria-label="Seleccionar todos los usuarios (sin administradores)"
      title="Seleccionar todos los usuarios (sin administradores)"
      className="accent-[#4B5320] w-4 h-4 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
      checked={todos}
      disabled={disabled || total === 0}
      ref={(el) => {
        if (el) el.indeterminate = cantidad > 0 && !todos;
      }}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

async function mensajeDeError(respuesta) {
  const datos = await respuesta.json().catch(() => null);
  return (
    (typeof datos?.error === "string" && datos.error) ||
    (typeof datos?.message === "string" && datos.message) ||
    `El servidor respondió con el código ${respuesta.status}.`
  );
}

function Panel() {
  const navigate = useNavigate();
  const [modal, setModal] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [seleccionados, setSeleccionados] = useState([]);
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [categoria, setCategoria] = useState(null);
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [currentValues, setCurrentValues] = useState({});
  const [session, setSession] = useState(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [usuariosABorrar, setUsuariosABorrar] = useState([]);
  const [resultadoBorrado, setResultadoBorrado] = useState(null);
  const enProceso = useRef(false);

  const usuariosSeleccionables = usuarios.filter((u) =>
    esCuentaSeleccionable(u, session?.user?.id),
  );
  const cuentasSeleccionadas = usuariosSeleccionables.filter((u) =>
    seleccionados.includes(u.auth_id),
  );
  const idsSeleccionados = cuentasSeleccionadas.map((u) => u.auth_id);
  const seleccionarTodos = (marcado) => {
    if (loading || enProceso.current) return;
    setSeleccionados(marcado ? usuariosSeleccionables.map((u) => u.auth_id) : []);
  };

  const resetForm = () => {
    setNombre("");
    setEmail("");
    setCategoria(null);
    setPassword("");
    setRol("");
    setError("");
    setShowPassword(false);
    setCurrentValues({});
    setUsuariosABorrar([]);
    setResultadoBorrado(null);
  };

  // -------------------- SESSION --------------------
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoadingSession(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_e, s) =>
      setSession(s),
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  const fetchUsuarios = useCallback(async () => {
    try {
      if (!session || !session.access_token) {
        setError("No hay sesión activa. Por favor inicia sesión.");
        return null;
      }

      const resp = await fetch(
        `${API}/admin/users`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
        },
      );

      if (!resp.ok) throw new Error("Error cargando usuarios");

      const data = await resp.json();
      if (!Array.isArray(data)) throw new Error("La lista de usuarios no es válida.");
      setUsuarios(data);
      const idsValidos = new Set(
        data.filter((u) => esCuentaSeleccionable(u, session.user?.id))
          .map((u) => u.auth_id),
      );
      setSeleccionados((prev) => prev.filter((id) => idsValidos.has(id)));
      return data;
    } catch (err) {
      setError(err.message || "No se pudo actualizar la lista.");
      return null;
    }
  }, [session]);

  useEffect(() => {
    if (!loadingSession && session) fetchUsuarios();
  }, [loadingSession, session, fetchUsuarios]);

  // -------------------- SELECCIÓN --------------------
  const toggleSeleccionado = (authId) => {
    if (loading || enProceso.current ||
        !usuariosSeleccionables.some((u) => u.auth_id === authId)) return;

    setSeleccionados((prev) =>
      prev.includes(authId)
        ? prev.filter((x) => x !== authId)
        : [...prev, authId],
    );
  };

  const abrirEditar = (user) => {
    if (loading || enProceso.current ||
        !esCuentaSeleccionable(user, session?.user?.id)) return;

    resetForm();
    setSeleccionados([user.auth_id]);
    setCurrentValues(user);
    setEmail(user.email || "");
    setRol(user.rol || "");
    setModal("editar");
  };

  const handleRowClick = (user) => {
    if (idsSeleccionados.length > 1) return;
    abrirEditar(user);
  };

  const abrirEdicionMasiva = () => {
    if (loading || enProceso.current || !idsSeleccionados.length) return;
    resetForm();
    setModal("editar_masa");
  };

  const abrirBorrar = () => {
    if (loading || enProceso.current || !cuentasSeleccionadas.length) return;
    resetForm();
    setUsuariosABorrar([...cuentasSeleccionadas]);
    setModal("borrar");
  };

  // El backend de Mano Entonada ya admite DELETE /users/multiple.
  const borrarUsuarios = async () => {
    if (resultadoBorrado) return;
    const ids = [...new Set(usuariosABorrar.map((u) => u.auth_id))];

    // No permitir cuentas protegidas ni eliminar una selección desactualizada.
    if (!ids.length || ids.some((id) =>
      !usuariosSeleccionables.some((u) => u.auth_id === id)
    )) {
      setError("La selección ya no es válida. Cierra el modal y vuelve a seleccionar.");
      return;
    }

    let falloSolicitud = "";
    try {
      const resp = await fetch(`${API}/users/multiple`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ ids }),
      });
      if (!resp.ok) falloSolicitud = await mensajeDeError(resp);
    } catch {
      falloSolicitud = "No se pudo confirmar la respuesta del servidor.";
    }

    // El endpoint es masivo: no suponemos que una respuesta sea un resultado por usuario.
    // Comprobamos qué cuentas siguen apareciendo tras refrescar la lista.
    const listaActualizada = await fetchUsuarios();
    const idsRestantes = listaActualizada
      ? new Set(listaActualizada.map((u) => u.auth_id))
      : null;
    const pendientes = idsRestantes
      ? usuariosABorrar.filter((u) => idsRestantes.has(u.auth_id))
      : null;

    setResultadoBorrado({ total: ids.length, pendientes, falloSolicitud });
    setSeleccionados([]);
  };

  // -------------------- SUBMIT --------------------
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (enProceso.current || loading) return;
    enProceso.current = true;
    setLoading(true);
    setError("");

    try {
      if (!session?.access_token) {
        throw new Error("No hay una sesión activa. Inicia sesión nuevamente.");
      }
      if (modal === "borrar") {
        await borrarUsuarios();
        return;
      }
      let url = "";
      let method = "";
      let body = {};

      if (modal === "agregar") {
        url = `${API}/users`;
        method = "POST";
        body = {
          email,
          password,
          name: nombre,
          rol,
          categoria: categoria === null ? null : parseInt(categoria, 10),
        };
      }

      if (modal === "editar") {
        if (!usuariosSeleccionables.some((u) => u.auth_id === currentValues.auth_id)) {
          throw new Error("Selecciona un usuario válido para editar.");
        }
        url = `${API}/users`;
        method = "PATCH";

        body = {
          id: currentValues.auth_id,
        };

        if (nombre && nombre !== currentValues.name) {
          body.name = nombre;
        }

        if (categoria !== null && categoria !== currentValues.categoria) {
          body.categoria = parseInt(categoria, 10);
        }

        if (password) {
          body.password = password;
        }

        if (Object.keys(body).length === 1) {
          alert("No hay cambios para actualizar");
          return;
        }
      }

      if (modal === "editar_masa") {
        if (idsSeleccionados.length === 0) {
          throw new Error("Selecciona al menos un usuario");
        }

        if (categoria === null) {
          throw new Error("Selecciona una categoría");
        }

        url = `${API}/users/multiple`;
        method = "PATCH";
        body = {
          ids: idsSeleccionados,
          categoria: parseInt(categoria, 10),
        };
      }

      if (!url || !method) throw new Error("Acción no válida.");

      const resp = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(body),
      });

      if (!resp.ok) {
        throw new Error(await mensajeDeError(resp));
      }

      await fetchUsuarios();
      resetForm();
      setModal(null);
      setSeleccionados([]);
    } catch (err) {
      setError(err.message);
    } finally {
      enProceso.current = false;
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed bg-servicios">
      <div className="container mx-auto p-4 relative z-10">
        {/* --- ESTADO DE CARGA --- */}
        {loadingSession && (
          <div className="flex justify-center items-center h-screen">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-nuestro-lila"></div>
          </div>
        )}

        {/* --- PANTALLA DE ACCESO DENEGADO --- */}
        {!loadingSession && !session && (
          <div className="flex flex-col justify-center items-center h-screen">
            <div className="bg-yogafacial backdrop-blur-lg p-6 sm:p-8 md:p-10 rounded-2xl sm:rounded-3xl shadow-xl text-center border border-white w-full max-w-md">
              <h2 className="playfairbold text-2xl mb-6 text-titulos">
                Panel de Administración
              </h2>
              <p className="cormorant text-lg mb-6">
                Inicia sesión para gestionar la comunidad.
              </p>
              <Link to="/dashboard">
                <button className="px-8 py-3 bg-[#9eb0a2] text-white rounded-full hover:bg-[#8da092] transition shadow-md">
                  Iniciar sesión
                </button>
              </Link>
            </div>
          </div>
        )}

        {/* --- PANEL PRINCIPAL --- */}
        {!loadingSession && session && (
          <div className="py-10">
            <header className="flex flex-col items-center mb-10">
              <img
                src="imagenes/logo_manoentonadas.png"
                alt="logo"
                className="w-16 sm:w-20 md:w-24 mb-4"
              />
              <h1 className="playfairbold text-2xl sm:text-3xl md:text-4xl text-titulos text-center">
                Gestión de Usuarios
              </h1>
            </header>

            {/* BARRA DE ACCIONES */}
            <div className="flex flex-wrap justify-center gap-4 mb-8">
              <button
                onClick={() => {
                  resetForm();
                  setModal("agregar");
                }}
                disabled={loading}
                className="disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 px-5 py-2 bg-[#9eb0a2] text-white rounded-full hover:bg-[#8da092] transition shadow-sm w-full sm:w-auto
"
              >
                <PiPlusCircle size={20} /> Agregar
              </button>
              <button
                onClick={() => abrirEditar(cuentasSeleccionadas[0])}
                disabled={loading || idsSeleccionados.length !== 1}
                className="disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 px-5 py-2 bg-[#9eb0a3] text-white rounded-full hover:opacity-90 transition shadow-sm w-full sm:w-auto
"
              >
                <PiPencilSimple size={20} /> Editar
              </button>
              <button
                onClick={abrirEdicionMasiva}
                disabled={loading || idsSeleccionados.length === 0}
                className="disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 px-5 py-2 bg-zinc-600 text-white rounded-full hover:bg-zinc-700 transition shadow-sm w-full sm:w-auto"
              >
                <PiUsers size={20} /> Edición Masiva
              </button>
              <button
                onClick={abrirBorrar}
                disabled={loading || idsSeleccionados.length === 0}
                className="disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 px-5 py-2 bg-rose-400 text-white rounded-full hover:bg-rose-500 transition shadow-sm w-full sm:w-auto"
              >
                <PiTrash size={20} /> Borrar {idsSeleccionados.length > 0 ? `(${idsSeleccionados.length})` : ""}
              </button>
            </div>

            {!modal && error && (
              <p role="alert" className="text-center text-rose-700 mb-4 cormorant text-lg">
                {error}
              </p>
            )}

            <div className="bg-white/60 backdrop-blur-md border border-white shadow-2xl rounded-3xl overflow-hidden">
              <div className="overflow-x-auto">
                <div className="md:hidden space-y-4">
                  <label className="flex items-center gap-3 p-4 bg-[#9eb0a2]/20 text-[#4B5320] font-semibold">
                    <SeleccionarTodos
                      total={usuariosSeleccionables.length}
                      cantidad={idsSeleccionados.length}
                      onChange={seleccionarTodos}
                      disabled={loading}
                    />
                    Seleccionar todos
                    <span className="ml-auto text-sm">{idsSeleccionados.length} seleccionados</span>
                  </label>
                  {usuarios.map((u) => (
                    <div
                      key={u.auth_id}
                      className={`bg-white rounded-2xl shadow-md p-4 border border-[#9eb0a2]/30 transition-colors ${esCuentaSeleccionable(u, session?.user?.id) ? "cursor-pointer" : "cursor-default"} ${
                        idsSeleccionados.includes(u.auth_id)
                          ? "bg-[#9eb0a2]/30"
                          : "hover:bg-white/60"
                      }`}
                      onClick={() => handleRowClick(u)}
                    >
                      <div
                        className="flex justify-between items-start mb-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <h3 className="font-semibold text-[#4B5320] text-lg">
                          {u.name}
                        </h3>

                        <input
                          type="checkbox"
                          className="accent-[#4B5320] w-4 h-4 disabled:opacity-30 disabled:cursor-not-allowed"
                          disabled={loading || !esCuentaSeleccionable(u, session?.user?.id)}
                          checked={esCuentaSeleccionable(u, session?.user?.id) && idsSeleccionados.includes(u.auth_id)}
                          aria-label={`Seleccionar ${u.name || u.email}`}
                          onChange={() => toggleSeleccionado(u.auth_id)}
                        />
                      </div>

                      <p className="text-sm text-zinc-600 break-all">
                        <span className="font-semibold text-[#4B5320]">
                          Email:
                        </span>{" "}
                        {u.email}
                      </p>

                      <p className="text-sm text-zinc-600">
                        <span className="font-semibold text-[#4B5320]">
                          Categoría:
                        </span>{" "}
                        {u.categoria ?? "N/A"}
                      </p>

                      <p className="text-sm text-zinc-600 capitalize">
                        <span className="font-semibold text-[#4B5320]">
                          Rol:
                        </span>
                        <EtiquetaRol rol={u.rol} />
                      </p>
                    </div>
                  ))}
                </div>

                {/* ========================= */}
                {/* 🔹 DESKTOP: TABLA */}
                {/* ========================= */}
                <div className="hidden md:block overflow-x-auto w-full">
                  <table className="w-full min-w-[700px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#9eb0a2]/20 text-[#4B5320] gilda text-xl">
                        <th className="p-4 font-semibold">
                          <label className="flex items-center gap-2">
                            <SeleccionarTodos
                              total={usuariosSeleccionables.length}
                              cantidad={idsSeleccionados.length}
                              onChange={seleccionarTodos}
                              disabled={loading}
                            />
                            Seleccionar
                          </label>
                        </th>
                        <th className="p-4 font-semibold">Nombre</th>
                        <th className="p-4 font-semibold">Email</th>
                        <th className="p-4 font-semibold text-center">
                          Categoría
                        </th>
                        <th className="p-4 font-semibold">Rol</th>
                      </tr>
                    </thead>

                    <tbody className="cormorant text-lg">
                      {usuarios.map((u) => (
                        <tr
                          key={u.auth_id}
                          className={`border-t border-white/40 transition-colors ${esCuentaSeleccionable(u, session?.user?.id) ? "cursor-pointer" : "cursor-default"} ${idsSeleccionados.includes(u.auth_id) ? "bg-[#9eb0a2]/30" : "hover:bg-white/40"}`}
                          onClick={() => handleRowClick(u)}
                        >
                          <td
                            className="p-4"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              className="accent-[#4B5320] w-4 h-4 disabled:opacity-30 disabled:cursor-not-allowed"
                              disabled={loading || !esCuentaSeleccionable(u, session?.user?.id)}
                              checked={esCuentaSeleccionable(u, session?.user?.id) && idsSeleccionados.includes(u.auth_id)}
                              aria-label={`Seleccionar ${u.name || u.email}`}
                              onChange={() => toggleSeleccionado(u.auth_id)}
                            />
                          </td>
                          <td className="p-4 font-medium text-zinc-800">
                            {u.name}
                          </td>
                          <td className="p-4 text-zinc-600 break-all">
                            {u.email}
                          </td>
                          <td className="p-4 text-center">
                            <span className="bg-white/80 px-3 py-1 rounded-full text-sm border border-[#9eb0a2]">
                              {u.categoria ?? "N/A"}
                            </span>
                          </td>
                          <td className="p-4"><EtiquetaRol rol={u.rol} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="flex justify-center mt-12">
              <button
                onClick={handleLogout}
                className="text-zinc-500 hover:text-rose-400 transition underline underline-offset-4"
              >
                Cerrar sesión de administrador
              </button>
            </div>
          </div>
        )}
      </div>

      {modal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-50 p-4">
          <div className="bg-yogafacial p-6 sm:p-8 rounded-2xl sm:rounded-3xl shadow-2xl border border-white w-full max-w-md relative max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-200">
            <h2 className="playfairbold text-2xl text-titulos mb-6 text-center capitalize">
              {modal === "borrar" ? "Eliminar usuarios" : modal.replace("_", " ")}
            </h2>

            {error && (
              <p role="alert" className="text-sm text-rose-700 bg-rose-50 rounded-xl p-3 mb-4">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* ---------------- AGREGAR ---------------- */}
              {modal === "agregar" && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">
                      NOMBRE
                    </label>
                    <input
                      type="text"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2]"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">
                      CORREO
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2]"
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">
                      ROL
                    </label>
                    <select
                      value={rol}
                      onChange={(e) => setRol(e.target.value)}
                      className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2]"
                      required
                    >
                      <option value="" hidden>
                        Selecciona rol
                      </option>
                      <option value="admin">Administrador</option>
                      <option value="user">Usuario</option>
                    </select>
                  </div>

                  {/* Categoría */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">
                      CATEGORÍA
                    </label>
                    <select
                      value={categoria ?? ""}
                      onChange={(e) =>
                        setCategoria(
                          e.target.value === ""
                            ? null
                            : parseInt(e.target.value, 10),
                        )
                      }
                      className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2]"
                    >
                      <option value="">Sin categoría</option>
                      {Array.from({ length: 22 }, (_, i) => (
                        <option key={i} value={i}>
                          {i}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Password */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">
                      CONTRASEÑA
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2] pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500"
                      >
                        {showPassword ? <PiEyeSlash /> : <PiEye />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* ---------------- EDITAR INDIVIDUAL ---------------- */}
              {modal === "editar" && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">NOMBRE</label>
                    <input
                      type="text"
                      placeholder={currentValues.name || "Nombre"}
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">CORREO</label>
                    <input
                      type="email"
                      value={email}
                      readOnly
                      className="w-full p-3 bg-zinc-100 border border-zinc-200 rounded-xl cursor-not-allowed"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">CATEGORÍA</label>
                    <select
                      value={categoria ?? currentValues.categoria ?? ""}
                      onChange={(e) =>
                        setCategoria(e.target.value === "" ? null : parseInt(e.target.value, 10))
                      }
                      className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2]"
                    >
                      <option value="" disabled>Sin categoría</option>
                      {Array.from({ length: 22 }, (_, i) => (
                        <option key={i} value={i}>{i}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">NUEVA CONTRASEÑA</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2] pr-10"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500"
                      >
                        {showPassword ? <PiEyeSlash /> : <PiEye />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* ---------------- EDICIÓN MASIVA ---------------- */}
              {modal === "editar_masa" && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#4B5320] ml-1">
                      CATEGORÍA (aplicar a {idsSeleccionados.length} usuarios)
                    </label>
                    <select
                      value={categoria ?? ""}
                      onChange={(e) =>
                        setCategoria(
                          e.target.value === ""
                            ? null
                            : parseInt(e.target.value, 10),
                        )
                      }
                      className="w-full p-3 bg-white/50 border border-zinc-200 rounded-xl outline-none focus:ring-2 focus:ring-[#9eb0a2]"
                      required
                    >
                      <option value="" hidden>
                        Selecciona categoría
                      </option>
                      {Array.from({ length: 22 }, (_, i) => (
                        <option key={i} value={i}>
                          {i}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* ---------------- BORRAR ---------------- */}
              {modal === "borrar" && (
                <div className="space-y-4">
                  {!resultadoBorrado ? (
                    <>
                      <p className="cormorant text-xl text-center text-[#4B5320]">
                        Vas a eliminar {usuariosABorrar.length} {usuariosABorrar.length === 1 ? "usuario" : "usuarios"}.
                      </p>
                      <p className="text-sm text-center text-rose-700 font-semibold">
                        Esta acción no se puede deshacer.
                      </p>
                      <ul className="max-h-48 overflow-y-auto divide-y divide-[#9eb0a2]/30 bg-white/70 border border-[#9eb0a2]/30 rounded-xl">
                        {usuariosABorrar.map((u) => (
                          <li key={u.auth_id} className="p-3">
                            <p className="font-semibold text-[#4B5320]">{u.name || "Sin nombre"}</p>
                            <p className="text-sm text-zinc-600 break-all">{u.email}</p>
                          </li>
                        ))}
                      </ul>
                      {loading && (
                        <div role="status" className="flex items-center justify-center gap-3 text-[#4B5320]">
                          <span className="animate-spin rounded-full h-5 w-5 border-2 border-[#9eb0a2] border-t-transparent" />
                          Procesando {usuariosABorrar.length} {usuariosABorrar.length === 1 ? "usuario" : "usuarios"}...
                        </div>
                      )}
                    </>
                  ) : (
                    <div role="status" className="space-y-3">
                      {resultadoBorrado.falloSolicitud && (
                        <p className="text-sm text-rose-700">{resultadoBorrado.falloSolicitud}</p>
                      )}
                      {resultadoBorrado.pendientes === null ? (
                        <p className="text-sm text-rose-700">
                          No se pudo comprobar el resultado en la lista. Actualiza el panel antes de repetir la operación.
                        </p>
                      ) : (
                        <>
                          <p className="cormorant text-xl text-[#4B5320] text-center">
                            {resultadoBorrado.total - resultadoBorrado.pendientes.length} de {resultadoBorrado.total} usuarios ya no aparecen en la lista.
                          </p>
                          {resultadoBorrado.pendientes.length > 0 && (
                            <>
                              <p className="text-sm text-rose-700 font-semibold">
                                Estos usuarios siguen apareciendo. Revisa el resultado antes de volver a intentar.
                              </p>
                              <ul className="max-h-48 overflow-y-auto divide-y rounded-xl bg-white/70 border border-rose-200">
                                {resultadoBorrado.pendientes.map((u) => (
                                  <li key={u.auth_id} className="p-3 text-sm break-all">
                                    {u.name || u.email} · {u.email}
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* BOTONES */}
              <div className="flex flex-col gap-3 mt-8">
                {!(modal === "borrar" && resultadoBorrado) && (
                  <button
                    type="submit"
                    disabled={loading || (modal === "borrar" && !usuariosABorrar.length)}
                    className={`w-full py-3 text-white rounded-full font-bold hover:shadow-lg transition active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
                      modal === "borrar" ? "bg-rose-500 hover:bg-rose-600" : "bg-[#9eb0a2]"
                    }`}
                  >
                    {loading
                      ? "Procesando..."
                      : modal === "borrar"
                        ? `Eliminar ${usuariosABorrar.length} ${usuariosABorrar.length === 1 ? "usuario" : "usuarios"}`
                        : "Confirmar Acción"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setModal(null);
                    resetForm();
                  }}
                  disabled={loading}
                  className="w-full py-2 text-zinc-400 hover:text-zinc-600 transition text-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {modal === "borrar" && resultadoBorrado ? "Cerrar" : "Cancelar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Panel;