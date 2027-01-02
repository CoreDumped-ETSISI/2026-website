import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Badge,
  Button,
  Container,
  Group,
  Modal,
  Stack,
  Switch,
  Text,
  TextInput,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconCheck,
  IconLogin,
  IconPhoto,
  IconRefresh,
  IconRotateClockwise,
  IconSearch,
  IconX,
} from "@tabler/icons-react";

import TerminalTypingTitle from "../../components/Animaciones/TerminalTypingTitle";
import Window from "../../components/ui/Window";
import Producto from "../../components/Cards/Productos/Producto";
import ProductModal from "./ProductModal";
import {
  TiendaPageSkeleton,
  useDelayedLoading,
} from "../../common/Loading/Loading";
import { useAuth } from "../../context/AuthContext";
import { T, msg, useLang, usePageTitle } from "../../i18n/lang";
import {
  encodeSlug,
  formatDateTimeLocale,
  formatPriceEur,
  getLocalizedField,
  getPublicMediaUrl,
} from "../../utils/contentHelpers";
import {
  cancelMyStoreReservation,
  createStoreReservation,
  fetchActiveStoreCatalog,
  fetchMyStoreReservations,
} from "../../utils/services/publicContent";
import "./Tienda.css";

function reservationStatusMeta(status, t) {
  if (status === "delivered") {
    return { color: "green", label: t("Entregada") };
  }
  if (status === "cancelled") {
    return { color: "red", label: t("Cancelada") };
  }
  return { color: "yellow", label: t("Pendiente de recogida") };
}

