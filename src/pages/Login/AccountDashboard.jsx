import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconCalendarEvent,
  IconCheck,
  IconMapPin,
  IconPhoto,
  IconRefresh,
  IconSchool,
  IconShoppingBag,
  IconUserMinus,
  IconX,
} from "@tabler/icons-react";

import Window from "../../components/ui/Window";
import { useLang } from "../../i18n/lang";
import {
  encodeSlug,
  formatDateTimeLocale,
  formatPriceEur,
  getLocalizedField,
  getPublicMediaUrl,
} from "../../utils/contentHelpers";
import {
  cancelMyStoreReservation,
  fetchMyAccountRegistrations,
  fetchMyStoreReservations,
  unregisterFromActivity,
} from "../../utils/services/publicContent";

function reservationStatusMeta(status, t) {
  if (status === "delivered") {
    return { color: "green", label: t("Entregada") };
  }
  if (status === "cancelled") {
    return { color: "red", label: t("Cancelada") };
  }
  return { color: "yellow", label: t("Pendiente de recogida") };
}

export default function AccountDashboard({ user }) {
  const { lang, t } = useLang();

  const [activeTab, setActiveTab] = useState("registrations");
  const [registrations, setRegistrations] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [cancelReservationTarget, setCancelReservationTarget] = useState(null);
  const [cancellingReservation, setCancellingReservation] = useState(false);

  const loadAccountData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError("");
    try {
      const [regs, resvs] = await Promise.all([
        fetchMyAccountRegistrations(user.id),
        fetchMyStoreReservations(user.id),
      ]);
      setRegistrations(regs);
      setReservations(resvs);
    } catch (err) {
      setError(
        err.message || t("No se pudo cargar tu actividad reciente.")
      );
    } finally {
      setLoading(false);
    }
  }, [t, user?.id]);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const handleConfirmUnregister = async () => {
    if (!cancelTarget || !user?.id) return;
    setCancelling(true);
    setError("");
    setNotice("");
    try {
      await unregisterFromActivity(cancelTarget.activity_id, user.id);
      setRegistrations((prev) =>
        prev.filter((item) => item.id !== cancelTarget.id)
      );
      setNotice(
        t("Has cancelado tu inscripción y la plaza ha quedado libre.")
      );
      setCancelTarget(null);
    } catch (err) {
      setError(err.message || t("No se pudo cancelar la inscripción."));
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmCancelReservation = async () => {
    if (!cancelReservationTarget) return;
    setCancellingReservation(true);
    setError("");
    setNotice("");
    try {
      await cancelMyStoreReservation(cancelReservationTarget.id);
      const nowIso = new Date().toISOString();
      setReservations((prev) =>
        prev.map((item) =>
          item.id === cancelReservationTarget.id
            ? { ...item, status: "cancelled", resolved_at: nowIso }
            : item
        )
      );
      setNotice(
        t("Has cancelado tu reserva y las unidades vuelven a estar disponibles.")
      );
      setCancelReservationTarget(null);
    } catch (err) {
      setError(err.message || t("No se pudo cancelar la reserva."));
    } finally {
      setCancellingReservation(false);
    }
  };

  return (
    <Window title="cuenta@coredumped.es">
      <div className="account-panel-body">
        <div className="account-panel-header">
          <div
            className="content-view-tabs"
            role="tablist"
            aria-label={t("Actividad de la cuenta")}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "registrations"}
              className={`content-view-tab${activeTab === "registrations" ? " is-active" : ""}`}
              onClick={() => setActiveTab("registrations")}
            >
              <IconSchool size={15} stroke={1.7} aria-hidden="true" />
              <span>{t("Mis inscripciones")}</span>
              <span className="content-view-tab-count">
                ({registrations.length})
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "reservations"}
              className={`content-view-tab${activeTab === "reservations" ? " is-active" : ""}`}
              onClick={() => setActiveTab("reservations")}
            >
              <IconShoppingBag size={15} stroke={1.7} aria-hidden="true" />
              <span>{t("Mis reservas")}</span>
              <span className="content-view-tab-count">
                ({reservations.length})
              </span>
            </button>
          </div>

          <ActionIcon
            variant="subtle"
            color="gray"
            onClick={loadAccountData}
            disabled={loading}
            aria-label={t("Recargar")}
          >
            <IconRefresh size={16} />
          </ActionIcon>
        </div>

        {error && (
          <Alert
            color="red"
            variant="light"
            icon={<IconAlertCircle size={16} />}
          >
            {error}
          </Alert>
        )}

        {notice && (
          <Alert color="green" variant="light" icon={<IconCheck size={16} />}>
            {notice}
          </Alert>
        )}

        {loading ? (
          <Group justify="center" py="lg">
            <Loader size="sm" color="green" />
          </Group>
        ) : activeTab === "registrations" ? (
          registrations.length === 0 ? (
            <div className="account-empty-box">
              <Text size="sm" c="dimmed">
                {t("Todavía no estás inscrito en ninguna actividad.")}
              </Text>
              <Group gap="xs" wrap="wrap">
                <Button
                  component={Link}
                  to="/academies"
                  size="xs"
                  color="green"
                  variant="light"
                >
                  {t("Explorar Academies")}
                </Button>
                <Button
                  component={Link}
                  to="/blog"
                  size="xs"
                  variant="default"
                >
                  {t("Ver Blog")}
                </Button>
              </Group>
            </div>
          ) : (
            <div className="account-items-list">
              {registrations.map((reg) => {
                const post = reg.post;
                const activity = reg.activity;
                const isAcademy = post?.category === "academy";
                const basePath = isAcademy ? "academies" : "blog";
                const title = post
                  ? getLocalizedField(post, "title", lang)
                  : t("Actividad");
                const thumbUrl = post?.image_path
                  ? getPublicMediaUrl("blog-media", post.image_path, {
                      width: 240,
                      quality: 80,
                    })
                  : null;

                return (
                  <div key={reg.id} className="account-item-card">
                    <div className="account-item-thumb">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={post?.image_alt || title}
                        />
                      ) : (
                        <IconPhoto size={20} stroke={1.5} />
                      )}
                    </div>

                    <div className="account-item-main">
                      <Group gap="xs" wrap="wrap">
                        <Badge
                          size="xs"
                          color={isAcademy ? "green" : "teal"}
                          variant="light"
                        >
                          {isAcademy ? t("Academies") : t("Blog")}
                        </Badge>
                        {post?.slug ? (
                          <Link
                            to={`/${basePath}/${encodeSlug(post.slug)}`}
                            className="account-item-link"
                          >
                            {title}
                          </Link>
                        ) : (
                          <Text fw={700} size="sm">
                            {title}
                          </Text>
                        )}
                      </Group>

                      <Group gap="md" wrap="wrap" mt={2}>
                        {activity?.starts_at && (
                          <span className="account-item-meta">
                            <IconCalendarEvent size={13} stroke={1.7} aria-hidden="true" />
                            <span>
                              {formatDateTimeLocale(activity.starts_at, lang)}
                            </span>
                          </span>
                        )}
                        {activity?.location && (
                          <span className="account-item-meta">
                            <IconMapPin size={13} stroke={1.7} aria-hidden="true" />
                            <span>{activity.location}</span>
                          </span>
                        )}
                      </Group>

                      <Text size="xs" c="dimmed" ff="monospace">
                        {t("Inscrito el")}:{" "}
                        {formatDateTimeLocale(reg.registered_at, lang)}
                      </Text>
                    </div>

                    <div className="account-item-aside">
                      <Badge color="green" variant="light" size="sm">
                        {t("Confirmada")}
                      </Badge>
                      <Button
                        size="compact-xs"
                        color="red"
                        variant="subtle"
                        leftSection={<IconUserMinus size={13} />}
                        onClick={() => setCancelTarget(reg)}
                      >
                        {t("Cancelar inscripción")}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : reservations.length === 0 ? (
          <div className="account-empty-box">
            <Text size="sm" c="dimmed">
              {t("Todavía no has realizado ninguna reserva en la Tienda.")}
            </Text>
            <Button
              component={Link}
              to="/tienda"
              size="xs"
              color="green"
              variant="light"
            >
              {t("Explorar Tienda")}
            </Button>
          </div>
        ) : (
          <div className="account-items-list">
            {reservations.map((res) => {
              const statusMeta = reservationStatusMeta(res.status, t);
              const productName = res.product
                ? getLocalizedField(res.product, "name", lang)
                : t("Producto");
              const thumbUrl = res.product?.image_path
                ? getPublicMediaUrl("store-media", res.product.image_path, {
                    width: 240,
                    quality: 80,
                  })
                : null;
              const totalCents =
                Number(res.unit_price_cents || 0) * Number(res.quantity || 1);

              return (
                <div key={res.id} className="account-item-card">
                  <div className="account-item-thumb">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={res.product?.image_alt || productName}
                      />
                    ) : (
                      <IconPhoto size={20} stroke={1.5} />
                    )}
                  </div>

                  <div className="account-item-main">
                    <Group gap="xs" wrap="wrap">
                      {res.product?.slug ? (
                        <Link
                          to={`/tienda/${encodeSlug(res.product.slug)}`}
                          className="account-item-link"
                        >
                          {productName}
                        </Link>
                      ) : (
                        <Text fw={700} size="sm">
                          {productName}
                        </Text>
                      )}
                      {res.variant?.label && (
                        <Badge size="xs" variant="outline" color="gray" ff="monospace">
                          {res.variant.label}
                        </Badge>
                      )}
                      <Badge size="xs" variant="light" color="gray" ff="monospace">
                        x{res.quantity}
                      </Badge>
                    </Group>

                    <Text size="xs" c="dimmed" ff="monospace">
                      {formatDateTimeLocale(res.created_at, lang)}
                    </Text>

                    {res.notes && (
                      <Text size="xs" c="dimmed" fs="italic">
                        {res.notes}
                      </Text>
                    )}
                  </div>

                  <div className="account-item-aside">
                    <Badge color={statusMeta.color} variant="light" size="sm">
                      {statusMeta.label}
                    </Badge>
                    <Text fw={700} size="sm" c="green" ff="monospace">
                      {formatPriceEur(totalCents, lang)}
                    </Text>
                    {res.status === "pending" && (
                      <Button
                        size="compact-xs"
                        color="red"
                        variant="subtle"
                        leftSection={<IconX size={13} />}
                        onClick={() => setCancelReservationTarget(res)}
                      >
                        {t("Cancelar reserva")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        opened={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        title={t("Cancelar inscripción")}
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {t("¿Seguro que quieres cancelar tu plaza en")}{" "}
            <strong>
              {cancelTarget?.post
                ? getLocalizedField(cancelTarget.post, "title", lang)
                : t("esta actividad")}
            </strong>
            ?
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              disabled={cancelling}
              onClick={() => setCancelTarget(null)}
            >
              {t("Mantener plaza")}
            </Button>
            <Button
              color="red"
              loading={cancelling}
              onClick={handleConfirmUnregister}
            >
              {t("Cancelar inscripción")}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={Boolean(cancelReservationTarget)}
        onClose={() => !cancellingReservation && setCancelReservationTarget(null)}
        title={t("Cancelar reserva")}
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {t("¿Seguro que quieres cancelar tu reserva de")}{" "}
            <strong>
              {cancelReservationTarget?.product
                ? getLocalizedField(cancelReservationTarget.product, "name", lang)
                : t("este producto")}
            </strong>
            {cancelReservationTarget?.variant?.label
              ? ` (${cancelReservationTarget.variant.label} × ${cancelReservationTarget.quantity})`
              : ""}
            ?{" "}
            {t("Las unidades volverán a estar disponibles en la Tienda.")}
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              disabled={cancellingReservation}
              onClick={() => setCancelReservationTarget(null)}
            >
              {t("Mantener reserva")}
            </Button>
            <Button
              color="red"
              loading={cancellingReservation}
              onClick={handleConfirmCancelReservation}
            >
              {t("Cancelar reserva")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Window>
  );
}
