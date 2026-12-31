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
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconArchive,
  IconArrowLeft,
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconDeviceFloppy,
  IconEdit,
  IconExternalLink,
  IconPhoto,
  IconPhotoPlus,
  IconPlus,
  IconRefresh,
  IconSend,
  IconTrash,
} from "@tabler/icons-react";

import { supabase } from "../../../utils/services/supabaseClient";
import {
  edgeFetch,
  formatDateOnly,
  isSafeHttpUrl,
  isValidSlug,
  resolveMediaPreviewUrl,
  slugify,
  uploadMedia,
} from "../../../utils/services/adminApi";
import { useT } from "../../../i18n/lang";

const MAX_PHOTOS = 20;

function statusColor(status) {
  if (status === "published") return "green";
  if (status === "archived") return "gray";
  return "yellow";
}

function statusLabel(status, t) {
  if (status === "published") return t("Publicado");
  if (status === "archived") return t("Archivado");
  return t("Borrador");
}

const EMPTY_FORM = {
  id: null,
  title: "",
  slug: "",
  slugTouched: false,
  description: "",
  event_date: "",
  results_url: "",
  results_label: "",
  initialFiles: [],
};

export default function HemerotecaSection() {
  const t = useT();

  const [posts, setPosts] = useState([]);
  const [photoUrls, setPhotoUrls] = useState({});
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Modal crear / editar post
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Modal eliminar post
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Modal gestor de fotos (carrusel 1-20)
  const [galleryPostId, setGalleryPostId] = useState(null);
  const [newPhotos, setNewPhotos] = useState([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoEdits, setPhotoEdits] = useState({});
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryError, setGalleryError] = useState("");

  const [busyId, setBusyId] = useState(null);

  const loadPosts = useCallback(async () => {
    if (!supabase) {
      setError(t("Supabase no está configurado en este entorno."));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { data, error: queryError } = await supabase
        .from("hemeroteca_posts")
        .select("*, hemeroteca_photos(*)")
        .order("created_at", { ascending: false });

      if (queryError) throw new Error(queryError.message);

      const normalized = (data || []).map((post) => ({
        ...post,
        hemeroteca_photos: [...(post.hemeroteca_photos || [])].sort(
          (a, b) => a.position - b.position
        ),
      }));
      setPosts(normalized);

      const urlMap = {};
      await Promise.all(
        normalized.flatMap((post) =>
          post.hemeroteca_photos.map(async (photo) => {
            const url = await resolveMediaPreviewUrl(
              "hemeroteca-media",
              photo.storage_path,
              post.status === "published"
            );
            if (url) urlMap[photo.id] = url;
          })
        )
      );
      setPhotoUrls(urlMap);
    } catch (err) {
      setError(err.message || t("No se pudo cargar la Hemeroteca."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const galleryPost = posts.find((p) => p.id === galleryPostId) || null;

  useEffect(() => {
    if (!galleryPost) return;
    const initial = {};
    for (const ph of galleryPost.hemeroteca_photos) {
      initial[ph.id] = {
        alt_text: ph.alt_text || "",
        caption: ph.caption || "",
      };
    }
    setPhotoEdits(initial);
  }, [galleryPost]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setEditorOpen(true);
  };

  const openEditModal = (post) => {
    setForm({
      id: post.id,
      title: post.title || "",
      slug: post.slug || "",
      slugTouched: true,
      description: post.description || "",
      event_date: post.event_date || "",
      results_url: post.results_url || "",
      results_label: post.results_label || "",
      initialFiles: [],
    });
    setFormError("");
    setEditorOpen(true);
  };

  const handleSavePost = async (event) => {
    event.preventDefault();
    setFormError("");
    setNotice("");

    const title = form.title.trim();
    const slug = (form.slug || slugify(title)).trim();
    const description = form.description.trim();
    const eventDate = form.event_date || null;
    const resultsUrl = form.results_url.trim() || null;
    const resultsLabel = form.results_label.trim() || null;

    if (!title || title.length > 160) {
      setFormError(t("El título es obligatorio (máximo 160 caracteres)."));
      return;
    }
    if (!isValidSlug(slug)) {
      setFormError(t("El slug solo puede contener minúsculas, números y guiones."));
      return;
    }
    if (!description || description.length > 2000) {
      setFormError(t("La descripción breve es obligatoria (máximo 2000 caracteres)."));
      return;
    }
    if (resultsUrl && !isSafeHttpUrl(resultsUrl)) {
      setFormError(t("El enlace a resultados debe comenzar por http:// o https://."));
      return;
    }
    if (resultsLabel && !resultsUrl) {
      setFormError(t("La etiqueta del enlace requiere introducir una URL de resultados."));
      return;
    }
    if (form.initialFiles.length > MAX_PHOTOS) {
      setFormError(t("Un post de Hemeroteca admite un máximo de 20 fotos."));
      return;
    }

    setSaving(true);
    try {
      let postId = form.id;
      if (!postId) {
        const { data: created, error: insertError } = await supabase
          .from("hemeroteca_posts")
          .insert({
            slug,
            title,
            description,
            event_date: eventDate,
            results_url: resultsUrl,
            results_label: resultsLabel,
            status: "draft",
          })
          .select("id")
          .single();

        if (insertError) throw new Error(insertError.message);
        postId = created.id;

        for (const file of form.initialFiles) {
          await uploadMedia({
            target: "hemeroteca",
            postId,
            file,
            altText: title,
          });
        }
      } else {
        const { error: updateError } = await supabase
          .from("hemeroteca_posts")
          .update({
            slug,
            title,
            description,
            event_date: eventDate,
            results_url: resultsUrl,
            results_label: resultsLabel,
          })
          .eq("id", postId);

        if (updateError) throw new Error(updateError.message);
      }

      setEditorOpen(false);
      setNotice(
        form.id
          ? t("Publicación de Hemeroteca actualizada.")
          : t("Post de Hemeroteca creado en borrador.")
      );
      await loadPosts();
    } catch (err) {
      setFormError(err.message || t("No se pudo guardar el post de Hemeroteca."));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (post, nextStatus) => {
    setError("");
    setNotice("");
    setBusyId(post.id);
    try {
      await edgeFetch(`hemeroteca-posts/${post.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(t("Estado de Hemeroteca actualizado."));
      await loadPosts();
    } catch (err) {
      setError(err.message || t("No se pudo cambiar el estado del post."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeletePost = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await edgeFetch(`hemeroteca-posts/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (galleryPostId === deleteTarget.id) setGalleryPostId(null);
      setDeleteTarget(null);
      setNotice(t("Post de Hemeroteca eliminado junto con sus fotos."));
      await loadPosts();
    } catch (err) {
      setError(err.message || t("No se pudo eliminar el post."));
    } finally {
      setDeleting(false);
    }
  };

  const handleUploadMorePhotos = async () => {
    if (!galleryPost || newPhotos.length === 0) return;
    const remaining = MAX_PHOTOS - galleryPost.hemeroteca_photos.length;
    if (newPhotos.length > remaining) {
      setGalleryError(
        `${t("Solo puedes añadir")} ${remaining} ${t("fotos más (límite 20 por post).")}`
      );
      return;
    }

    setUploadingPhotos(true);
    setGalleryError("");
    try {
      for (const file of newPhotos) {
        await uploadMedia({
          target: "hemeroteca",
          postId: galleryPost.id,
          file,
          altText: galleryPost.title,
        });
      }
      setNewPhotos([]);
      await loadPosts();
    } catch (err) {
      setGalleryError(err.message || t("Error al subir una o más fotos."));
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleSavePhotoMeta = async (photoId) => {
    const draft = photoEdits[photoId];
    if (!draft) return;
    setGalleryBusy(true);
    setGalleryError("");
    try {
      const { error: updErr } = await supabase
        .from("hemeroteca_photos")
        .update({
          alt_text: draft.alt_text.trim(),
          caption: draft.caption.trim() || null,
        })
        .eq("id", photoId);
      if (updErr) throw new Error(updErr.message);
      await loadPosts();
    } catch (err) {
      setGalleryError(err.message || t("No se pudieron guardar los metadatos de la foto."));
    } finally {
      setGalleryBusy(false);
    }
  };

  const handleMovePhoto = async (index, delta) => {
    if (!galleryPost) return;
    const photos = galleryPost.hemeroteca_photos;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= photos.length) return;

    const reordered = [...photos];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    setGalleryBusy(true);
    setGalleryError("");
    try {
      const { error: rpcErr } = await supabase.rpc("reorder_hemeroteca_photos", {
        p_post_id: galleryPost.id,
        p_photo_ids: reordered.map((p) => p.id),
      });
      if (rpcErr) throw new Error(rpcErr.message);
      await loadPosts();
    } catch (err) {
      setGalleryError(err.message || t("No se pudo reordenar el carrusel."));
    } finally {
      setGalleryBusy(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    setGalleryBusy(true);
    setGalleryError("");
    try {
      await edgeFetch(`hemeroteca-photos/${photoId}`, { method: "DELETE" });
      await loadPosts();
    } catch (err) {
      setGalleryError(err.message || t("No se pudo eliminar la foto."));
    } finally {
      setGalleryBusy(false);
    }
  };

  const filteredPosts = posts.filter((p) =>
    statusFilter === "all" ? true : p.status === statusFilter
  );

  return (
    <Stack gap="md">
      <div className="admin-section-toolbar">
        <Group gap="sm">
          <SegmentedControl
            size="xs"
            value={statusFilter}
            onChange={setStatusFilter}
            data={[
              { value: "all", label: `${t("Todos")} (${posts.length})` },
              { value: "published", label: t("Publicados") },
              { value: "draft", label: t("Borradores") },
              { value: "archived", label: t("Archivados") },
            ]}
          />
          <ActionIcon
            variant="subtle"
            color="gray"
            onClick={loadPosts}
            aria-label={t("Recargar")}
          >
            <IconRefresh size={16} />
          </ActionIcon>
        </Group>

        <Button
          color="green"
          leftSection={<IconPlus size={16} />}
          onClick={openCreateModal}
        >
          {t("Nuevo post de Hemeroteca")}
        </Button>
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
      ) : filteredPosts.length === 0 ? (
        <Alert variant="light" color="gray">
          {t("No hay publicaciones en Hemeroteca.")}
        </Alert>
      ) : (
        <div className="admin-card-grid">
          {filteredPosts.map((post) => {
            const photos = post.hemeroteca_photos || [];
            const coverPhoto = photos[0];
            const coverUrl = coverPhoto ? photoUrls[coverPhoto.id] : null;
            const isBusy = busyId === post.id;

            return (
              <article key={post.id} className="admin-item-card">
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt={coverPhoto.alt_text || post.title}
                    className="admin-thumb"
                    loading="lazy"
                  />
                ) : (
                  <div className="admin-thumb-placeholder">
                    <Group gap={6}>
                      <IconPhoto size={18} />
                      <span>{t("Sin fotos (mínimo 1 para publicar)")}</span>
                    </Group>
                  </div>
                )}

                <Group justify="space-between" gap="xs">
                  <Group gap={6}>
                    <Badge color={statusColor(post.status)} variant="light" size="sm">
                      {statusLabel(post.status, t)}
                    </Badge>
                    <Badge color="blue" variant="light" size="sm" leftSection={<IconPhoto size={11} />}>
                      {photos.length} / {MAX_PHOTOS} {t("fotos")}
                    </Badge>
                  </Group>
                  {post.event_date && (
                    <Text size="xs" c="dimmed">
                      <IconCalendar size={12} style={{ verticalAlign: "middle", marginRight: 3 }} />
                      {formatDateOnly(post.event_date)}
                    </Text>
                  )}
                </Group>

                <div>
                  <Text fw={700} size="md" lineClamp={2}>
                    {post.title}
                  </Text>
                  <Text size="xs" c="dimmed" ff="monospace">
                    /{post.slug}
                  </Text>
                </div>

                <Text size="sm" c="dimmed" lineClamp={3}>
                  {post.description}
                </Text>

                {post.results_url && isSafeHttpUrl(post.results_url) && (
                  <a
                    href={post.results_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-ext-link"
                  >
                    <IconExternalLink size={13} aria-hidden="true" />
                    <span>{post.results_label || post.results_url}</span>
                  </a>
                )}

                <Divider my={2} />

                <Group justify="space-between" gap="xs" wrap="wrap">
                  <Group gap="xs">
                    <Button
                      size="xs"
                      variant="light"
                      leftSection={<IconEdit size={14} />}
                      onClick={() => openEditModal(post)}
                    >
                      {t("Editar")}
                    </Button>
                    <Button
                      size="xs"
                      variant="light"
                      color="teal"
                      leftSection={<IconPhotoPlus size={14} />}
                      onClick={() => {
                        setGalleryError("");
                        setNewPhotos([]);
                        setGalleryPostId(post.id);
                      }}
                    >
                      {t("Fotos")} ({photos.length})
                    </Button>
                  </Group>

                  <Group gap={4}>
                    {post.status !== "published" && (
                      <Tooltip
                        label={
                          photos.length > 0
                            ? t("Publicar")
                            : t("Añade al menos 1 foto antes de publicar")
                        }
                      >
                        <ActionIcon
                          variant="light"
                          color="green"
                          loading={isBusy}
                          disabled={photos.length === 0}
                          aria-label={t("Publicar")}
                          onClick={() => handleStatusChange(post, "published")}
                        >
                          <IconSend size={15} />
                        </ActionIcon>
                      </Tooltip>
                    )}

                    {post.status === "published" && (
                      <Tooltip label={t("Pasar a borrador")}>
                        <ActionIcon
                          variant="light"
                          color="yellow"
                          loading={isBusy}
                          aria-label={t("Pasar a borrador")}
                          onClick={() => handleStatusChange(post, "draft")}
                        >
                          <IconEdit size={15} />
                        </ActionIcon>
                      </Tooltip>
                    )}

                    {post.status !== "archived" && (
                      <Tooltip label={t("Archivar")}>
                        <ActionIcon
                          variant="light"
                          color="gray"
                          loading={isBusy}
                          aria-label={t("Archivar")}
                          onClick={() => handleStatusChange(post, "archived")}
                        >
                          <IconArchive size={15} />
                        </ActionIcon>
                      </Tooltip>
                    )}

                    <Tooltip label={t("Eliminar")}>
                      <ActionIcon
                        variant="light"
                        color="red"
                        aria-label={t("Eliminar")}
                        onClick={() => setDeleteTarget(post)}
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
      )}

      {/* Modal Crear / Editar post */}
      <Modal
        opened={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        title={
          form.id
            ? t("Editar post de Hemeroteca")
            : t("Crear post de Hemeroteca")
        }
        size="lg"
      >
        <form onSubmit={handleSavePost}>
          <Stack gap="sm">
            {formError && (
              <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
                {formError}
              </Alert>
            )}

            <TextInput
              label={t("Título")}
              required
              maxLength={160}
              value={form.title}
              onChange={(e) => {
                const nextTitle = e.currentTarget.value;
                setForm((prev) => ({
                  ...prev,
                  title: nextTitle,
                  slug: prev.slugTouched ? prev.slug : slugify(nextTitle),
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
              <TextInput
                label={t("Fecha del evento (opcional)")}
                type="date"
                value={form.event_date}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({ ...prev, event_date: value }));
                }}
              />
            </Group>

            <Textarea
              label={t("Descripción breve")}
              required
              minRows={3}
              maxLength={2000}
              value={form.description}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setForm((prev) => ({ ...prev, description: value }));
              }}
            />

            <Group grow align="flex-start">
              <TextInput
                label={t("Enlace a resultados (opcional)")}
                placeholder="https://..."
                value={form.results_url}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({ ...prev, results_url: value }));
                }}
              />
              <TextInput
                label={t("Texto del enlace (opcional)")}
                placeholder={t("Ver resultados")}
                maxLength={60}
                value={form.results_label}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({ ...prev, results_label: value }));
                }}
              />
            </Group>

            {!form.id && (
              <FileInput
                label={t("Fotos iniciales (carrusel de 1 a 20 fotos, máx. 10 MiB c/u)")}
                placeholder={t("Seleccionar fotos...")}
                multiple
                clearable
                accept="image/jpeg,image/png,image/webp,image/avif"
                value={form.initialFiles}
                onChange={(files) =>
                  setForm((prev) => ({ ...prev, initialFiles: files || [] }))
                }
              />
            )}

            <Group justify="flex-end" mt="md">
              <Button
                variant="default"
                onClick={() => setEditorOpen(false)}
                disabled={saving}
              >
                {t("Cancelar")}
              </Button>
              <Button type="submit" color="green" loading={saving}>
                {form.id ? t("Guardar cambios") : t("Crear borrador")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Modal Gestor de Carrusel (1-20 fotos) */}
      <Modal
        opened={Boolean(galleryPost)}
        onClose={() => !uploadingPhotos && setGalleryPostId(null)}
        title={`${t("Carrusel de fotos")} · ${galleryPost?.title || ""}`}
        size="xl"
      >
        {galleryPost && (
          <Stack gap="md">
            <Group justify="space-between" wrap="wrap">
              <Badge color="blue" variant="light">
                {galleryPost.hemeroteca_photos.length} / {MAX_PHOTOS} {t("fotos")}
              </Badge>
              <Text size="xs" c="dimmed">
                {t("La primera foto (posición 1) es la portada del carrusel.")}
              </Text>
            </Group>

            {galleryError && (
              <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
                {galleryError}
              </Alert>
            )}

            <Group align="flex-end" wrap="wrap">
              <FileInput
                style={{ flex: 1, minWidth: 240 }}
                label={t("Añadir fotos al carrusel")}
                placeholder={t("Seleccionar una o varias imágenes...")}
                multiple
                clearable
                accept="image/jpeg,image/png,image/webp,image/avif"
                value={newPhotos}
                onChange={(files) => setNewPhotos(files || [])}
                disabled={
                  uploadingPhotos ||
                  galleryPost.hemeroteca_photos.length >= MAX_PHOTOS
                }
              />
              <Button
                color="green"
                leftSection={<IconPhotoPlus size={16} />}
                loading={uploadingPhotos}
                disabled={newPhotos.length === 0}
                onClick={handleUploadMorePhotos}
              >
                {t("Subir fotos")}
              </Button>
            </Group>

            <Divider />

            {galleryPost.hemeroteca_photos.length === 0 ? (
              <Alert color="gray" variant="light">
                {t("Este post todavía no tiene fotos. Sube al menos una para poder publicarlo.")}
              </Alert>
            ) : (
              <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="sm">
                {galleryPost.hemeroteca_photos.map((photo, idx) => {
                  const url = photoUrls[photo.id];
                  const editState = photoEdits[photo.id] || {
                    alt_text: photo.alt_text || "",
                    caption: photo.caption || "",
                  };
                  return (
                    <div key={photo.id} className="admin-photo-tile">
                      {url ? (
                        <img src={url} alt={photo.alt_text || galleryPost.title} />
                      ) : (
                        <div className="admin-thumb-placeholder" style={{ height: 130 }}>
                          <IconPhoto size={18} />
                        </div>
                      )}

                      <Group justify="space-between">
                        <Badge size="xs" variant="outline" color="gray">
                          #{idx + 1}
                        </Badge>
                        <Group gap={4}>
                          <ActionIcon
                            size="sm"
                            variant="subtle"
                            disabled={idx === 0 || galleryBusy}
                            aria-label={t("Mover antes")}
                            onClick={() => handleMovePhoto(idx, -1)}
                          >
                            <IconArrowLeft size={14} />
                          </ActionIcon>
                          <ActionIcon
                            size="sm"
                            variant="subtle"
                            disabled={
                              idx === galleryPost.hemeroteca_photos.length - 1 ||
                              galleryBusy
                            }
                            aria-label={t("Mover después")}
                            onClick={() => handleMovePhoto(idx, 1)}
                          >
                            <IconArrowRight size={14} />
                          </ActionIcon>
                          <ActionIcon
                            size="sm"
                            variant="light"
                            color="red"
                            disabled={galleryBusy}
                            aria-label={t("Eliminar foto")}
                            onClick={() => handleDeletePhoto(photo.id)}
                          >
                            <IconTrash size={14} />
                          </ActionIcon>
                        </Group>
                      </Group>

                      <TextInput
                        size="xs"
                        label={t("Texto alternativo")}
                        value={editState.alt_text}
                        onChange={(e) => {
                          const val = e.currentTarget.value;
                          setPhotoEdits((prev) => ({
                            ...prev,
                            [photo.id]: { ...editState, alt_text: val },
                          }));
                        }}
                      />
                      <TextInput
                        size="xs"
                        label={t("Pie de foto (opcional)")}
                        value={editState.caption}
                        onChange={(e) => {
                          const val = e.currentTarget.value;
                          setPhotoEdits((prev) => ({
                            ...prev,
                            [photo.id]: { ...editState, caption: val },
                          }));
                        }}
                      />
                      <Button
                        size="xs"
                        variant="light"
                        leftSection={<IconDeviceFloppy size={13} />}
                        disabled={galleryBusy}
                        onClick={() => handleSavePhotoMeta(photo.id)}
                      >
                        {t("Guardar texto")}
                      </Button>
                    </div>
                  );
                })}
              </SimpleGrid>
            )}
          </Stack>
        )}
      </Modal>

      {/* Modal Eliminar post */}
      <Modal
        opened={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={t("Confirmar eliminación")}
      >
        <Stack gap="md">
          <Text size="sm">
            {t("¿Seguro que quieres eliminar el post")}{" "}
            <strong>{deleteTarget?.title}</strong>?{" "}
            {t("Se eliminarán también todas sus fotos del carrusel.")}
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              {t("Cancelar")}
            </Button>
            <Button color="red" loading={deleting} onClick={handleDeletePost}>
              {t("Eliminar definitivamente")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
