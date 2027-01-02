import { useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Badge, Button, Group, Modal, Text } from "@mantine/core";
import {
  IconAlertCircle,
  IconCalendarEvent,
  IconCheck,
  IconCopy,
  IconExternalLink,
  IconLogin,
  IconMapPin,
  IconPin,
  IconUserMinus,
  IconUserPlus,
  IconUsers,
  IconX,
} from "@tabler/icons-react";

import Window from "../ui/Window";
import SafeMarkdown from "../ui/SafeMarkdown";
import { SkeletonImage } from "../../common/Loading/Loading";
import { useLang } from "../../i18n/lang";
import {
  encodeSlug,
  formatDateOnlyLocale,
  formatDateTimeLocale,
  getLocalizedField,
  getPublicMediaUrl,
  isSafeHttpUrl,
} from "../../utils/contentHelpers";

export default function PostDetailModal({
  post,
  opened,
  onClose,
  basePath,
  user,
  isRegistered = false,
  busy = false,
  actionError = "",
  actionNotice = "",
  onRegister,
  onUnregister,
}) {
  const { lang, t } = useLang();
  const [copied, setCopied] = useState(false);

  if (!post) return null;

  const title = getLocalizedField(post, "title", lang);
  const subtitle = getLocalizedField(post, "subtitle", lang);
  const body = getLocalizedField(post, "body", lang);
  const linkLabel = getLocalizedField(post, "link_label", lang);
  const coverUrl = getPublicMediaUrl("blog-media", post.image_path, {
    width: 1400,
    quality: 85,
  });

  const activity = post.activity;
  const seatInfo = post.seatInfo;
  const maxSeats = seatInfo?.max_participants ?? activity?.max_participants ?? null;
  const remainingSeats =
    typeof seatInfo?.remaining_seats === "number" ? seatInfo.remaining_seats : null;
  const registeredCount =
    typeof seatInfo?.registered_count === "number" ? seatInfo.registered_count : null;

  const occupancyPct =
    typeof maxSeats === "number" && maxSeats > 0 && typeof registeredCount === "number"
      ? Math.min(100, Math.round((registeredCount / maxSeats) * 100))
      : null;

  const isFull = remainingSeats !== null && remainingSeats <= 0;
  const isLow = remainingSeats !== null && remainingSeats > 0 && remainingSeats <= 3;
  const hasLeftColumn = Boolean(coverUrl || activity);

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/${basePath}/${encodeSlug(post.slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="auto"
      centered
      withCloseButton={false}
      padding={0}
      radius="md"
      overlayProps={{ color: "#000", backgroundOpacity: 0.74, blur: 2 }}
      transitionProps={{
        transition: "fade-up",
        duration: 180,
        timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      styles={{
        content: { background: "transparent", boxShadow: "none", overflow: "visible" },
        body: { padding: 0 },
      }}
    >
      <Window
        title={`${basePath}/${post.slug}.md`}
        className="content-modal-window content-modal-window--viewport"
        action={
          <button
            type="button"
            className="content-modal-close"
            onClick={onClose}
            aria-label={t("Cerrar")}
          >
            <IconX size={16} stroke={1.6} aria-hidden="true" />
          </button>
        }
      >
        <div
          className={`post-modal-layout${hasLeftColumn ? "" : " post-modal-layout--single"}`}
        >
          {hasLeftColumn && (
            <div className="post-modal-left">
              {coverUrl && (
                <div className="post-modal-cover">
                  <SkeletonImage
                    src={coverUrl}
                    alt={post.image_alt || title}
                    height="100%"
                    width="100%"
                    fit="cover"
                  />
                </div>
              )}

              {activity && (
                <div className="post-modal-activity-box">
                  <Group justify="space-between" gap="xs" wrap="wrap">
                    <Text fw={700} size="sm">
                      {t("Datos de la actividad")}
                    </Text>
                    <Badge
                      color={
                        !activity.registration_enabled
                          ? "gray"
                          : isFull
                            ? "red"
                            : isLow
                              ? "yellow"
                              : "green"
                      }
                      variant="light"
                    >
                      {!activity.registration_enabled
                        ? t("Inscripciones cerradas")
                        : isFull
                          ? t("Aforo completo")
                          : t("Inscripción abierta")}
                    </Badge>
                  </Group>

                  <div className="post-modal-activity-grid">
                    {activity.starts_at && (
                      <div className="post-modal-activity-meta">
                        <IconCalendarEvent size={16} stroke={1.7} aria-hidden="true" />
                        <div>
                          <span className="post-modal-activity-meta-label">
                            {t("Fecha y hora")}
                          </span>
                          <span>{formatDateTimeLocale(activity.starts_at, lang)}</span>
                        </div>
                      </div>
                    )}

                    {activity.location && (
                      <div className="post-modal-activity-meta">
                        <IconMapPin size={16} stroke={1.7} aria-hidden="true" />
                        <div>
                          <span className="post-modal-activity-meta-label">
                            {t("Ubicación")}
                          </span>
                          <span>{activity.location}</span>
                        </div>
                      </div>
                    )}

                    {maxSeats !== null && (
                      <div className="post-modal-activity-meta">
                        <IconUsers size={16} stroke={1.7} aria-hidden="true" />
                        <div>
                          <span className="post-modal-activity-meta-label">
                            {t("Plazas")}
                          </span>
                          <span>
                            {remainingSeats !== null
                              ? `${remainingSeats} / ${maxSeats} ${t("disponibles")}`
                              : `${maxSeats} ${t("plazas")}`}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {occupancyPct !== null && (
                    <div className="post-modal-seat-progress">
                      <Group justify="space-between" gap="xs">
                        <Text size="xs" c="dimmed" ff="monospace">
                          {registeredCount} / {maxSeats} {t("plazas ocupadas")}
                        </Text>
                        <Text size="xs" fw={600} c={isFull ? "red" : isLow ? "yellow" : "green"}>
                          {remainingSeats} {t("libres")}
                        </Text>
                      </Group>
                      <div className="post-modal-seat-bar" aria-hidden="true">
                        <div
                          className={`post-modal-seat-bar-fill${isFull ? " is-full" : isLow ? " is-low" : ""}`}
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {actionError && (
                    <Alert
                      color="red"
                      variant="light"
                      icon={<IconAlertCircle size={16} />}
                    >
                      {actionError}
                    </Alert>
                  )}

                  {actionNotice && (
                    <Alert color="green" variant="light" icon={<IconCheck size={16} />}>
                      {actionNotice}
                    </Alert>
                  )}

                  {activity.registration_enabled && (
                    <Group gap="sm" wrap="wrap">
                      {isRegistered ? (
                        <>
                          <Badge
                            color="green"
                            variant="light"
                            size="lg"
                            leftSection={<IconCheck size={14} />}
                          >
                            {t("Ya tienes plaza confirmada")}
                          </Badge>
                          <Button
                            size="xs"
                            color="red"
                            variant="light"
                            loading={busy}
                            leftSection={<IconUserMinus size={14} />}
                            onClick={() => onUnregister?.(activity.id)}
                          >
                            {t("Cancelar inscripción")}
                          </Button>
                        </>
                      ) : !user ? (
                        <Button
                          component={Link}
                          to={`/login?redirect=${encodeURIComponent(`/${basePath}/${encodeSlug(post.slug)}`)}`}
                          color="green"
                          leftSection={<IconLogin size={16} />}
                        >
                          {t("Inicia sesión para apuntarte")}
                        </Button>
                      ) : (
                        <Button
                          color="green"
                          loading={busy}
                          disabled={isFull}
                          leftSection={<IconUserPlus size={16} />}
                          onClick={() => onRegister?.(activity.id)}
                        >
                          {isFull ? t("Aforo completo") : t("Apuntarme a la actividad")}
                        </Button>
                      )}
                    </Group>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="post-modal-right">
            <div className="post-modal-header">
              <Group gap="xs" mb="xs" wrap="wrap">
                <Badge color="green" variant="light" size="sm">
                  {post.category === "academy" ? t("Academies") : t("Blog")}
                </Badge>
                {post.is_pinned && (
                  <Badge
                    color="teal"
                    variant="outline"
                    size="sm"
                    leftSection={<IconPin size={11} />}
                  >
                    {t("Fijado")}
                  </Badge>
                )}
                {isRegistered && (
                  <Badge
                    color="green"
                    variant="filled"
                    size="sm"
                    leftSection={<IconCheck size={11} />}
                  >
                    {t("Inscrito")}
                  </Badge>
                )}
                <Text size="xs" c="dimmed" ff="monospace">
                  {formatDateOnlyLocale(post.published_at, lang)}
                  {post.author?.display_name ? ` · ${post.author.display_name}` : ""}
                </Text>
              </Group>

              <h2 className="post-modal-title">{title}</h2>
              {subtitle && <p className="post-modal-subtitle">{subtitle}</p>}

              {Array.isArray(post.tags) && post.tags.length > 0 && (
                <Group gap={6} mt="sm">
                  {post.tags.map((tag) => (
                    <span key={tag} className="admin-tag-chip">
                      <span className="admin-tag-dot" aria-hidden="true" />
                      {tag}
                    </span>
                  ))}
                </Group>
              )}
            </div>

            <div className="post-modal-body-scroll">
              <SafeMarkdown content={body} />
            </div>

            <div className="post-modal-actions">
              <Group gap="xs" wrap="wrap">
                {post.link_url && isSafeHttpUrl(post.link_url) && (
                  <a
                    href={post.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-ext-link"
                  >
                    <IconExternalLink size={14} aria-hidden="true" />
                    <span>{linkLabel || t("Ver más")}</span>
                  </a>
                )}
              </Group>

              <Group gap="xs" wrap="wrap">
                <Button
                  size="xs"
                  variant="default"
                  leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                  onClick={handleCopyLink}
                >
                  {copied ? t("Enlace copiado") : t("Copiar enlace")}
                </Button>

                <Button size="xs" variant="subtle" color="gray" onClick={onClose}>
                  {t("Cerrar")}
                </Button>
              </Group>
            </div>
          </div>
        </div>
      </Window>
    </Modal>
  );
}
