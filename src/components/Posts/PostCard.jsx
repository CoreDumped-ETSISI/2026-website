import { Group, Text } from "@mantine/core";
import {
  IconArrowRight,
  IconCalendarEvent,
  IconCheck,
  IconMapPin,
  IconPhoto,
  IconPin,
  IconUsers,
} from "@tabler/icons-react";

import { SkeletonImage } from "../../common/Loading/Loading";
import SafeMarkdown from "../ui/SafeMarkdown";
import { useLang } from "../../i18n/lang";
import {
  formatDateOnlyLocale,
  formatDateTimeLocale,
  getLocalizedField,
  getPublicMediaUrl,
} from "../../utils/contentHelpers";

function getSeatBadgeState(activity, seatInfo, t) {
  if (!activity) return null;
  if (!activity.registration_enabled) {
    return {
      variant: "closed",
      text: t("Inscripciones cerradas"),
    };
  }

  const max = seatInfo?.max_participants ?? activity.max_participants;
  const remaining = seatInfo?.remaining_seats;

  if (typeof remaining === "number" && typeof max === "number") {
    if (remaining <= 0) {
      return {
        variant: "full",
        text: `${t("Aforo completo")} (0 / ${max})`,
      };
    }
    if (remaining <= 3) {
      return {
        variant: "low",
        text: `${remaining} / ${max} ${t("plazas disponibles")}`,
      };
    }
    return {
      variant: "available",
      text: `${remaining} / ${max} ${t("plazas disponibles")}`,
    };
  }

  if (typeof max === "number") {
    return {
      variant: "available",
      text: `${max} ${t("plazas")}`,
    };
  }

  return {
    variant: "available",
    text: t("Inscripción abierta"),
  };
}

export default function PostCard({
  post,
  activeTags = [],
  isRegistered = false,
  onOpen,
}) {
  const { lang, t } = useLang();

  const title = getLocalizedField(post, "title", lang);
  const subtitle = getLocalizedField(post, "subtitle", lang);
  const body = getLocalizedField(post, "body", lang);
  const coverUrl = getPublicMediaUrl("blog-media", post.image_path, {
    width: 800,
    quality: 82,
  });

  const activity = post.activity;
  const seatBadge = getSeatBadgeState(activity, post.seatInfo, t);

  const handleKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen?.(post);
    }
  };

  return (
    <article
      className="post-card"
      role="button"
      tabIndex={0}
      onClick={() => onOpen?.(post)}
      onKeyDown={handleKeyDown}
      aria-label={title}
    >
      <div className="post-card-cover-wrap">
        {coverUrl ? (
          <SkeletonImage
            src={coverUrl}
            alt={post.image_alt || title}
            height="100%"
            width="100%"
            fit="cover"
            loading="lazy"
          />
        ) : (
          <div className="post-card-cover-placeholder" aria-hidden="true">
            <IconPhoto size={28} stroke={1.4} />
          </div>
        )}

        {(post.is_pinned || isRegistered) && (
          <div className="post-card-cover-badges">
            <div>
              {post.is_pinned && (
                <span className="post-card-pill post-card-pill--pinned">
                  <IconPin size={12} stroke={2} aria-hidden="true" />
                  <span>{t("Fijado")}</span>
                </span>
              )}
            </div>
            <div>
              {isRegistered && (
                <span className="post-card-pill post-card-pill--registered">
                  <IconCheck size={12} stroke={2.4} aria-hidden="true" />
                  <span>{t("Inscrito")}</span>
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="post-card-body">
        <div className="post-card-meta-line">
          <span>{formatDateOnlyLocale(post.published_at, lang)}</span>
          {post.author?.display_name && (
            <>
              <span aria-hidden="true">·</span>
              <span>{post.author.display_name}</span>
            </>
          )}
        </div>

        <h3 className="post-card-title">{title}</h3>
        {subtitle && <p className="post-card-subtitle">{subtitle}</p>}

        <SafeMarkdown content={body} clamp />

        {activity && (
          <div className="post-card-activity-strip">
            {seatBadge && (
              <span className={`post-seats-pill post-seats-pill--${seatBadge.variant}`}>
                <IconUsers size={13} stroke={1.8} aria-hidden="true" />
                <span>{seatBadge.text}</span>
              </span>
            )}
            {activity.starts_at && (
              <div className="post-card-activity-row">
                <IconCalendarEvent size={14} stroke={1.7} aria-hidden="true" />
                <span>{formatDateTimeLocale(activity.starts_at, lang)}</span>
              </div>
            )}
            {activity.location && (
              <div className="post-card-activity-row">
                <IconMapPin size={14} stroke={1.7} aria-hidden="true" />
                <span>{activity.location}</span>
              </div>
            )}
          </div>
        )}

        {Array.isArray(post.tags) && post.tags.length > 0 && (
          <Group gap={6} mt={2}>
            {post.tags.slice(0, 4).map((tag) => {
              const isMatched = activeTags.includes(tag);
              return (
                <span
                  key={tag}
                  className={`admin-tag-chip${isMatched ? " admin-tag-chip--active" : ""}`}
                >
                  <span className="admin-tag-dot" aria-hidden="true" />
                  {tag}
                </span>
              );
            })}
            {post.tags.length > 4 && (
              <Text size="xs" c="dimmed" ff="monospace">
                +{post.tags.length - 4}
              </Text>
            )}
          </Group>
        )}

        <div className="post-card-footer">
          <span className="post-card-cta">
            <span>
              {activity?.registration_enabled
                ? t("Ver detalle e inscripción")
                : t("Leer publicación")}
            </span>
            <IconArrowRight size={15} stroke={1.8} aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
}
