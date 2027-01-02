import { useEffect, useState } from "react";
import { Badge, Container, Group, PasswordInput, TextInput } from "@mantine/core";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  IconArrowRight,
  IconKey,
  IconLogin,
  IconLogout,
  IconMail,
  IconShieldLock,
} from "@tabler/icons-react";

import TerminalTypingTitle from "../../components/Animaciones/TerminalTypingTitle";
import Window from "../../components/ui/Window";
import AccountDashboard from "./AccountDashboard";
import {
  SignInFormSkeleton,
  getDevSlowDelay,
  useDelayedLoading,
} from "../../common/Loading/Loading";
import { useAuth } from "../../context/AuthContext";
import { getSafeRedirect } from "../../utils/services/supabaseClient";
import { T, msg, usePageTitle, useT } from "../../i18n/lang";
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
    roles,
    canAccessAdminPanel,
    recoveryMode,
    authLinkError,
    isConfigured,
    signIn,
    signOut,
    updatePassword,
    requestPasswordReset,
    clearAuthLinkError,
  } = useAuth();

  const rawRedirect = searchParams.get("redirect");
  const hasExplicitRedirect = Boolean(rawRedirect);
  const redirectTarget = getSafeRedirect(rawRedirect, "/");
  const isInviteRoute = location.pathname === "/auth/callback";
  const isResetRoute = location.pathname === "/reset-password";
  const isCallbackRoute = isInviteRoute || isResetRoute;
  const showPasswordSetup = Boolean(user && !authLinkError && (recoveryMode || isCallbackRoute));
  const showAccountView = Boolean(user && !showPasswordSetup);

  usePageTitle(
    showAccountView ? msg("Mi cuenta | CoreDumped") : msg("Iniciar sesión | CoreDumped")
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetRequested, setResetRequested] = useState(false);
  const [showResetForm, setShowResetForm] = useState(() => Boolean(isResetRoute && authLinkError));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [devAuthLoading, setDevAuthLoading] = useState(() => getDevSlowDelay("auth") > 0);

  useEffect(() => {
    const devDelay = getDevSlowDelay("auth");
    if (devDelay <= 0) return;
    setDevAuthLoading(true);
    const timer = setTimeout(() => setDevAuthLoading(false), devDelay);
    return () => clearTimeout(timer);
  }, []);

  const isAuthLoading = loading || devAuthLoading;
  const { showSkeleton: showAuthSkeleton } = useDelayedLoading(isAuthLoading, 150);

  const linkErrorMessage = !authLinkError
    ? ""
    : isInviteRoute
      ? t("El enlace de invitación ha caducado o ya no es válido. Contacta con la junta para recibir uno nuevo.")
      : isResetRoute ||
          authLinkError.errorCode === "otp_expired" ||
          authLinkError.error === "access_denied"
        ? t("El enlace ha caducado o ya no es válido. Solicita uno nuevo.")
        : t("No se pudo validar el enlace de autenticación. Inténtalo de nuevo.");
  const displayError = error || linkErrorMessage;

  const goToTarget = () => {
    navigate(redirectTarget, { replace: true });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setInfo("");
    clearAuthLinkError();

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
    clearAuthLinkError();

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
    clearAuthLinkError();
    await signOut();
  };

  return (
    <section id="login-page">
      <Container size="xl" py="xl" pb={120}>
        <div className={`login-shell${showAccountView ? " login-shell--account" : ""}`}>
          <TerminalTypingTitle>
            {showPasswordSetup ? (
              <T>Establecer contraseña</T>
            ) : showAccountView ? (
              <T>Mi cuenta</T>
            ) : (
              <T>Iniciar sesión</T>
            )}
          </TerminalTypingTitle>

          <p className="lead intro">
            {showAccountView ? (
              <T>
                Gestiona tu sesión, consulta tus inscripciones a actividades y revisa tus reservas de la Tienda.
              </T>
            ) : (
              <T>
                Accede con tu cuenta de Core Dumped para usar las herramientas internas de la asociación.
              </T>
            )}
          </p>

          <div className="account-windows-stack">
            <Window title="auth@coredumped.es">
              <div className="login-window-body">
                {!isConfigured && (
                  <p className="login-error" role="alert">
                    <T>El inicio de sesión no está configurado todavía en este entorno (falta VITE_SUPABASE_ANON_KEY).</T>
                  </p>
                )}

                {isAuthLoading ? (
                  <div aria-busy="true">
                    {showAuthSkeleton && <SignInFormSkeleton />}
                    <p className="login-meta" style={showAuthSkeleton ? { marginTop: 12 } : undefined}>
                      <T>Comprobando sesión…</T>
                    </p>
                  </div>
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
                    {displayError && (
                      <p className="login-error" role="alert">
                        {displayError}
                      </p>
                    )}

                    <div className="login-session-box login-session-box--row">
                      <div className="login-session-identity">
                        <span className="login-session-label">
                          <T>Sesión iniciada como</T>
                        </span>
                        <span className="login-session-email">{user.email}</span>
                      </div>

                      {Array.isArray(roles) && roles.length > 0 && (
                        <Group gap={6} wrap="wrap">
                          {roles.map((role) => (
                            <Badge
                              key={role}
                              color={
                                role === "admin"
                                  ? "green"
                                  : role === "editor"
                                    ? "teal"
                                    : "gray"
                              }
                              variant="light"
                              size="sm"
                            >
                              {role}
                            </Badge>
                          ))}
                        </Group>
                      )}
                    </div>

                    <div className="login-actions">
                      {hasExplicitRedirect && (
                        <button
                          type="button"
                          className="login-submit"
                          style={{ width: "auto" }}
                          onClick={goToTarget}
                        >
                          <span>{t("Continuar")}</span>
                          <IconArrowRight size={16} stroke={1.5} aria-hidden="true" />
                        </button>
                      )}

                      {canAccessAdminPanel && (
                        <Link
                          to="/admin"
                          className="login-secondary"
                          style={{ textDecoration: "none" }}
                        >
                          <IconShieldLock size={16} stroke={1.5} aria-hidden="true" />
                          <span>{t("Panel de administración")}</span>
                        </Link>
                      )}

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
                    {displayError && (
                      <p className="login-error" role="alert">
                        {displayError}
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
                        clearAuthLinkError();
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

                    {displayError && (
                      <p className="login-error" role="alert">
                        {displayError}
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
                        clearAuthLinkError();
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

            {showAccountView && !isAuthLoading && (
              <AccountDashboard user={user} />
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
