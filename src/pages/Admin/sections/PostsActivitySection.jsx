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
  Switch,
  Table,
  Text,
  Textarea,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconArchive,
  IconCheck,
  IconEdit,
  IconExternalLink,
  IconPhoto,
  IconPin,
  IconPlus,
  IconRefresh,
  IconSend,
  IconTrash,
  IconUserMinus,
  IconUsers,
} from "@tabler/icons-react";

import { supabase } from "../../../utils/services/supabaseClient";
import {
  edgeFetch,
  formatDateTime,
  isSafeHttpUrl,
  isValidSlug,
  resolveMediaPreviewUrl,
  slugify,
  uploadMedia,
} from "../../../utils/services/adminApi";
import { useT } from "../../../i18n/lang";
import SafeMarkdown from "../../../components/ui/SafeMarkdown";

function extractActivity(post) {
  if (!post?.activities) return null;
  return Array.isArray(post.activities) ? post.activities[0] || null : post.activities;
}

function toDatetimeLocalValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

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
  subtitle: "",
  body: "",
  link_url: "",
  link_label: "",
  tagsText: "",
  is_pinned: false,
  image_alt: "",
  imageFile: null,
  registration_enabled: false,
  max_participants: 20,
  starts_at: "",
  location: "",
  hadActivityRow: false,
};

