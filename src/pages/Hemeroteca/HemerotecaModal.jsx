import { useEffect, useState } from "react";
import { Carousel } from "@mantine/carousel";
import { Badge, Button, Group, Modal, Text } from "@mantine/core";
import {
  IconCalendar,
  IconCheck,
  IconCopy,
  IconExternalLink,
  IconX,
} from "@tabler/icons-react";

import Window from "../../components/ui/Window";
import { useLang } from "../../i18n/lang";
import {
  formatDateOnlyLocale,
  getLocalizedField,
  getPublicMediaUrl,
  isSafeHttpUrl,
} from "../../utils/contentHelpers";

export default function HemerotecaModal({ post, opened, onClose }) {
  const { lang, t } = useLang();
  const [embla, setEmbla] = useState(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setActiveSlide(0);
    if (embla) {
      embla.scrollTo(0, true);
    }
  }, [post?.id, embla]);

  if (!post) return null;

  const photos = post.photos || [];
  const title = getLocalizedField(post, "title", lang);
  const description = getLocalizedField(post, "description", lang);
  const resultsLabel = getLocalizedField(post, "results_label", lang);
  const displayDate = post.event_date || post.published_at;
  const activePhoto = photos[activeSlide] || photos[0] || null;

  const handleSelectThumb = (index) => {
    setActiveSlide(index);
    embla?.scrollTo(index);
  };

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/hemeroteca/${post.slug}`;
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
      size="xl"
      centered
      withCloseButton={false}
      padding={0}
      radius="md"
      overlayProps={{ color: "#000", backgroundOpacity: 0.78, blur: 2 }}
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
        title={`hemeroteca/${post.slug}`}
        className="content-modal-window"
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
        <div className="content-modal-scroll">
          {photos.length > 0 && (
            <>
              <div className="hemeroteca-modal-stage">
                {photos.length > 1 && (
                  <span className="hemeroteca-carousel-counter">
                    {activeSlide + 1} / {photos.length}
                  </span>
                )}

                <Carousel
                  getEmblaApi={setEmbla}
                  withControls={photos.length > 1}
                  withIndicators={photos.length > 1}
                  loop={false}
                  onSlideChange={setActiveSlide}
                  classNames={{
                    control: "hemeroteca-carousel-control",
                    indicator: "hemeroteca-carousel-indicator",
                  }}
                >
                  {photos.map((photo, index) => {
                    const fullUrl = getPublicMediaUrl(
                      "hemeroteca-media",
                      photo.storage_path,
                      { width: 1600, quality: 86 }
                    );
                    return (
                      <Carousel.Slide key={photo.id || index}>
                        <div className="hemeroteca-modal-slide">
                          <img
                            src={fullUrl}
                            alt={photo.alt_text || title}
                            width={photo.width || undefined}
                            height={photo.height || undefined}
                          />
                        </div>
                      </Carousel.Slide>
                    );
                  })}
                </Carousel>
              </div>

              {photos.length > 1 && (
                <div className="hemeroteca-modal-thumbs" role="tablist" aria-label={t("Miniaturas del álbum")}>
                  {photos.map((photo, index) => {
                    const thumbUrl = getPublicMediaUrl(
                      "hemeroteca-media",
                      photo.storage_path,
                      { width: 240, quality: 75 }
                    );
                    return (
                      <button
                        key={photo.id || index}
                        type="button"
                        role="tab"
                        aria-selected={activeSlide === index}
                        className={`hemeroteca-modal-thumb${activeSlide === index ? " is-active" : ""}`}
                        onClick={() => handleSelectThumb(index)}
                        aria-label={`${t("Foto")} ${index + 1}`}
                      >
                        <img src={thumbUrl} alt={photo.alt_text || ""} loading="lazy" />
                      </button>
                    );
                  })}
                </div>
              )}

              {activePhoto?.caption && (
                <div className="hemeroteca-modal-caption">{activePhoto.caption}</div>
              )}
            </>
          )}

          <div>
            <Group gap="xs" mb="xs" wrap="wrap">
              <Badge
                color="green"
                variant="light"
                size="sm"
                leftSection={<IconCalendar size={12} />}
              >
                {formatDateOnlyLocale(displayDate, lang)}
              </Badge>
              <Text size="xs" c="dimmed" ff="monospace">
                {photos.length} {photos.length === 1 ? t("foto") : t("fotos")}
              </Text>
            </Group>
            <h2 className="post-modal-title">{title}</h2>
          </div>

          {description && <p className="hemeroteca-modal-desc">{description}</p>}

          {post.results_url && isSafeHttpUrl(post.results_url) && (
            <div>
              <a
                href={post.results_url}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-ext-link"
              >
                <IconExternalLink size={14} aria-hidden="true" />
                <span>{resultsLabel || t("Ver resultados")}</span>
              </a>
            </div>
          )}

          <div className="post-modal-actions">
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
          </div>
        </div>
      </Window>
    </Modal>
  );
}
