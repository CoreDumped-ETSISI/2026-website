import { useRef, useState } from "react";
import { Carousel } from "@mantine/carousel";
import { Badge, Button, Group } from "@mantine/core";
import {
  IconArrowsMaximize,
  IconCalendar,
  IconExternalLink,
  IconPhoto,
} from "@tabler/icons-react";

import { SkeletonImage } from "../../common/Loading/Loading";
import { useLang } from "../../i18n/lang";
import {
  formatDateOnlyLocale,
  getLocalizedField,
  getPublicMediaUrl,
  isSafeHttpUrl,
} from "../../utils/contentHelpers";
import { useCarouselControls } from "./useCarouselControls";

export default function HemerotecaCard({ post, onOpen, modalOpen = false }) {
  const { lang, t } = useLang();
  const [embla, setEmbla] = useState(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const stageRef = useRef(null);

  const photos = post.photos || [];
  const title = getLocalizedField(post, "title", lang);
  const description = getLocalizedField(post, "description", lang);
  const resultsLabel = getLocalizedField(post, "results_label", lang);
  const displayDate = post.event_date || post.published_at;
  const activePhoto = photos[activeSlide] || photos[0] || null;

  const { handleKeyDown } = useCarouselControls({
    embla,
    count: photos.length,
    stageRef,
    listenGlobalKeys: isHovered && !modalOpen,
  });

  return (
    <article
      className="hemeroteca-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="hemeroteca-card-header">
        <span className="hemeroteca-card-date">
          <IconCalendar size={14} stroke={1.7} aria-hidden="true" />
          <span>{formatDateOnlyLocale(displayDate, lang)}</span>
        </span>
        <Badge size="xs" variant="light" color="gray" ff="monospace">
          {photos.length} {photos.length === 1 ? t("foto") : t("fotos")}
        </Badge>
      </div>

      <div
        ref={stageRef}
        className="hemeroteca-carousel-shell"
        tabIndex={photos.length > 1 ? 0 : undefined}
        onKeyDown={handleKeyDown}
        aria-label={photos.length > 1 ? `${title} (${t("Usa las flechas izquierda y derecha para cambiar de foto")})` : title}
      >
        {photos.length > 1 && (
          <span className="hemeroteca-carousel-counter" aria-live="polite">
            {activeSlide + 1} / {photos.length}
          </span>
        )}

        {photos.length > 0 ? (
          <Carousel
            getEmblaApi={setEmbla}
            withIndicators={photos.length > 1}
            withControls={photos.length > 1}
            loop={false}
            height="100%"
            onSlideChange={setActiveSlide}
            classNames={{
              control: "hemeroteca-carousel-control",
              indicator: "hemeroteca-carousel-indicator",
            }}
            style={{ height: "100%" }}
          >
            {photos.map((photo, index) => {
              const imgUrl = getPublicMediaUrl("hemeroteca-media", photo.storage_path, {
                width: 900,
                quality: 82,
              });
              return (
                <Carousel.Slide key={photo.id || index}>
                  <div
                    className="hemeroteca-slide-frame"
                    role="button"
                    tabIndex={0}
                    aria-label={title}
                    onClick={() => onOpen?.(post)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        handleKeyDown(e);
                        return;
                      }
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpen?.(post);
                      }
                    }}
                  >
                    <SkeletonImage
                      src={imgUrl}
                      alt={photo.alt_text || title}
                      width="100%"
                      height="100%"
                      fit="cover"
                      loading="lazy"
                    />
                  </div>
                </Carousel.Slide>
              );
            })}
          </Carousel>
        ) : (
          <div className="post-card-cover-placeholder" style={{ height: "100%" }}>
            <IconPhoto size={32} stroke={1.4} />
          </div>
        )}
      </div>

      {activePhoto?.caption && (
        <div className="hemeroteca-caption-bar">{activePhoto.caption}</div>
      )}

      <div className="hemeroteca-card-body">
        <h3 className="hemeroteca-card-title">{title}</h3>

        {description && <p className="hemeroteca-card-desc">{description}</p>}

        <div className="hemeroteca-card-footer">
          <Group gap="xs" wrap="wrap">
            {post.results_url && isSafeHttpUrl(post.results_url) && (
              <a
                href={post.results_url}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-ext-link"
              >
                <IconExternalLink size={13} aria-hidden="true" />
                <span>{resultsLabel || t("Ver resultados")}</span>
              </a>
            )}
          </Group>

          <Button
            size="xs"
            variant="light"
            color="green"
            leftSection={<IconArrowsMaximize size={14} />}
            onClick={() => onOpen?.(post)}
          >
            {t("Ver álbum completo")}
          </Button>
        </div>
      </div>
    </article>
  );
}
