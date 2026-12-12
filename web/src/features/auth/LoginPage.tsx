import { loginSchema, type LoginInput } from "@cident/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../app/AuthProvider";
import { Button, Field, Input } from "../../components/ui";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginInput) => {
    setError(null);
    try {
      await login(values);
      navigate("/", { replace: true });
    } catch {
      // Mensaje genérico deliberado: no revelar si el usuario existe o no.
      setError("Usuario o contraseña incorrectos.");
    }
  };

  return (
    <main className="min-h-screen bg-bg md:grid md:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-marca p-12 text-accent-ink md:flex">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-accent-strong/40 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white">
            <img src="/luna-dental-logo.svg" alt="" aria-hidden className="h-7 w-7" />
          </span>
          <span className="text-lg font-bold">Luna-Dental</span>
        </div>

        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
            <span className="rounded-full bg-white px-2 py-0.5 text-accent">Nuevo</span>
            Confirmación de citas por el paciente
          </span>
          <h2 className="mt-5 text-4xl font-medium">
            Gestiona tu clínica dental de forma más <span className="font-bold">conectada.</span>
          </h2>
          <p className="mt-4 text-base text-white/80">
            Historia clínica, agenda y documentos firmados, en un solo lugar y desde cualquier dispositivo.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-3 text-sm font-medium">
            {["Odontograma 3D", "Firma electrónica", "Recordatorios por WhatsApp", "Agenda sin conexión"].map((f) => (
              <li key={f} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2.5">
                <Check aria-hidden className="h-4 w-4 shrink-0" />
                {f}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-white/70">© Luna-Dental</p>
      </aside>

      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8 md:min-h-0">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex flex-col items-center gap-3 text-center md:items-start md:text-left">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-wash md:hidden">
              <img src="/luna-dental-logo.svg" alt="" aria-hidden className="h-9 w-9" />
            </span>
            <div>
              <h1 className="text-3xl font-semibold">
                <span className="md:hidden">Luna-Dental</span>
                <span className="hidden md:inline">Bienvenido</span>
              </h1>
              <p className="mt-1 text-sm text-ink-soft">Historia clínica odontológica</p>
            </div>
          </div>

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-suave md:p-7"
          >
            <h2 className="text-lg font-semibold">Iniciar sesión</h2>

            <Field label="Usuario" error={errors.usuario?.message}>
              <Input id="usuario" type="text" autoComplete="username" autoCapitalize="none" {...register("usuario")} />
            </Field>

            <Field label="Contraseña" error={errors.password?.message}>
              <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
            </Field>

            {error && (
              <p role="alert" className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
              Ingresar
            </Button>
          </form>
        </div>
        <p className="mt-6 text-xs text-ink-soft md:hidden">© Luna-Dental</p>
      </div>
    </main>
  );
}
