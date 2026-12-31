import { useCallback, useEffect, useState } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Divider,
  FileInput,
  Group,
  Loader,
  Modal,
  NumberInput,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconCheck,
  IconEdit,
  IconEye,
  IconEyeOff,
  IconPackage,
  IconPhoto,
  IconPlus,
  IconReceipt,
  IconRefresh,
  IconTrash,
  IconX,
} from "@tabler/icons-react";

import { supabase } from "../../../utils/services/supabaseClient";
import {
  edgeFetch,
  formatDateTime,
  formatPriceEur,
  isValidSlug,
  resolveMediaPreviewUrl,
  slugify,
  uploadMedia,
} from "../../../utils/services/adminApi";
import { useT } from "../../../i18n/lang";

const EMPTY_PRODUCT_FORM = {
  id: null,
  name: "",
  slug: "",
  slugTouched: false,
  description: "",
  priceEur: 0,
  image_alt: "",
  imageFile: null,
  variants: [{ id: null, label: "Única", stock: 10 }],
  originalVariantIds: [],
};

function reservationBadge(status, t) {
  if (status === "delivered") return { color: "green", label: t("Entregada") };
  if (status === "cancelled") return { color: "red", label: t("Cancelada") };
  return { color: "yellow", label: t("Pendiente") };
}

