import { useState } from "react";
import { Container, PasswordInput, TextInput } from "@mantine/core";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { IconArrowRight, IconKey, IconLogin, IconLogout, IconMail } from "@tabler/icons-react";

import TerminalTypingTitle from "../../components/Animaciones/TerminalTypingTitle";
import Window from "../../components/ui/Window";
import { useAuth } from "../../context/AuthContext";
import { getSafeRedirect, isExternalToSpa } from "../../utils/services/supabaseClient";
import { T, useT } from "../../i18n/lang";
import "./SignIn.css";

const MIN_PASSWORD_LENGTH = 12;

export default function SignIn() {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const {
    user,
    loading,
    recoveryMode,
    isConfigured,
    signIn,
    signOut,
    updatePassword,
    requestPasswordReset,
  } = useAuth();

  const redirectTarget = getSafeRedirect(searchParams.get("redirect"), "/");
  const goingToPrinter = isExternalToSpa(redirectTarget);
  const isCallbackRoute =
    location.pathname === "/auth/callback" || location.pathname === "/reset-password";
  const showPasswordSetup = Boolean(user && (recoveryMode || isCallbackRoute));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetRequested, setResetRequested] = useState(false);
  const [showResetForm, setShowResetForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const goToTarget = () => {
    if (isExternalToSpa(redirectTarget)) {
      window.location.assign(redirectTarget);
    } else {
      navigate(redirectTarget, { replace: true });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setInfo("");

    if (!isConfigured) {
      setError(
        t("El inicio de sesión no está configurado todavía en este entorno (falta VITE_SUPABASE_ANON_KEY).")
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError(t("Introduce tu correo y contraseña."));
      return;
    }

    setSubmitting(true);
    try {
      const { error: authError } = await signIn(trimmedEmail, password);
      if (authError) {
        setError(t("Correo o contraseña incorrectos."));
        return;
      }
      goToTarget();
    } catch {
      setError(t("No se pudo conectar con el servicio de autenticación."));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordSetup = async (event) => {
    event.preventDefault();
    setError("");
    setInfo("");

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(t("La contraseña debe tener al menos 12 caracteres."));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("Las contraseñas no coinciden."));
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await updatePassword(newPassword);
      if (updateError) {
        setError(t("No se pudo actualizar la contraseña. Comprueba que el enlace siga vigente."));
        return;
      }
      goToTarget();
    } catch {
      setError(t("No se pudo conectar con el servicio de autenticación."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetRequest = async (event) => {
    event.preventDefault();
    setError("");
    setInfo("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError(t("Introduce tu correo electrónico."));
      return;
    }

    setSubmitting(true);
    try {
      const { error: resetError } = await requestPasswordReset(trimmedEmail);
      if (resetError) {
        setError(t("No se pudo conectar con el servicio de autenticación."));
        return;
      }
      setResetRequested(true);
      setInfo(t("Si el correo está registrado, recibirás un enlace para restablecer tu contraseña."));
    } catch {
      setError(t("No se pudo conectar con el servicio de autenticación."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setError("");
    setInfo("");
    await signOut();
  };

  return (
    <section id="login-page">
      <Container size="xl" py="xl" pb={120}>
        <div className="login-shell">
          <TerminalTypingTitle>
            {showPasswordSetup ? <T>Establecer contraseña</T> : <T>Iniciar sesión</T>}
          </TerminalTypingTitle>

          <p className="lead intro">
            <T>Accede con tu cuenta de Core Dumped para usar la impresora 3D y las herramientas internas.</T>
          </p>

          <Window title="auth@coredumped.es">
            <div className="login-window-body">
              {goingToPrinter && !showPasswordSetup && (
                <p className="login-notice">
                  <T>Inicia sesión para volver a PrintBridge (/impresora/).</T>
                </p>
              )}

              {!isConfigured && (
                <p className="login-error" role="alert">
                  <T>El inicio de sesión no está configurado todavía en este entorno (falta VITE_SUPABASE_ANON_KEY).</T>
                </p>
              )}

              {loading ? (
                <p className="login-meta">
                  <T>Comprobando sesión…</T>
                </p>
              ) : showPasswordSetup ? (
                <form className="login-form" onSubmit={handlePasswordSetup} noValidate>
                  <div className="login-session-box">
                    <span className="login-session-label">
                      <T>Cuenta verificada</T>
                    </span>
                    <span className="login-session-email">{user.email}</span>
                  </div>

                  <PasswordInput
                    label={t("Nueva contraseña (mín. 12 caracteres)")}
                    placeholder="••••••••••••"
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.currentTarget.value)}
                    classNames={{
                      label: "login-field-label",
                      input: "login-input",
                    }}
                  />

                  <PasswordInput
                    label={t("Repetir contraseña")}
                    placeholder="••••••••••••"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.currentTarget.value)}
                    classNames={{
                      label: "login-field-label",
                      input: "login-input",
                    }}
                  />

                  {error && (
                    <p className="login-error" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="login-submit"
                    disabled={submitting}
                  >
                    <IconKey size={16} stroke={1.5} aria-hidden="true" />
                    <span>{submitting ? t("Guardando…") : t("Guardar contraseña")}</span>
                  </button>
                </form>
              ) : user ? (
                <>
                  <div className="login-session-box">
                    <span className="login-session-label">
                      <T>Sesión iniciada como</T>
                    </span>
                    <span className="login-session-email">{user.email}</span>
                  </div>

                  <div className="login-actions">
                    <button
                      type="button"
                      className="login-submit"
                      style={{ width: "auto" }}
                      onClick={goToTarget}
                    >
                      <span>
                        {goingToPrinter ? t("Ir a PrintBridge") : t("Continuar")}
                      </span>
                      <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="login-secondary"
                      onClick={handleLogout}
                    >
                      <IconLogout size={16} stroke={1.5} aria-hidden="true" />
                      <span>{t("Cerrar sesión")}</span>
                    </button>
                  </div>
                </>
              ) : showResetForm ? (
                <form className="login-form" onSubmit={handleResetRequest} noValidate>
                  <TextInput
                    label={t("Correo electrónico")}
                    placeholder="socio@coredumped.es"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.currentTarget.value)}
                    classNames={{
                      label: "login-field-label",
                      input: "login-input",
                    }}
                  />

                  {info && <p className="login-notice">{info}</p>}
                  {error && (
                    <p className="login-error" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="login-submit"
                    disabled={submitting || !isConfigured || resetRequested}
                  >
                    <IconMail size={16} stroke={1.5} aria-hidden="true" />
                    <span>{submitting ? t("Enviando…") : t("Enviar enlace de recuperación")}</span>
                  </button>

                  <button
                    type="button"
                    className="login-text-btn"
                    onClick={() => {
                      setShowResetForm(false);
                      setResetRequested(false);
                      setError("");
                      setInfo("");
                    }}
                  >
                    {t("Volver al inicio de sesión")}
                  </button>
                </form>
              ) : (
                <form className="login-form" onSubmit={handleSubmit} noValidate>
                  <TextInput
                    label={t("Correo electrónico")}
                    placeholder="socio@coredumped.es"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.currentTarget.value)}
                    classNames={{
                      label: "login-field-label",
                      input: "login-input",
                    }}
                  />

                  <PasswordInput
                    label={t("Contraseña")}
                    placeholder="••••••••••••"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.currentTarget.value)}
                    classNames={{
                      label: "login-field-label",
                      input: "login-input",
                    }}
                  />

                  {error && (
                    <p className="login-error" role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="login-submit"
                    disabled={submitting || !isConfigured}
                  >
                    <IconLogin size={16} stroke={1.5} aria-hidden="true" />
                    <span>{submitting ? t("Entrando…") : t("Iniciar sesión")}</span>
                  </button>

                  <button
                    type="button"
                    className="login-text-btn"
                    onClick={() => {
                      setShowResetForm(true);
                      setError("");
                      setInfo("");
                    }}
                  >
                    {t("¿Has olvidado tu contraseña?")}
                  </button>

                  <p className="login-meta">
                    <T>
                      El registro público está cerrado. Si necesitas una cuenta, contacta con la junta.
                    </T>
                  </p>
                </form>
              )}
            </div>
          </Window>
        </div>
      </Container>
    </section>
  );
}