export default function PostsActivitySection({ category = "blog" }) {
  const t = useT();
  const isAcademy = category === "academy";
  const sectionTitle = isAcademy ? t("Academies") : t("Blog");
  const itemSingular = isAcademy ? t("actividad de Academy") : t("actividad / post de Blog");

  const [posts, setPosts] = useState([]);
  const [previews, setPreviews] = useState({});
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Modal de crear / editar
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Modal de confirmación de borrado
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Modal de inscritos
  const [regModalPost, setRegModalPost] = useState(null);
  const [regData, setRegData] = useState({ activity: null, registrations: [] });
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState("");
  const [removingRegId, setRemovingRegId] = useState(null);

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
        .from("blog_posts")
        .select("*, activities(*)")
        .eq("category", category)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (queryError) {
        throw new Error(queryError.message);
      }

      const list = data || [];
      setPosts(list);

      const resolved = {};
      await Promise.all(
        list.map(async (post) => {
          if (!post.image_path) return;
          const url = await resolveMediaPreviewUrl(
            "blog-media",
            post.image_path,
            post.status === "published"
          );
          if (url) resolved[post.id] = url;
        })
      );
      setPreviews(resolved);
    } catch (err) {
      setError(err.message || t("No se pudo cargar el listado."));
    } finally {
      setLoading(false);
    }
  }, [category, t]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setFormError("");
    setEditorOpen(true);
  };

  const openEditModal = (post) => {
    const act = extractActivity(post);
    setForm({
      id: post.id,
      title: post.title || "",
      slug: post.slug || "",
      slugTouched: true,
      subtitle: post.subtitle || "",
      body: post.body || "",
      link_url: post.link_url || "",
      link_label: post.link_label || "",
      tagsText: Array.isArray(post.tags) ? post.tags.join(", ") : "",
      is_pinned: Boolean(post.is_pinned),
      image_alt: post.image_alt || "",
      imageFile: null,
      registration_enabled: Boolean(act?.registration_enabled),
      max_participants: act?.max_participants ?? 20,
      starts_at: toDatetimeLocalValue(act?.starts_at),
      location: act?.location || "",
      hadActivityRow: Boolean(act),
    });
    setFormError("");
    setEditorOpen(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError("");
    setNotice("");

    const title = form.title.trim();
    const slug = (form.slug || slugify(title)).trim();
    const body = form.body.trim();
    const subtitle = form.subtitle.trim() || null;
    const linkUrl = form.link_url.trim() || null;
    const linkLabel = form.link_label.trim() || null;
    const imageAlt = form.image_alt.trim();
    const tags = form.tagsText
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    if (!title || title.length > 160) {
      setFormError(t("El título es obligatorio (máximo 160 caracteres)."));
      return;
    }
    if (!isValidSlug(slug)) {
      setFormError(t("El slug solo puede contener minúsculas, números y guiones."));
      return;
    }
    if (!body) {
      setFormError(t("El texto explicativo es obligatorio."));
      return;
    }
    if (linkUrl && !isSafeHttpUrl(linkUrl)) {
      setFormError(t("El enlace debe comenzar por http:// o https://."));
      return;
    }
    if (linkLabel && !linkUrl) {
      setFormError(t("La etiqueta del botón requiere introducir un enlace."));
      return;
    }

    const parsedMax = Number(form.max_participants);
    if (
      form.registration_enabled &&
      (!Number.isInteger(parsedMax) || parsedMax < 1)
    ) {
      setFormError(t("Si la actividad permite inscripción, indica un límite de plazas entero mayor que 0."));
      return;
    }

    setSaving(true);
    try {
      let postId = form.id;

      if (!postId) {
        const { data: created, error: insertError } = await supabase
          .from("blog_posts")
          .insert({
            category,
            slug,
            title,
            subtitle,
            body,
            link_url: linkUrl,
            link_label: linkLabel,
            image_alt: imageAlt,
            is_pinned: form.is_pinned,
            tags,
            status: "draft",
          })
          .select("id")
          .single();

        if (insertError) throw new Error(insertError.message);
        postId = created.id;
      } else {
        const { error: updateError } = await supabase
          .from("blog_posts")
          .update({
            slug,
            title,
            subtitle,
            body,
            link_url: linkUrl,
            link_label: linkLabel,
            image_alt: imageAlt,
            is_pinned: form.is_pinned,
            tags,
          })
          .eq("id", postId);

        if (updateError) throw new Error(updateError.message);
      }

      // Sincronizar configuración de actividad e inscripciones
      if (form.registration_enabled || form.hadActivityRow) {
        const startsAtIso = form.starts_at
          ? new Date(form.starts_at).toISOString()
          : null;
        const { error: actError } = await supabase
          .from("activities")
          .upsert(
            {
              blog_post_id: postId,
              registration_enabled: form.registration_enabled,
              max_participants: form.registration_enabled ? parsedMax : null,
              starts_at: startsAtIso,
              location: form.location.trim() || null,
            },
            { onConflict: "blog_post_id" }
          );

        if (actError) throw new Error(actError.message);
      }

      // Subir imagen a través de Edge Function si el usuario seleccionó una nueva
      if (form.imageFile) {
        await uploadMedia({
          target: "blog",
          postId,
          file: form.imageFile,
          altText: imageAlt || title,
        });
      }

      setEditorOpen(false);
      setNotice(
        form.id
          ? t("Cambios guardados correctamente.")
          : t("Elemento creado en borrador. Sube una imagen si aún no tiene y pulsa Publicar.")
      );
      await loadPosts();
    } catch (err) {
      setFormError(err.message || t("No se pudo guardar el contenido."));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (post, nextStatus) => {
    setError("");
    setNotice("");
    setBusyId(post.id);
    try {
      await edgeFetch(`blog-posts/${post.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setNotice(t("Estado actualizado correctamente."));
      await loadPosts();
    } catch (err) {
      setError(err.message || t("No se pudo cambiar el estado del post."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await edgeFetch(`blog-posts/${deleteTarget.id}`, {
        method: "DELETE",
      });
      setDeleteTarget(null);
      setNotice(t("Elemento eliminado correctamente."));
      await loadPosts();
    } catch (err) {
      setError(err.message || t("No se pudo eliminar el elemento."));
    } finally {
      setDeleting(false);
    }
  };

  const openRegistrationsModal = async (post) => {
    setRegModalPost(post);
    setRegLoading(true);
    setRegError("");
    setRegData({ activity: extractActivity(post), registrations: [] });
    try {
      const data = await edgeFetch(`blog-posts/${post.id}/registrations`, {
        method: "GET",
      });
      setRegData({
        activity: data?.activity ?? extractActivity(post),
        registrations: data?.registrations ?? [],
      });
    } catch (err) {
      setRegError(err.message || t("No se pudo cargar la lista de inscritos."));
    } finally {
      setRegLoading(false);
    }
  };

  const handleRemoveRegistration = async (registrationId) => {
    if (!regModalPost) return;
    setRemovingRegId(registrationId);
    setRegError("");
    try {
      await edgeFetch(
        `blog-posts/${regModalPost.id}/registrations/${registrationId}`,
        { method: "DELETE" }
      );
      setRegData((prev) => ({
        ...prev,
        registrations: prev.registrations.filter((r) => r.id !== registrationId),
      }));
    } catch (err) {
      setRegError(err.message || t("No se pudo eliminar la inscripción."));
    } finally {
      setRemovingRegId(null);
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
              {
                value: "published",
                label: t("Publicados"),
              },
              {
                value: "draft",
                label: t("Borradores"),
              },
              {
                value: "archived",
                label: t("Archivados"),
              },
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
          {isAcademy ? t("Nueva actividad de Academy") : t("Nueva actividad / post")}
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
          {t("No hay publicaciones en")} {sectionTitle}.
        </Alert>
      ) : (
        <div className="admin-card-grid">
          {filteredPosts.map((post) => {
            const activity = extractActivity(post);
            const hasRegistration = Boolean(activity?.registration_enabled);
            const previewUrl = previews[post.id];
            const isBusy = busyId === post.id;

            return (
              <article key={post.id} className="admin-item-card">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={post.image_alt || post.title}
                    className="admin-thumb"
                    loading="lazy"
                  />
                ) : (
                  <div className="admin-thumb-placeholder">
                    <Group gap={6}>
                      <IconPhoto size={18} />
                      <span>{t("Sin imagen (obligatoria para publicar)")}</span>
                    </Group>
                  </div>
                )}

                <Group justify="space-between" gap="xs" wrap="nowrap">
                  <Group gap={6}>
                    <Badge color={statusColor(post.status)} variant="light" size="sm">
                      {statusLabel(post.status, t)}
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
                    {hasRegistration && (
                      <Badge
                        color="blue"
                        variant="light"
                        size="sm"
                        leftSection={<IconUsers size={11} />}
                      >
                        {t("Inscripción")}: {activity.max_participants} {t("plazas")}
                      </Badge>
                    )}
                  </Group>
                </Group>

                <div>
                  <Text fw={700} size="md" lineClamp={2}>
                    {post.title}
                  </Text>
                  {post.subtitle && (
                    <Text size="xs" fs="italic" c="dimmed" lineClamp={1}>
                      {post.subtitle}
                    </Text>
                  )}
                  <Text size="xs" c="dimmed" ff="monospace" mt={4}>
                    /{post.slug}
                  </Text>
                </div>

                <SafeMarkdown content={post.body} clamp />

                {Array.isArray(post.tags) && post.tags.length > 0 && (
                  <Group gap={6}>
                    {post.tags.map((tag) => (
                      <span key={tag} className="admin-tag-chip">
                        <span className="admin-tag-dot" aria-hidden="true" />
                        {tag}
                      </span>
                    ))}
                  </Group>
                )}

                {post.link_url && isSafeHttpUrl(post.link_url) && (
                  <a
                    href={post.link_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-ext-link"
                  >
                    <IconExternalLink size={13} aria-hidden="true" />
                    <span>{post.link_label || post.link_url}</span>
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

                    {hasRegistration && (
                      <Button
                        size="xs"
                        variant="light"
                        color="blue"
                        leftSection={<IconUsers size={14} />}
                        onClick={() => openRegistrationsModal(post)}
                      >
                        {t("Inscritos")}
                      </Button>
                    )}
                  </Group>

                  <Group gap={4}>
                    {post.status !== "published" && (
                      <Tooltip
                        label={
                          post.image_path
                            ? t("Publicar")
                            : t("Sube una imagen antes de publicar")
                        }
                      >
                        <ActionIcon
                          variant="light"
                          color="green"
                          loading={isBusy}
                          disabled={!post.image_path}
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

      {/* Modal Crear / Editar */}
      <Modal
        opened={editorOpen}
        onClose={() => !saving && setEditorOpen(false)}
        title={
          form.id
            ? `${t("Editar")} ${itemSingular}`
            : `${t("Crear")} ${itemSingular}`
        }
        size="lg"
      >
        <form onSubmit={handleSave}>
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

            <TextInput
              label={t("Slug (URL)")}
              required
              description={t("Minúsculas, números y guiones. Ej: taller-rust-2026")}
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
              label={t("Subtítulo (en cursiva / guiño, opcional)")}
              maxLength={220}
              value={form.subtitle}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setForm((prev) => ({ ...prev, subtitle: value }));
              }}
            />

            <Textarea
              label={t("Texto explicativo (Markdown)")}
              required
              minRows={5}
              autosize
              maxRows={12}
              value={form.body}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setForm((prev) => ({ ...prev, body: value }));
              }}
            />

            <Group grow align="flex-start">
              <TextInput
                label={t("Enlace de botón (opcional)")}
                placeholder="https://..."
                value={form.link_url}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({ ...prev, link_url: value }));
                }}
              />
              <TextInput
                label={t("Texto del botón (opcional)")}
                placeholder={t("Ver más")}
                maxLength={60}
                value={form.link_label}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({ ...prev, link_label: value }));
                }}
              />
            </Group>

            <TextInput
              label={t("Etiquetas (separadas por comas)")}
              placeholder="ctf, python, taller"
              value={form.tagsText}
              onChange={(e) => {
                const value = e.currentTarget.value;
                setForm((prev) => ({ ...prev, tagsText: value }));
              }}
            />

            <Group grow align="flex-start">
              <FileInput
                label={t("Foto de portada (JPEG/PNG/WebP/AVIF, máx. 5 MiB)")}
                placeholder={t("Seleccionar imagen...")}
                accept="image/jpeg,image/png,image/webp,image/avif"
                clearable
                value={form.imageFile}
                onChange={(file) => setForm((prev) => ({ ...prev, imageFile: file }))}
              />
              <TextInput
                label={t("Texto alternativo de la imagen")}
                maxLength={240}
                value={form.image_alt}
                onChange={(e) => {
                  const value = e.currentTarget.value;
                  setForm((prev) => ({ ...prev, image_alt: value }));
                }}
              />
            </Group>

            <Switch
              label={t("Fijar tarjeta al inicio")}
              checked={form.is_pinned}
              onChange={(e) => {
                const checked = e.currentTarget.checked;
                setForm((prev) => ({ ...prev, is_pinned: checked }));
              }}
            />

            <Divider label={t("Inscripción a la actividad")} labelPosition="left" my="xs" />

            <Switch
              label={t("¿La gente se puede apuntar a esta actividad?")}
              checked={form.registration_enabled}
              onChange={(e) => {
                const checked = e.currentTarget.checked;
                setForm((prev) => ({
                  ...prev,
                  registration_enabled: checked,
                  max_participants: checked ? prev.max_participants || 20 : prev.max_participants,
                }));
              }}
            />

            {form.registration_enabled && (
              <Stack gap="sm" pl="sm" style={{ borderLeft: "2px solid var(--accent)" }}>
                <NumberInput
                  label={t("Límite de plazas")}
                  required
                  min={1}
                  max={5000}
                  allowDecimal={false}
                  value={form.max_participants}
                  onChange={(val) =>
                    setForm((prev) => ({ ...prev, max_participants: val }))
                  }
                />
                <Group grow>
                  <TextInput
                    label={t("Fecha y hora (opcional)")}
                    type="datetime-local"
                    value={form.starts_at}
                    onChange={(e) => {
                      const value = e.currentTarget.value;
                      setForm((prev) => ({ ...prev, starts_at: value }));
                    }}
                  />
                  <TextInput
                    label={t("Ubicación (opcional)")}
                    placeholder="Aula 3001 / Sala Core Dumped"
                    maxLength={200}
                    value={form.location}
                    onChange={(e) => {
                      const value = e.currentTarget.value;
                      setForm((prev) => ({ ...prev, location: value }));
                    }}
                  />
                </Group>
              </Stack>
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

      {/* Modal Eliminar post */}
      <Modal
        opened={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={t("Confirmar eliminación")}
      >
        <Stack gap="md">
          <Text size="sm">
            {t("¿Seguro que quieres eliminar")} <strong>{deleteTarget?.title}</strong>?{" "}
            {t("Se borrarán también su imagen en Storage y sus inscripciones.")}
          </Text>
          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              {t("Cancelar")}
            </Button>
            <Button color="red" loading={deleting} onClick={handleDelete}>
              {t("Eliminar definitivamente")}
            </Button>
          </Group>
        </Stack>
      </Modal>

      {/* Modal Personas Inscritas */}
      <Modal
        opened={Boolean(regModalPost)}
        onClose={() => setRegModalPost(null)}
        title={`${t("Personas inscritas")} · ${regModalPost?.title || ""}`}
        size="lg"
      >
        <Stack gap="md">
          {regData.activity && (
            <Group gap="xs">
              <Badge color={regData.activity.registration_enabled ? "green" : "gray"}>
                {regData.activity.registration_enabled
                  ? t("Inscripciones abiertas")
                  : t("Inscripciones cerradas")}
              </Badge>
              {regData.activity.max_participants && (
                <Badge color="blue" variant="light">
                  {regData.registrations.length} / {regData.activity.max_participants}{" "}
                  {t("plazas")}
                </Badge>
              )}
              {regData.activity.location && (
                <Text size="xs" c="dimmed">
                  {regData.activity.location}
                </Text>
              )}
            </Group>
          )}

          {regError && (
            <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
              {regError}
            </Alert>
          )}

          {regLoading ? (
            <Group justify="center" py="lg">
              <Loader size="sm" color="green" />
            </Group>
          ) : regData.registrations.length === 0 ? (
            <Alert color="gray" variant="light">
              {t("Todavía no hay personas inscritas en esta actividad.")}
            </Alert>
          ) : (
            <div className="admin-table-wrap">
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t("Nombre")}</Table.Th>
                    <Table.Th>{t("Correo")}</Table.Th>
                    <Table.Th>{t("Fecha")}</Table.Th>
                    <Table.Th style={{ textAlign: "right" }}>{t("Acción")}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {regData.registrations.map((reg) => (
                    <Table.Tr key={reg.id}>
                      <Table.Td>
                        <Text size="sm" fw={500}>
                          {reg.display_name}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" ff="monospace">
                          {reg.email || "—"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c="dimmed">
                          {formatDateTime(reg.registered_at)}
                        </Text>
                      </Table.Td>
                      <Table.Td style={{ textAlign: "right" }}>
                        <Button
                          size="xs"
                          color="red"
                          variant="light"
                          leftSection={<IconUserMinus size={14} />}
                          loading={removingRegId === reg.id}
                          onClick={() => handleRemoveRegistration(reg.id)}
                        >
                          {t("Eliminar")}
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </div>
          )}
        </Stack>
      </Modal>
    </Stack>
  );
}