export default function TiendaSection() {
  const t = useT();

  const [subView, setSubView] = useState("catalog");
  const [products, setProducts] = useState([]);
  const [previews, setPreviews] = useState({});
  const [reservations, setReservations] = useState([]);
  const [reservationFilter, setReservationFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Modal producto
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Modal borrar producto
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [busyProductId, setBusyProductId] = useState(null);
  const [busyReservationId, setBusyReservationId] = useState(null);

  const loadAll = useCallback(async () => {
    if (!supabase) {
      setError(t("Supabase no está configurado en este entorno."));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [productsRes, reservationsRes] = await Promise.all([
        supabase
          .from("store_products")
          .select("*, store_product_variants(*)")
          .order("created_at", { ascending: false }),
        edgeFetch("store-admin/reservations", { method: "GET" }),
      ]);

      if (productsRes.error) throw new Error(productsRes.error.message);

      const normalizedProducts = (productsRes.data || []).map((p) => ({
        ...p,
        store_product_variants: [...(p.store_product_variants || [])].sort(
          (a, b) => a.position - b.position
        ),
      }));
      setProducts(normalizedProducts);
      setReservations(reservationsRes?.reservations || []);

      const urlMap = {};
      await Promise.all(
        normalizedProducts.map(async (prod) => {
          if (!prod.image_path) return;
          const url = await resolveMediaPreviewUrl(
            "store-media",
            prod.image_path,
            Boolean(prod.is_active)
          );
          if (url) urlMap[prod.id] = url;
        })
      );
      setPreviews(urlMap);
    } catch (err) {
      setError(err.message || t("No se pudieron cargar los datos de la Tienda."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateModal = () => {
    setForm(EMPTY_PRODUCT_FORM);
    setFormError("");
    setEditorOpen(true);
  };

  const openEditModal = (product) => {
    const variants = (product.store_product_variants || []).map((v) => ({
      id: v.id,
      label: v.label,
      stock: v.stock,
    }));
    setForm({
      id: product.id,
      name: product.name || "",
      slug: product.slug || "",
      slugTouched: true,
      description: product.description || "",
      priceEur: Number(((product.price_cents || 0) / 100).toFixed(2)),
      image_alt: product.image_alt || "",
      imageFile: null,
      variants: variants.length > 0 ? variants : [{ id: null, label: "Única", stock: 0 }],
      originalVariantIds: variants.map((v) => v.id).filter(Boolean),
    });
    setFormError("");
    setEditorOpen(true);
  };

  const addVariantRow = () => {
    setForm((prev) => ({
      ...prev,
      variants: [...prev.variants, { id: null, label: "", stock: 0 }],
    }));
  };

  const applyClothingPreset = () => {
    setForm((prev) => ({
      ...prev,
      variants: ["S", "M", "L", "XL"].map((size) => {
        const existing = prev.variants.find(
          (v) => v.label.trim().toUpperCase() === size
        );
        return existing || { id: null, label: size, stock: 5 };
      }),
    }));
  };

  const updateVariantRow = (index, patch) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === index ? { ...v, ...patch } : v)),
    }));
  };

  const removeVariantRow = (index) => {
    setForm((prev) => {
      if (prev.variants.length <= 1) return prev;
      return {
        ...prev,
        variants: prev.variants.filter((_, i) => i !== index),
      };
    });
  };

  const handleSaveProduct = async (event) => {
    event.preventDefault();
    setFormError("");
    setNotice("");

    const name = form.name.trim();
    const slug = (form.slug || slugify(name)).trim();
    const description = form.description.trim();
    const priceNum = Number(form.priceEur);
    const imageAlt = form.image_alt.trim();

    if (!name || name.length > 160) {
      setFormError(t("El nombre del objeto es obligatorio (máximo 160 caracteres)."));
      return;
    }
    if (!isValidSlug(slug)) {
      setFormError(t("El slug solo puede contener minúsculas, números y guiones."));
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setFormError(t("El precio debe ser un número mayor o igual a 0."));
      return;
    }

    const cleanedVariants = form.variants.map((v, idx) => ({
      id: v.id,
      label: String(v.label || "").trim(),
      stock: Number(v.stock),
      position: idx,
    }));

    if (cleanedVariants.length === 0) {
      setFormError(t("Añade al menos una talla o variante."));
      return;
    }
    const labelSet = new Set();
    for (const v of cleanedVariants) {
      if (!v.label || v.label.length > 40) {
        setFormError(t("Cada talla/variante necesita un nombre válido (1-40 caracteres)."));
        return;
      }
      const key = v.label.toLowerCase();
      if (labelSet.has(key)) {
        setFormError(t("No puede haber dos tallas/variantes con el mismo nombre."));
        return;
      }
      labelSet.add(key);
      if (!Number.isInteger(v.stock) || v.stock < 0) {
        setFormError(t("Las unidades disponibles deben ser un entero mayor o igual a 0."));
        return;
      }
    }

    const priceCents = Math.round(priceNum * 100);
    setSaving(true);
    try {
      let productId = form.id;
      if (!productId) {
        const { data: created, error: insErr } = await supabase
          .from("store_products")
          .insert({
            slug,
            name,
            description,
            price_cents: priceCents,
            image_alt: imageAlt,
            is_active: false,
          })
          .select("id")
          .single();
        if (insErr) throw new Error(insErr.message);
        productId = created.id;
      } else {
        const { error: updErr } = await supabase
          .from("store_products")
          .update({
            slug,
            name,
            description,
            price_cents: priceCents,
            image_alt: imageAlt,
          })
          .eq("id", productId);
        if (updErr) throw new Error(updErr.message);
      }

      // Sincronizar variantes/tallas
      const keptIds = new Set(cleanedVariants.map((v) => v.id).filter(Boolean));
      const toDeleteIds = (form.originalVariantIds || []).filter((id) => !keptIds.has(id));

      for (const delId of toDeleteIds) {
        const { error: delVarErr } = await supabase
          .from("store_product_variants")
          .delete()
          .eq("id", delId);
        if (delVarErr) {
          throw new Error(
            t("No se pudo eliminar una talla que ya tiene reservas asociadas.")
          );
        }
      }

      for (const v of cleanedVariants) {
        if (v.id) {
          const { error: varUpdErr } = await supabase
            .from("store_product_variants")
            .update({
              label: v.label,
              stock: v.stock,
              position: v.position,
            })
            .eq("id", v.id);
          if (varUpdErr) throw new Error(varUpdErr.message);
        } else {
          const { error: varInsErr } = await supabase
            .from("store_product_variants")
            .insert({
              product_id: productId,
              label: v.label,
              stock: v.stock,
              position: v.position,
            });
          if (varInsErr) throw new Error(varInsErr.message);
        }
      }

      if (form.imageFile) {
        await uploadMedia({
          target: "store",
          postId: productId,
          file: form.imageFile,
          altText: imageAlt || name,
        });
      }

      setEditorOpen(false);
      setNotice(
        form.id
          ? t("Objeto actualizado correctamente.")
          : t("Objeto creado como oculto. Actívalo cuando esté listo para la Tienda.")
      );
      await loadAll();
    } catch (err) {
      setFormError(err.message || t("No se pudo guardar el objeto."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product) => {
    setBusyProductId(product.id);
    setError("");
    setNotice("");
    try {
      await edgeFetch(`store-admin/products/${product.id}/active`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !product.is_active }),
      });
      setNotice(
        !product.is_active
          ? t("Objeto activado y visible en Tienda.")
          : t("Objeto ocultado de la Tienda.")
      );
      await loadAll();
    } catch (err) {
      setError(err.message || t("No se pudo cambiar la visibilidad del objeto."));
    } finally {
      setBusyProductId(null);
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await edgeFetch(`store-admin/products/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      setNotice(t("Objeto eliminado correctamente."));
      await loadAll();
    } catch (err) {
      setError(err.message || t("No se pudo eliminar el objeto."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleResolveReservation = async (reservationId, nextStatus) => {
    setBusyReservationId(reservationId);
    setError("");
    setNotice("");
    try {
      await edgeFetch(`store-admin/reservations/${reservationId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(
        nextStatus === "delivered"
          ? t("Reserva marcada como entregada.")
          : t("Reserva cancelada y stock restaurado.")
      );
      await loadAll();
    } catch (err) {
      setError(err.message || t("No se pudo actualizar la reserva."));
    } finally {
      setBusyReservationId(null);
    }
  };

  const pendingCount = reservations.filter((r) => r.status === "pending").length;
  const filteredReservations = reservations.filter((r) =>
    reservationFilter === "all" ? true : r.status === reservationFilter
  );

  return (
    <Stack gap="md">
      <div className="admin-section-toolbar">
        <Group gap="sm">
          <SegmentedControl
            value={subView}
            onChange={setSubView}
            data={[
              {
                value: "catalog",
                label: (
                  <Group gap={6} wrap="nowrap">
                    <IconPackage size={15} />
                    <span>
                      {t("Catálogo")} ({products.length})
                    </span>
                  </Group>
                ),
              },
              {
                value: "reservations",
                label: (
                  <Group gap={6} wrap="nowrap">
                    <IconReceipt size={15} />
                    <span>
                      {t("Reservas")} ({pendingCount} {t("pendientes")})
                    </span>
                  </Group>
                ),
              },
            ]}
          />
          <ActionIcon
            variant="subtle"
            color="gray"
            onClick={loadAll}
            aria-label={t("Recargar")}
          >
            <IconRefresh size={16} />
          </ActionIcon>
        </Group>

        {subView === "catalog" && (
          <Button
            color="green"
            leftSection={<IconPlus size={16} />}
            onClick={openCreateModal}
          >
            {t("Añadir objeto")}
          </Button>
        )}
      </div>

      {error && (
        <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert color="green" variant="light" icon={<IconCheck size={16} />}>
          {notice}
        </Alert>
      )}

      {loading ? (
        <Group justify="center" py="xl">
          <Loader color="green" />
        </Group>
      ) : subView === "catalog" ? (
        products.length === 0 ? (
          <Alert color="gray" variant="light">
            {t("Todavía no hay objetos dados de alta en la Tienda.")}
          </Alert>
        ) : (
          <div className="admin-card-grid">
            {products.map((product) => {
              const variants = product.store_product_variants || [];
              const totalStock = variants.reduce((acc, v) => acc + (v.stock || 0), 0);
              const previewUrl = previews[product.id];
              const isBusy = busyProductId === product.id;

              return (
                <article key={product.id} className="admin-item-card">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={product.image_alt || product.name}
                      className="admin-thumb"
                      loading="lazy"
                    />
                  ) : (
                    <div className="admin-thumb-placeholder">
                      <Group gap={6}>
                        <IconPhoto size={18} />
                        <span>{t("Sin foto")}</span>
                      </Group>
                    </div>
                  )}

                  <Group justify="space-between" gap="xs">
                    <Badge
                      color={product.is_active ? "green" : "gray"}
                      variant="light"
                      size="sm"
                    >
                      {product.is_active ? t("Activo") : t("Oculto")}
                    </Badge>
                    <Text fw={700} size="md" c="green">
                      {formatPriceEur(product.price_cents)}
                    </Text>
                  </Group>

                  <div>
                    <Text fw={700} size="md" lineClamp={2}>
                      {product.name}
                    </Text>
                    <Text size="xs" c="dimmed" ff="monospace">
                      /{product.slug}
                    </Text>
                  </div>

                  {product.description && (
                    <Text size="sm" c="dimmed" lineClamp={2}>
                      {product.description}
                    </Text>
                  )}

                  <div>
                    <Text size="xs" fw={600} mb={4}>
                      {t("Unidades disponibles")}: {totalStock}
                    </Text>
                    <Group gap={6}>
                      {variants.map((v) => (
                        <Badge
                          key={v.id}
                          size="xs"
                          variant="outline"
                          color={v.stock > 0 ? "teal" : "red"}
                        >
                          {v.label}: {v.stock}
                        </Badge>
                      ))}
                    </Group>
                  </div>

                  <Divider my={2} />

                  <Group justify="space-between" gap="xs">
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconEdit size={14} />}
                      onClick={() => openEditModal(product)}
                    >
                      {t("Editar")}
                    </Button>
                    <Group gap={4}>
                      <Tooltip
                        label={product.is_active ? t("Ocultar de tienda") : t("Activar en tienda")}
                      >
                        <ActionIcon
                          variant="light"
                          color={product.is_active ? "yellow" : "green"}
                          loading={isBusy}
                          aria-label={product.is_active ? t("Ocultar") : t("Activar")}
                          onClick={() => handleToggleActive(product)}
                        >
                          {product.is_active ? <IconEyeOff size={15} /> : <IconEye size={15} />}
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label={t("Eliminar")}>
                        <ActionIcon
                          variant="light"
                          color="red"
                          aria-label={t("Eliminar")}
                          onClick={() => setDeleteTarget(product)}
                        >
                          <IconTrash size={15} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Group>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <Stack gap="sm">
          <Group>
            <SegmentedControl
              size="xs"
              value={reservationFilter}
              onChange={setReservationFilter}
              data={[
                { value: "all", label: `${t("Todas")} (${reservations.length})` },
                { value: "pending", label: `${t("Pendientes")} (${pendingCount})` },
                { value: "delivered", label: t("Entregadas") },
                { value: "cancelled", label: t("Canceladas") },
              ]}
            />
          </Group>

          {filteredReservations.length === 0 ? (
            <Alert color="gray" variant="light">
              {t("No hay reservas que coincidan con este filtro.")}
            </Alert>
          ) : (
            <div className="admin-table-wrap">
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t("Usuario")}</Table.Th>
                    <Table.Th>{t("Objeto / Talla")}</Table.Th>
                    <Table.Th>{t("Uds.")}</Table.Th>
                    <Table.Th>{t("Importe")}</Table.Th>
                    <Table.Th>{t("Estado")}</Table.Th>
                    <Table.Th>{t("Fecha")}</Table.Th>
                    <Table.Th style={{ textAlign: "right" }}>{t("Acciones")}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {filteredReservations.map((res) => {
                    const badge = reservationBadge(res.status, t);
                    const isBusy = busyReservationId === res.id;
                    return (
                      <Table.Tr key={res.id}>
                        <Table.Td>
                          <Text size="sm" fw={500}>
                            {res.user_display_name}
                          </Text>
                          <Text size="xs" c="dimmed" ff="monospace">
                            {res.user_email || "—"}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" fw={500}>
                            {res.product_name}
                          </Text>
                          <Badge size="xs" variant="outline" color="gray">
                            {res.variant_label}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm" fw={600}>
                            {res.quantity}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm">{formatPriceEur(res.total_price_cents)}</Text>
                        </Table.Td>
                        <Table.Td>
                          <Badge color={badge.color} variant="light" size="sm">
                            {badge.label}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          <Text size="xs" c="dimmed">
                            {formatDateTime(res.created_at)}
                          </Text>
                        </Table.Td>
                        <Table.Td style={{ textAlign: "right" }}>
                          {res.status === "pending" ? (
                            <Group gap={6} justify="flex-end" wrap="nowrap">
                              <Button
                                size="xs"
                                color="green"
                                variant="light"
                                loading={isBusy}
                                leftSection={<IconCheck size={13} />}
                                onClick={() => handleResolveReservation(res.id, "delivered")}
                              >
                                {t("Entregada")}
                              </Button>
                              <Button
                                size="xs"
                                color="red"
                                variant="light"
                                loading={isBusy}
                                leftSection={<IconX size={13} />}
                                onClick={() => handleResolveReservation(res.id, "cancelled")}
                              >
                                {t("Cancelar")}
                              </Button>
                            </Group>
                          ) : (
                            <Text size="xs" c="dimmed">
                              {res.resolved_at ? formatDateTime(res.resolved_at) : "—"}
                            </Text>
                          )}
                        </Table.Td>
                      </Table.Tr>
                    );
                  })}
                </Table.Tbody>
              </Table>
            </div>
          )}
        </Stack>
      )}

      {/* Modal Crear / Editar producto */}
      <Modal
        opened={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        title={form.id ? t("Editar objeto de Tienda") : t("Añadir objeto a la Tienda")}
        size="lg"
      >
        <form onSubmit={handleSaveProduct}>
          <Stack gap="sm">
            {formError && (
              <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
                {formError}
              </Alert>
            )}

            <TextInput
              label={t("Nombre del objeto")}
              required
              maxLength={160}
              value={form.name}
              onChange={(e) => {
                const nextName = e.currentTarget.value;
                setForm((prev) => ({
                  ...prev,
                  name: nextName,
                  slug: prev.slugTouched ? prev.slug : slugify(nextName),
                }));
              }}
            />

            <Group grow align="flex-start">
              <TextInput
                label={t("Slug (URL)")}
                required
                value={form.slug}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({
                    ...prev,
                    slug: value,
                    slugTouched: true,
                  }));
                }}
              />
              <NumberInput
                label={t("Precio (€)")}
                required
                min={0}
                decimalScale={2}
                fixedDecimalScale
                step={0.5}
                value={form.priceEur}
                onChange={(val) => setForm((prev) => ({ ...prev, priceEur: val ?? 0 }))}
              />
            </Group>

            <Textarea
              label={t("Descripción")}
              minRows={3}
              maxLength={4000}
              value={form.description}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setForm((prev) => ({ ...prev, description: value }));
              }}
            />

            <Group grow align="flex-start">
              <FileInput
                label={t("Foto del objeto (JPEG/PNG/WebP/AVIF, máx. 5 MiB)")}
                placeholder={t("Seleccionar foto...")}
                accept="image/jpeg,image/png,image/webp,image/avif"
                clearable
                value={form.imageFile}
                onChange={(file) => setForm((prev) => ({ ...prev, imageFile: file }))}
              />
              <TextInput
                label={t("Texto alternativo de la foto")}
                maxLength={240}
                value={form.image_alt}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({ ...prev, image_alt: value }));
                }}
              />
            </Group>

            <Divider label={t("Tallas / variantes y unidades disponibles")} labelPosition="left" />

            <Group justify="space-between">
              <Button
                size="xs"
                variant="subtle"
                color="teal"
                onClick={applyClothingPreset}
              >
                {t("Plantilla tallas S / M / L / XL")}
              </Button>
              <Button
                size="xs"
                variant="light"
                leftSection={<IconPlus size={13} />}
                onClick={addVariantRow}
              >
                {t("Añadir talla / variante")}
              </Button>
            </Group>

            <Stack gap="xs">
              {form.variants.map((v, idx) => (
                <div key={v.id || `new-${idx}`} className="admin-variant-row">
                  <TextInput
                    label={idx === 0 ? t("Talla / variante") : undefined}
                    placeholder="Única / S / M / L / XL"
                    maxLength={40}
                    value={v.label}
                    onChange={(e) =>
                      updateVariantRow(idx, { label: e.currentTarget.value })
                    }
                  />
                  <NumberInput
                    label={idx === 0 ? t("Unidades") : undefined}
                    min={0}
                    max={10000}
                    allowDecimal={false}
                    value={v.stock}
                    onChange={(val) => updateVariantRow(idx, { stock: val ?? 0 })}
                  />
                  <ActionIcon
                    color="red"
                    variant="subtle"
                    disabled={form.variants.length <= 1}
                    aria-label={t("Quitar variante")}
                    onClick={() => removeVariantRow(idx)}
                  >
                    <IconTrash size={15} />
                  </ActionIcon>
                </div>
              ))}
            </Stack>

            <Group justify="flex-end" mt="md">
              <Button
                variant="default"
                onClick={() => setEditorOpen(false)}
                disabled={saving}
              >
                {t("Cancelar")}
              </Button>
              <Button type="submit" color="green" loading={saving}>
                {form.id ? t("Guardar cambios") : t("Crear objeto")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Modal Eliminar objeto */}
      <Modal
        opened={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={t("Confirmar eliminación")}
      >
        <Stack gap="md">
          <Text size="sm">
            {t("¿Seguro que quieres eliminar el objeto")}{" "}
            <strong>{deleteTarget?.name}</strong>?{" "}
            {t("Si ya tiene reservas registradas, deberás ocultarlo en lugar de eliminarlo.")}
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              {t("Cancelar")}
            </Button>
            <Button color="red" loading={deleting} onClick={handleDeleteProduct}>
              {t("Eliminar definitivamente")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
