import React, { useEffect, useRef, useState } from "react";
import {
  PiEnvelopeSimple,
  PiLock,
  PiEye,
  PiEyeSlash,
  PiX,
  PiCheckCircle,
} from "react-icons/pi";
import { crearClienteRecuperacion } from "../Components/client/supabaseClient";

const INPUT =
  "w-full px-4 py-3 bg-white/70 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-[#4B5320] outline-none cormorant text-lg disabled:opacity-60";
const PRIMARY =
  "w-full bg-[#9eb0a2] text-white font-semibold py-3 rounded-full hover:bg-[#8da092] transition-all shadow-md disabled:opacity-60 disabled:cursor-not-allowed";
const SECONDARY =
  "text-[#4B5320] text-sm font-semibold hover:underline disabled:opacity-50 disabled:cursor-not-allowed";

export default function RecuperarContrasena({ correoInicial = "", onClose }) {
  // Independent, non-persistent Supabase Auth client from supabaseClient.
  const [cliente] = useState(() => crearClienteRecuperacion());
  const [paso, setPaso] = useState("correo");
  const [correo, setCorreo] = useState(correoInicial);
  const [codigo, setCodigo] = useState("");
  const [password, setPassword] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [usuarioVerificado, setUsuarioVerificado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [reenviarEn, setReenviarEn] = useState(0);
  const enProceso = useRef(false);
  const dialogo = useRef(null);
  const enfocar = useRef(null);
  const focoAnterior = useRef(null);

  useEffect(() => {
    focoAnterior.current = document.activeElement;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflowAnterior;
      focoAnterior.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    enfocar.current?.focus();
  }, [paso]);

  useEffect(() => {
    if (reenviarEn <= 0) return;
    const timer = window.setTimeout(
      () => setReenviarEn((segundos) => Math.max(0, segundos - 1)),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [reenviarEn]);

  async function ejecutar(accion) {
    if (enProceso.current) return;
    enProceso.current = true;
    setCargando(true);
    setError("");
    setAviso("");
    try {
      await accion();
    } catch {
      setError("No se pudo completar la solicitud. Inténtalo de nuevo.");
    } finally {
      enProceso.current = false;
      setCargando(false);
    }
  }

  async function solicitarCodigo(evento) {
    evento?.preventDefault();
    if (reenviarEn > 0) return;
    const email = correo.trim();
    if (!email) {
      setError("Ingresa tu correo electrónico.");
      return;
    }

    await ejecutar(async () => {
      const { error: fallo } = await cliente.auth.resetPasswordForEmail(email);
      if (fallo) {
        setError(
          fallo.status === 429
            ? "Espera un momento antes de solicitar otro código."
            : "No se pudo enviar la solicitud. Inténtalo de nuevo.",
        );
        return;
      }
      setCorreo(email);
      setCodigo("");
      setReenviarEn(60);
      setPaso("codigo");
      setAviso("Si existe una cuenta asociada a ese correo, recibirás un código.");
    });
  }

  async function verificarCodigo(evento) {
    evento.preventDefault();
    if (!/^\d{8}$/.test(codigo)) {
      setError("Ingresa el código de ocho dígitos.");
      return;
    }

    await ejecutar(async () => {
      const { data, error: fallo } = await cliente.auth.verifyOtp({
        email: correo,
        token: codigo,
        type: "recovery",
      });

      if (fallo || !data.session || !data.user) {
        setError("No se pudo verificar el código. Comprueba que sea correcto y que no haya caducado.");
        return;
      }

      setUsuarioVerificado(data.user.id);
      setCodigo("");
      setPaso("password");
    });
  }

  async function guardarPassword(evento) {
    evento.preventDefault();
    if (!usuarioVerificado) {
      setError("Verifica primero tu identidad.");
      return;
    }
    if (password.length < 8) {
      setError("La contraseña debe tener al menos ocho caracteres.");
      return;
    }
    if (password !== confirmar) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    await ejecutar(async () => {
      // The backend authenticates the request with the verified recovery session.
      const { data: sesion, error: falloSesion } = await cliente.auth.getSession();
      if (falloSesion || sesion.session?.user.id !== usuarioVerificado) {
        setPassword("");
        setConfirmar("");
        setUsuarioVerificado(null);
        setPaso("correo");
        setReenviarEn(0);
        setError("La sesión de recuperación no está disponible. Solicita un nuevo código.");
        return;
      }

      const { error: fallo } = await cliente.auth.updateUser({ password });

      if (fallo) {
        if (fallo.code === "same_password") {
          setError("Elige una contraseña distinta de la anterior.");
        } else if (fallo.code === "weak_password") {
          setError("La contraseña no cumple los requisitos de seguridad. Elige una más fuerte.");
        } else {
          setError("No se pudo cambiar la contraseña. Revisa los requisitos o solicita un nuevo código.");
        }
        return;
      }

      setPassword("");
      setConfirmar("");
      setUsuarioVerificado(null);
      // End only the separate recovery session; never sign out all devices here.
      try {
        await cliente.auth.signOut({ scope: "local" });
      } catch {
        // The recovery client is in memory only and discarded on close.
      }
      setPaso("exito");
    });
  }

  async function cerrar() {
    if (enProceso.current) return;
    if (usuarioVerificado) {
      enProceso.current = true;
      setCargando(true);
      try {
        await cliente.auth.signOut({ scope: "local" });
      } catch {
      
      }
    }
    onClose();
  }

  function gestionarTeclado(evento) {
    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrar();
    }
    if (evento.key !== "Tab") return;
    const elementos = dialogo.current?.querySelectorAll(
      "button:not([disabled]), input:not([disabled]), a[href]",
    );
    if (!elementos?.length) return;
    const primero = elementos[0];
    const ultimo = elementos[elementos.length - 1];
    if (evento.shiftKey && document.activeElement === primero) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primero.focus();
    }
  }

  return (
   <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">   
   
      <section
        ref={dialogo}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-recuperacion"
        onKeyDown={gestionarTeclado}
        className="relative w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto bg-yogafacial rounded-3xl border border-white/60 p-6 sm:p-8 shadow-xl"
      >
        <button
          type="button"
          aria-label="Cerrar recuperación"
          onClick={cerrar}
          disabled={cargando}
          className="absolute top-4 right-4 p-2 text-zinc-500 hover:text-[#4B5320] rounded-full disabled:opacity-50"
        >
          <PiX size={22} />
        </button>

        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/imagenes/logo_manoentonadas.png"
            alt="Mano Entonada"
            className="w-20 mb-3"
          />
          <h2
            id="titulo-recuperacion"
            className="playfairbold text-2xl sm:text-3xl text-zinc-800"
          >
            {paso === "password" ? "Nueva contraseña" : paso === "exito" ? "Contraseña actualizada" : "Recupera tu contraseña"}
          </h2>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-xl p-3 mb-4">
            {error}
          </p>
        )}
        {aviso && (
          <p role="status" className="text-sm text-[#4B5320] bg-white/60 rounded-xl p-3 mb-4">
            {aviso}
          </p>
        )}

        {paso === "correo" && (
          <form onSubmit={solicitarCodigo} className="space-y-5">
            <p className="cormorant text-xl text-zinc-600 text-center">
              Ingresa el correo asociado a tu cuenta.
            </p>
            <div>
              <label htmlFor="correo-recuperacion" className="block mb-1 font-medium text-[#4B5320]">
                Correo electrónico
              </label>
              <div className="relative">
                <PiEnvelopeSimple size={21} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                <input
                  ref={enfocar}
                  id="correo-recuperacion"
                  type="email"
                  autoComplete="email"
                  required
                  className={INPUT + " pl-10"}
                  placeholder="tu@email.com"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  disabled={cargando}
                />
              </div>
            </div>
            <button type="submit" disabled={cargando || reenviarEn > 0} className={PRIMARY}>
              {cargando ? "Enviando..." : reenviarEn > 0 ? `Espera ${reenviarEn}s` : "Enviar código"}
            </button>
          </form>
        )}

        {paso === "codigo" && (
          <form onSubmit={verificarCodigo} className="space-y-5">
            <p className="cormorant text-xl text-zinc-600 text-center">
              Introduce el código que recibiste en tu correo.
            </p>
            <p className="text-sm text-center break-all text-zinc-700">{correo}</p>
            <div>
              <label htmlFor="codigo-recuperacion" className="block mb-1 font-medium text-[#4B5320]">
                Código de verificación
              </label>
              <input
                ref={enfocar}
                id="codigo-recuperacion"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{8}"
                maxLength={8}
                required
                disabled={cargando}
                className={INPUT + " text-center tracking-[0.35em] font-semibold"}
                placeholder="00000000"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 8))}
              />
            </div>
            <button type="submit" disabled={cargando || codigo.length !== 8} className={PRIMARY}>
              {cargando ? "Verificando..." : "Verificar código"}
            </button>
            <div className="flex flex-wrap justify-between gap-3">
              <button
                type="button"
                disabled={cargando}
                onClick={() => {
                  setError("");
                  setAviso("");
                  setCodigo("");
                  setPaso("correo");
                }}
                className={SECONDARY}
              >
                Cambiar correo
              </button>
              <button
                type="button"
                disabled={cargando || reenviarEn > 0}
                onClick={() => solicitarCodigo()}
                className={SECONDARY}
              >
                {reenviarEn > 0 ? `Reenviar en ${reenviarEn}s` : "Reenviar código"}
              </button>
            </div>
          </form>
        )}

        {paso === "password" && (
          <form onSubmit={guardarPassword} className="space-y-5">
            <div>
              <label htmlFor="nueva-contrasena" className="block mb-1 font-medium text-[#4B5320]">
                Nueva contraseña
              </label>
              <div className="relative">
                <PiLock size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" aria-hidden="true" />
                <input
                  ref={enfocar}
                  id="nueva-contrasena"
                  type={verPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  disabled={cargando}
                  className={INPUT + " pl-10 pr-12"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setVerPassword((v) => !v)}
                  aria-label={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500"
                >
                  {verPassword ? <PiEyeSlash size={21} /> : <PiEye size={21} />}
                </button>
              </div>
              <p className="text-xs text-zinc-500 mt-1">Utiliza al menos ocho caracteres.</p>
            </div>
            <div>
              <label htmlFor="confirmar-contrasena" className="block mb-1 font-medium text-[#4B5320]">
                Confirmar contraseña
              </label>
              <input
                id="confirmar-contrasena"
                type={verPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                disabled={cargando}
                className={INPUT}
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
              />
            </div>
            <button type="submit" disabled={cargando} className={PRIMARY}>
              {cargando ? "Guardando..." : "Guardar contraseña"}
            </button>
          </form>
        )}

        {paso === "exito" && (
          <div className="space-y-5 text-center">
            <PiCheckCircle size={64} className="mx-auto text-[#4B5320]" aria-hidden="true" />
            <p className="cormorant text-xl text-zinc-600">
              Ya puedes iniciar sesión en la web o en la aplicación Mano Entonada con tu nueva contraseña.
            </p>
            <button ref={enfocar} type="button" onClick={cerrar} className={PRIMARY}>
              Volver a iniciar sesión
            </button>
          </div>
        )}
      </section>
    </div>
  );
}