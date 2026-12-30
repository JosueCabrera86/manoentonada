import React, { useState } from "react";
import { PiEnvelopeSimple, PiLock, PiEye, PiEyeSlash } from "react-icons/pi";
import { Link, useNavigate,  useSearchParams, } from "react-router-dom";
import { supabase } from "../Components/client/supabaseClient";
import RecuperarContrasena from "./recuperarContrasena";

const Acceder = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const mostrarRecuperacion =
    searchParams.get("recuperar") === "1";

  const cambiarRecuperacion = (abierto) => {
  const params = new URLSearchParams(searchParams);

    if (abierto) {  
      params.set("recuperar", "1");
    } else   {
      params.delete("recuperar");
    }

    setSearchParams(params, { replace: true });
  };
  const Loader = () => (
    <div className="relative w-full h-1 bg-gray-300 rounded overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#0d9488] to-transparent animate-[progress_1s_ease-in-out_infinite]"></div>
      <style>
        {`
        @keyframes progress {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(0%); }
          100% { transform: translateX(100%); }
        }
      `}
      </style>
    </div>
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Por favor ingresa email y contraseña");
      return;
    }

    setLoading(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

      if (authError) {
        setError("Email o contraseña incorrectos.");
        return;
      }

      const authUser = authData.user;

      sessionStorage.setItem("token", authData.session.access_token);

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("*")
        .eq("auth_id", authUser.id)
        .single();

      if (profileError || !profile) {
        setError("No se pudo obtener el perfil del usuario.");
        return;
      }

      sessionStorage.setItem("user_id", profile.id);
      sessionStorage.setItem("user_email", authUser.email);
      sessionStorage.setItem("user_categoria", profile.categoria);
      sessionStorage.setItem("user_rol", profile.rol);

      navigate("/suscriptores");
    } catch (err) {
      console.error("Error login:", err);
      setError("Reintenta por favor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div
        className="relative min-h-screen flex items-center justify-center px-4 py-16 md:py-20 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/imgmano/login.webp')" }}
      >
        <div className="absolute inset-0 bg-black/20" />

        <div className="bg-yogafacial backdrop-blur-lg p-6 sm:p-8 md:p-12 rounded-3xl shadow-xl border border-white/50 max-w-md w-full relative z-10">
          <div className="flex flex-col items-center mb-8 text-center">
            <img
              src="/imagenes/logo_manoentonadas.png"
              alt="Logo Mano Entonada"
              className="w-20 sm:w-24 mb-4"
            />
            <h2 className="playfairbold text-3xl sm:text-4xl text-zinc-800">
              Bienvenida
            </h2>
            <p className="cormorant text-lg sm:text-xl text-zinc-600 mt-2">
              Inicia sesión en tu espacio de bienestar
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="text-base font-medium text-[#4B5320] ml-1 mb-1 block">
                Correo electrónico
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <PiEnvelopeSimple
                    className="text-zinc-400 group-focus-within:text-[#4B5320] transition-colors"
                    size={20}
                  />
                </div>
                <input
                  type="email"
                  required
                  className="w-full pl-10 pr-4 py-3 bg-white/60 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-[#4B5320] focus:border-emerald-900 outline-none transition-all cormorant text-lg sm:text-xl"
                  placeholder="tu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="text-base font-medium text-[#4B5320] ml-1 mb-1 block">
                Contraseña
              </label>

              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <PiLock
                    className="text-zinc-400 group-focus-within:text-[#4B5320] transition-colors"
                    size={20}
                  />
                </div>

                <input
                  type={showPassword ? "text" : "password"}
                  required
                  className="w-full pl-10 pr-12 py-3 bg-white/60 border border-zinc-200 rounded-xl focus:ring-2 focus:ring-[#4B5320] focus:border-emerald-900 outline-none transition-all cormorant text-lg sm:text-xl"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-[#4B5320] transition-colors"
                >
                  {showPassword ? (
                    <PiEyeSlash size={20} />
                  ) : (
                    <PiEye size={20} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => cambiarRecuperacion(true)}
              className="block w-full text-sm text-right text-[#4B5320] font-medium hover:underline">
              ¿Olvidaste tu contraseña?
            </button>
            <button
              type="submit"
              className="w-full bg-[#9eb0a2] text-white font-semibold py-3 rounded-full hover:bg-[#8da092] transition-all shadow-md hover:shadow-lg transform hover:-translate-y-0.5 active:scale-95 mt-4"
            >
              Entrar a mi práctica
            </button>
          </form>

          <p className="text-center mt-8 text-base text-zinc-500">
            ¿No tienes cuenta aún?{" "}
            <Link
              to="/#contacto"
              className="text-rose-400 font-semibold hover:underline"
            >
              Únete a la comunidad
            </Link>
          </p>
        </div>
      </div>
      {mostrarRecuperacion && (
        <RecuperarContrasena
          correoInicial={email}
          onClose={() => cambiarRecuperacion(false)}
          />
          )}
    </div>
  );
};

export default Acceder;
