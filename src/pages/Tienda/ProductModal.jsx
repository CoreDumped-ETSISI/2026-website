import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Badge,
  Button,
  Group,
  Modal,
  NumberInput,
  Stack,
  Text,
  Textarea,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconCheck,
  IconCopy,
  IconLogin,
  IconPhoto,
  IconShoppingBagCheck,
  IconX,
} from "@tabler/icons-react";

import Window from "../../components/ui/Window";
import { SkeletonImage } from "../../common/Loading/Loading";
import { useLang } from "../../i18n/lang";
import {
  encodeSlug,
  formatPriceEur,
  getLocalizedField,
  getPublicMediaUrl,
} from "../../utils/contentHelpers";

export default function ProductModal({
  product,
  opened,
  onClose,
  user,
  submitting = false,
  actionError = "",
  actionNotice = "",
  onReserve,
}) {
  const { lang, t } = useLang();
  const variants = product?.variants || [];

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!product) return;
    const firstAvailable =
      (product.variants || []).find((v) => Number(v.stock || 0) > 0) ||
      product.variants?.[0] ||
      null;
    setSelectedVariantId(firstAvailable?.id || null);
    setQuantity(1);
    setNotes("");
    setZoomOpen(false);
  }, [product?.id]);

  if (!product) return null;

  const selectedVariant =
    variants.find((v) => v.id === selectedVariantId) ||
    variants.find((v) => Number(v.stock || 0) > 0) ||
    variants[0] ||
    null;

  const variantStock = Number(selectedVariant?.stock || 0);
  const maxQty = Math.max(1, Math.min(20, variantStock));
  const safeQuantity = Math.min(Math.max(1, Number(quantity || 1)), maxQty);
  const totalStock = variants.reduce((acc, v) => acc + Number(v.stock || 0), 0);

  const name = getLocalizedField(product, "name", lang);
  const description = getLocalizedField(product, "description", lang);
  const previewUrl = getPublicMediaUrl("store-media", product.image_path, {
    width: 1100,
    quality: 85,
  });
  const fullUrl = getPublicMediaUrl("store-media", product.image_path);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!selectedVariant || variantStock <= 0) return;
    onReserve?.({
      productId: product.id,
      variantId: selectedVariant.id,
      quantity: safeQuantity,
      notes,
    });
  };

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/tienda/${encodeSlug(product.slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <Modal
        opened={opened}
        onClose={onClose}
        size="xl"
        centered
        withCloseButton={false}
        padding={0}
        radius="md"
        overlayProps={{ color: "#000", backgroundOpacity: 0.75, blur: 2 }}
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
          title={`tienda/${product.slug}`}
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
            <div className="tienda-modal-layout">
              <div
                className={`tienda-modal-media${previewUrl ? " tienda-modal-media--clickable" : ""}`}
                onClick={() => previewUrl && setZoomOpen(true)}
                role={previewUrl ? "button" : undefined}
                tabIndex={previewUrl ? 0 : undefined}
                aria-label={previewUrl ? t("Ampliar imagen") : undefined}
                onKeyDown={(e) => {
                  if (previewUrl && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    setZoomOpen(true);
                  }
                }}
              >
                {previewUrl ? (
                  <SkeletonImage
                    src={previewUrl}
                    alt={product.image_alt || name}
                    width="100%"
                    height="100%"
                    fit="cover"
                  />
                ) : (
                  <div className="tienda-card-placeholder">
                    <IconPhoto size={34} stroke={1.4} />
                    <span>{t("Sin imagen")}</span>
                  </div>
                )}
              </div>

              <Stack gap="md">
                <div>
                  <Group justify="space-between" align="flex-start" gap="sm" wrap="wrap">
                    <h2 className="post-modal-title">{name}</h2>
                    <span className="tienda-modal-price">
                      {formatPriceEur(product.price_cents, lang)}
                    </span>
                  </Group>
                  {description && (
                    <Text size="sm" c="dimmed" mt="xs" style={{ whiteSpace: "pre-line" }}>
                      {description}
                    </Text>
                  )}
                </div>

                <form onSubmit={handleSubmit}>
                  <Stack gap="sm">
                    <div>
                      <Text size="xs" fw={700} tt="uppercase" ff="monospace" c="dimmed" mb={6}>
                        {t("Talla / variante")}
                      </Text>
                      <div className="tienda-variant-selector" role="radiogroup" aria-label={t("Seleccionar talla")}>
                        {variants.map((variant) => {
                          const empty = Number(variant.stock || 0) <= 0;
                          const selected = selectedVariant?.id === variant.id;
                          return (
                            <button
                              key={variant.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              disabled={empty}
                              className={`tienda-variant-btn${selected ? " is-selected" : ""}`}
                              onClick={() => {
                                setSelectedVariantId(variant.id);
                                setQuantity(1);
                              }}
                            >
                              <span>{variant.label}</span>
                              {empty ? (
                                <Badge size="xs" color="gray" variant="outline">
                                  {t("Agotado")}
                                </Badge>
                              ) : (
                                <Text component="span" size="xs" c="dimmed">
                                  ({variant.stock})
                                </Text>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedVariant && variantStock > 0 && (
                      <>
                        <Group align="flex-end" gap="md">
                          <NumberInput
                            label={t("Cantidad")}
                            min={1}
                            max={maxQty}
                            allowDecimal={false}
                            value={safeQuantity}
                            onChange={(val) => setQuantity(Number(val) || 1)}
                            style={{ width: 130 }}
                          />
                          <Text size="xs" c="dimmed" pb={8} ff="monospace">
                            {t("Stock disponible")}: {variantStock}
                          </Text>
                        </Group>

                        <Textarea
                          label={t("Notas de recogida (opcional)")}
                          placeholder={t("Ej.: Paso a recogerlo el jueves por la tarde al local")}
                          maxLength={500}
                          minRows={2}
                          autosize
                          maxRows={4}
                          value={notes}
                          onChange={(e) => setNotes(e.currentTarget.value)}
                        />

                        <div className="tienda-reserve-summary">
                          <Text size="sm" c="dimmed">
                            {t("Total a abonar al recoger")}
                          </Text>
                          <Text size="lg" fw={700} c="green" ff="monospace">
                            {formatPriceEur(product.price_cents * safeQuantity, lang)}
                          </Text>
                        </div>
                      </>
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

                    {totalStock <= 0 ? (
                      <Alert color="gray" variant="light">
                        {t("Actualmente no queda stock disponible para este producto.")}
                      </Alert>
                    ) : !user ? (
                      <Button
                        component={Link}
                        to={`/login?redirect=${encodeURIComponent(`/tienda/${encodeSlug(product.slug)}`)}`}
                        color="green"
                        leftSection={<IconLogin size={16} />}
                      >
                        {t("Inicia sesión para reservar")}
                      </Button>
                    ) : (
                      <Button
                        type="submit"
                        color="green"
                        loading={submitting}
                        disabled={!selectedVariant || variantStock <= 0}
                        leftSection={<IconShoppingBagCheck size={16} />}
                      >
                        {t("Confirmar reserva")}
                      </Button>
                    )}
                  </Stack>
                </form>
              </Stack>
            </div>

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

      <Modal
        opened={zoomOpen && Boolean(fullUrl)}
        onClose={() => setZoomOpen(false)}
        size="auto"
        centered
        withCloseButton={false}
        padding={0}
        radius="md"
        overlayProps={{ color: "#000", backgroundOpacity: 0.84, blur: 2 }}
        styles={{
          content: { background: "transparent", boxShadow: "none", overflow: "visible" },
          body: { padding: 0, display: "flex" },
        }}
      >
        {fullUrl && (
          <img
            src={fullUrl}
            alt={product.image_alt || name}
            onClick={() => setZoomOpen(false)}
            style={{
              display: "block",
              maxWidth: "90dvw",
              maxHeight: "88dvh",
              borderRadius: "10px",
              cursor: "zoom-out",
            }}
          />
        )}
      </Modal>
    </>
  );
}