export default function Tienda() {
  const { lang, t } = useLang();
  const navigate = useNavigate();
  const { slug } = useParams();
  const { user, isConfigured } = useAuth();
  usePageTitle(msg("Tienda | CoreDumped"));

  const [products, setProducts] = useState([]);
  const [myReservations, setMyReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeView, setActiveView] = useState("catalog");
  const [search, setSearch] = useState("");
  const [onlyInStock, setOnlyInStock] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [reservationError, setReservationError] = useState("");
  const [reservationNotice, setReservationNotice] = useState("");

  const { showSkeleton } = useDelayedLoading(loading);

  const loadStore = useCallback(async () => {
    if (!isConfigured) {
      setError(t("Supabase no está configurado en este entorno."));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [catalog, reservations] = await Promise.all([
        fetchActiveStoreCatalog(),
        user?.id ? fetchMyStoreReservations(user.id).catch(() => []) : Promise.resolve([]),
      ]);
      setProducts(catalog);
      setMyReservations(reservations);
    } catch (err) {
      setError(err.message || t("No se pudo cargar el catálogo de la Tienda."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, t, user?.id]);

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  useEffect(() => {
    setActionError("");
    setActionNotice("");
  }, [slug]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const totalStock = (product.variants || []).reduce(
        (acc, v) => acc + Number(v.stock || 0),
        0
      );
      if (onlyInStock && totalStock <= 0) return false;
      if (!query) return true;

      const haystack = [
        getLocalizedField(product, "name", lang),
        getLocalizedField(product, "description", lang),
        ...(product.variants || []).map((v) => v.label),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [products, onlyInStock, search, lang]);

  const selectedProduct = useMemo(() => {
    if (!slug) return null;
    return products.find((item) => item.slug === slug) || null;
  }, [products, slug]);

  const slugNotFound = Boolean(slug && !loading && !error && !selectedProduct);
  const hasFilters = Boolean(search.trim() || onlyInStock);

  const openProductModal = (product) => {
    navigate(`/tienda/${encodeSlug(product.slug)}`, { preventScrollReset: true });
  };

  const closeProductModal = () => {
    navigate("/tienda", { preventScrollReset: true });
  };

  const handleReserve = async ({ productId, variantId, quantity, notes }) => {
    setSubmitting(true);
    setActionError("");
    setActionNotice("");
    try {
      await createStoreReservation({ variantId, quantity, notes });
      setProducts((prev) =>
        prev.map((prod) => {
          if (prod.id !== productId) return prod;
          return {
            ...prod,
            variants: (prod.variants || []).map((v) =>
              v.id === variantId
                ? { ...v, stock: Math.max(0, Number(v.stock || 0) - quantity) }
                : v
            ),
          };
        })
      );
      if (user?.id) {
        const updated = await fetchMyStoreReservations(user.id).catch(() => null);
        if (Array.isArray(updated)) {
          setMyReservations(updated);
        }
      }
      setActionNotice(
        t("Reserva confirmada. Pásate por el local de Core Dumped para recoger tu pedido.")
      );
    } catch (err) {
      setActionError(err.message || t("No se pudo completar la reserva."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmCancelReservation = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setReservationError("");
    setReservationNotice("");
    try {
      const result = await cancelMyStoreReservation(cancelTarget.id);
      const nowIso = new Date().toISOString();

      setMyReservations((prev) =>
        prev.map((item) =>
          item.id === cancelTarget.id
            ? { ...item, status: "cancelled", resolved_at: nowIso }
            : item
        )
      );

      setProducts((prev) =>
        prev.map((prod) => {
          if (prod.id !== cancelTarget.product_id) return prod;
          return {
            ...prod,
            variants: (prod.variants || []).map((v) =>
              v.id === cancelTarget.variant_id
                ? {
                    ...v,
                    stock:
                      typeof result?.variant_stock_after === "number"
                        ? result.variant_stock_after
                        : Number(v.stock || 0) + Number(cancelTarget.quantity || 0),
                  }
                : v
            ),
          };
        })
      );

      setReservationNotice(
        t("Has cancelado tu reserva y las unidades vuelven a estar disponibles.")
      );
      setCancelTarget(null);
    } catch (err) {
      setReservationError(err.message || t("No se pudo cancelar la reserva."));
    } finally {
      setCancelling(false);
    }
  };

  if (loading && showSkeleton) {
    return <TiendaPageSkeleton />;
  }

  return (
    <section id="tienda-page">
      <Container size="xl" py="xl" pb={120}>
        <TerminalTypingTitle>
          <T>Tienda</T>
        </TerminalTypingTitle>

        <p className="lead intro">
          <T>
            Merchandising oficial y equipamiento de Core Dumped. Reserva online tu talla y recógelo en el local de la asociación.
          </T>
        </p>

        {slugNotFound && (
          <Alert
            color="yellow"
            variant="light"
            icon={<IconAlertCircle size={18} />}
            mb="lg"
            title={t("No se encontró el producto solicitado.")}
          >
            <Group justify="space-between" align="center" gap="sm" wrap="wrap">
              <Text size="sm">
                {t("Es posible que el producto ya no esté activo o que el enlace no sea válido.")}
              </Text>
              <Button size="xs" variant="light" color="green" onClick={closeProductModal}>
                {t("Volver al catálogo")}
              </Button>
            </Group>
          </Alert>
        )}

        {error ? (
          <Window title="tienda@coredumped.es">
            <div className="window-content">
              <Alert
                color="red"
                variant="light"
                icon={<IconAlertCircle size={18} />}
                w="100%"
                title={t("No se pudo conectar con el servidor")}
              >
                {error}
              </Alert>
              <Button
                size="sm"
                color="green"
                variant="light"
                leftSection={<IconRefresh size={15} />}
                onClick={loadStore}
              >
                {t("Reintentar")}
              </Button>
            </div>
          </Window>
        ) : (
          <>
            <div className="content-toolbar">
              <div className="content-toolbar-row">
                <div className="content-view-tabs" role="tablist" aria-label={t("Vistas de Tienda")}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === "catalog"}
                    className={`content-view-tab${activeView === "catalog" ? " is-active" : ""}`}
                    onClick={() => setActiveView("catalog")}
                  >
                    <span>{t("Catálogo")}</span>
                    <span className="content-view-tab-count">({products.length})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === "reservations"}
                    className={`content-view-tab${activeView === "reservations" ? " is-active" : ""}`}
                    onClick={() => setActiveView("reservations")}
                  >
                    <span>{t("Mis reservas")}</span>
                    <span className="content-view-tab-count">({myReservations.length})</span>
                  </button>
                </div>

                {activeView === "catalog" && (
                  <Group gap="md" wrap="wrap" style={{ flex: "1 1 260px", justifyContent: "flex-end" }}>
                    <Switch
                      size="sm"
                      color="green"
                      label={t("Solo con stock")}
                      checked={onlyInStock}
                      onChange={(e) => setOnlyInStock(e.currentTarget.checked)}
                    />
                    <TextInput
                      value={search}
                      onChange={(e) => setSearch(e.currentTarget.value)}
                      placeholder={t("Buscar producto o talla...")}
                      leftSection={<IconSearch size={15} stroke={1.6} />}
                      classNames={{ input: "content-search-input" }}
                      style={{ flex: "1 1 200px", maxWidth: 320 }}
                      aria-label={t("Buscar en Tienda")}
                    />
                  </Group>
                )}
              </div>
            </div>

            {activeView === "reservations" ? (
              !user ? (
                <Window title="tienda@coredumped.es">
                  <div className="window-content">
                    <Text size="sm" c="dimmed">
                      {t("Inicia sesión para consultar el estado de tus reservas en la Tienda.")}
                    </Text>
                    <Button
                      component={Link}
                      to="/login?redirect=%2Ftienda"
                      color="green"
                      leftSection={<IconLogin size={16} />}
                    >
                      {t("Iniciar sesión")}
                    </Button>
                  </div>
                </Window>
              ) : myReservations.length === 0 ? (
                <Window title="tienda@coredumped.es">
                  <div className="window-content">
                    <Text size="sm" c="dimmed">
                      {t("Todavía no has realizado ninguna reserva en la Tienda.")}
                    </Text>
                    <Button
                      size="xs"
                      variant="light"
                      color="green"
                      onClick={() => setActiveView("catalog")}
                    >
                      {t("Explorar catálogo")}
                    </Button>
                  </div>
                </Window>
              ) : (
                <Stack gap="sm">
                  {reservationError && (
                    <Alert
                      color="red"
                      variant="light"
                      icon={<IconAlertCircle size={16} />}
                    >
                      {reservationError}
                    </Alert>
                  )}

                  {reservationNotice && (
                    <Alert color="green" variant="light" icon={<IconCheck size={16} />}>
                      {reservationNotice}
                    </Alert>
                  )}

                  <div className="tienda-reservations-list">
                    {myReservations.map((res) => {
                      const statusMeta = reservationStatusMeta(res.status, t);
                      const productName = res.product
                        ? getLocalizedField(res.product, "name", lang)
                        : t("Producto");
                      const thumbUrl = res.product?.image_path
                        ? getPublicMediaUrl("store-media", res.product.image_path, {
                            width: 200,
                            quality: 80,
                          })
                        : null;
                      const totalCents =
                        Number(res.unit_price_cents || 0) * Number(res.quantity || 1);

                      return (
                        <div key={res.id} className="tienda-reservation-card">
                          <div className="tienda-reservation-thumb">
                            {thumbUrl ? (
                              <img
                                src={thumbUrl}
                                alt={res.product?.image_alt || productName}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              <IconPhoto size={20} stroke={1.5} />
                            )}
                          </div>

                          <div className="tienda-reservation-main">
                            <Group gap="xs" wrap="wrap">
                              {res.product?.slug ? (
                                <Link
                                  to={`/tienda/${encodeSlug(res.product.slug)}`}
                                  className="tienda-reservation-link"
                                >
                                  {productName}
                                </Link>
                              ) : (
                                <Text fw={700}>{productName}</Text>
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

                          <div className="tienda-reservation-aside">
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
                                onClick={() => setCancelTarget(res)}
                              >
                                {t("Cancelar reserva")}
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Stack>
              )
            ) : !loading && products.length === 0 ? (
              <Window title="tienda@coredumped.es">
                <ul className="terminal-log">
                  <li className="is-cmd">
                    <span aria-hidden="true">$</span>
                    ls -la /tienda
                  </li>
                  <li className="is-out">
                    <span aria-hidden="true">&gt;</span>
                    {t("Todavía no hay productos activos en la Tienda.")}
                  </li>
                </ul>
              </Window>
            ) : filteredProducts.length === 0 ? (
              <Window title="tienda@coredumped.es">
                <div className="window-content">
                  <Text size="sm" c="dimmed">
                    {t("No hay productos que coincidan con los filtros actuales.")}
                  </Text>
                  {hasFilters && (
                    <Button
                      size="xs"
                      variant="light"
                      color="green"
                      leftSection={<IconRotateClockwise size={14} />}
                      onClick={() => {
                        setSearch("");
                        setOnlyInStock(false);
                      }}
                    >
                      {t("Limpiar filtros")}
                    </Button>
                  )}
                </div>
              </Window>
            ) : (
              <div className="tienda-grid">
                {filteredProducts.map((product) => (
                  <Producto
                    key={product.id}
                    product={product}
                    onSelect={openProductModal}
                  />
                ))}
              </div>
            )}
          </>
        )}

        <ProductModal
          product={selectedProduct}
          opened={Boolean(selectedProduct)}
          onClose={closeProductModal}
          user={user}
          submitting={submitting}
          actionError={actionError}
          actionNotice={actionNotice}
          onReserve={handleReserve}
        />

        <Modal
          opened={Boolean(cancelTarget)}
          onClose={() => !cancelling && setCancelTarget(null)}
          title={t("Cancelar reserva")}
          centered
        >
          <Stack gap="md">
            <Text size="sm">
              {t("¿Seguro que quieres cancelar tu reserva de")}{" "}
              <strong>
                {cancelTarget?.product
                  ? getLocalizedField(cancelTarget.product, "name", lang)
                  : t("este producto")}
              </strong>
              {cancelTarget?.variant?.label ? ` (${cancelTarget.variant.label} × ${cancelTarget.quantity})` : ""}
              ?{" "}
              {t("Las unidades volverán a estar disponibles en la Tienda.")}
            </Text>
            <Group justify="flex-end">
              <Button
                variant="default"
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
              >
                {t("Mantener reserva")}
              </Button>
              <Button
                color="red"
                loading={cancelling}
                onClick={handleConfirmCancelReservation}
              >
                {t("Cancelar reserva")}
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Container>
    </section>
  );
}
