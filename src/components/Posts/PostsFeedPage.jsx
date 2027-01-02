import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ActionIcon, Alert, Button, Container, Group, Text, TextInput } from "@mantine/core";
import {
  IconAlertCircle,
  IconCheck,
  IconLogin,
  IconRefresh,
  IconRotateClockwise,
  IconSearch,
  IconX,
} from "@tabler/icons-react";

import TerminalTypingTitle from "../Animaciones/TerminalTypingTitle";
import Window from "../ui/Window";
import PostCard from "./PostCard";
import PostDetailModal from "./PostDetailModal";
import { PostsPageSkeleton, useDelayedLoading } from "../../common/Loading/Loading";
import { useAuth } from "../../context/AuthContext";
import { T, msg, useLang, usePageTitle } from "../../i18n/lang";
import { encodeSlug, getLocalizedField } from "../../utils/contentHelpers";
import {
  fetchMyActivityRegistrations,
  fetchPublishedPosts,
  registerForActivity,
  unregisterFromActivity,
} from "../../utils/services/publicContent";
import "./PostsFeed.css";

const SECTION_COPY = {
  academy: {
    pageTitle: msg("Academies | CoreDumped"),
    heading: msg("Academies"),
    lead: msg(
      "Talleres prácticos, cursos y sesiones técnicas impartidas por miembros de Core Dumped. Apúntate y aprende haciendo."
    ),
    windowTitle: "academies@coredumped.es",
    emptyMessage: msg("Todavía no hay sesiones publicadas en Academies."),
    notFoundMessage: msg("No se encontró la actividad de Academy solicitada."),
  },
  blog: {
    pageTitle: msg("Blog | CoreDumped"),
    heading: msg("Blog"),
    lead: msg(
      "Crónicas, artículos técnicos, anuncios y actividades abiertas de la asociación."
    ),
    windowTitle: "blog@coredumped.es",
    emptyMessage: msg("Todavía no hay publicaciones en el Blog."),
    notFoundMessage: msg("No se encontró la publicación del Blog solicitada."),
  },
};

export default function PostsFeedPage({ category = "blog", basePath = "blog" }) {
  const { lang, t } = useLang();
  const navigate = useNavigate();
  const { slug } = useParams();
  const { user, isConfigured } = useAuth();

  const copy = SECTION_COPY[category] || SECTION_COPY.blog;
  usePageTitle(copy.pageTitle);

  const [posts, setPosts] = useState([]);
  const [registeredIds, setRegisteredIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeView, setActiveView] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedTags, setSelectedTags] = useState([]);

  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");

  const { showSkeleton } = useDelayedLoading(loading);

  const loadFeed = useCallback(async () => {
    if (!isConfigured) {
      setError(t("Supabase no está configurado en este entorno."));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const [loadedPosts, myRegs] = await Promise.all([
        fetchPublishedPosts(category),
        user?.id ? fetchMyActivityRegistrations(user.id).catch(() => []) : Promise.resolve([]),
      ]);
      setPosts(loadedPosts);
      setRegisteredIds(new Set(myRegs.map((r) => r.activity_id)));
    } catch (err) {
      setError(err.message || t("No se pudo cargar el contenido."));
    } finally {
      setLoading(false);
    }
  }, [category, isConfigured, t, user?.id]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  useEffect(() => {
    setActionError("");
    setActionNotice("");
  }, [slug]);

  const allTags = useMemo(() => {
    const tagSet = new Set();
    for (const post of posts) {
      if (Array.isArray(post.tags)) {
        for (const tag of post.tags) {
          if (tag) tagSet.add(tag);
        }
      }
    }
    return [...tagSet].sort((a, b) => a.localeCompare(b));
  }, [posts]);

  const counts = useMemo(() => {
    let openRegistration = 0;
    let mine = 0;
    for (const post of posts) {
      if (post.activity?.registration_enabled) openRegistration += 1;
      if (post.activity?.id && registeredIds.has(post.activity.id)) mine += 1;
    }
    return {
      all: posts.length,
      open: openRegistration,
      mine,
    };
  }, [posts, registeredIds]);

  const filteredPosts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeView === "open" && !post.activity?.registration_enabled) {
        return false;
      }
      if (
        activeView === "mine" &&
        (!post.activity?.id || !registeredIds.has(post.activity.id))
      ) {
        return false;
      }
      if (
        selectedTags.length > 0 &&
        !selectedTags.every((tag) => (post.tags || []).includes(tag))
      ) {
        return false;
      }
      if (!query) return true;

      const haystack = [
        getLocalizedField(post, "title", lang),
        getLocalizedField(post, "subtitle", lang),
        getLocalizedField(post, "body", lang),
        post.activity?.location,
        post.author?.display_name,
        ...(post.tags || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [posts, activeView, registeredIds, selectedTags, search, lang]);

  const selectedPost = useMemo(() => {
    if (!slug) return null;
    return posts.find((item) => item.slug === slug) || null;
  }, [posts, slug]);

  const slugNotFound = Boolean(slug && !loading && !error && !selectedPost);

  const hasActiveFilters = Boolean(
    search.trim() || selectedTags.length > 0 || activeView !== "all"
  );

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const resetFilters = () => {
    setActiveView("all");
    setSearch("");
    setSelectedTags([]);
  };

  const openPostModal = (post) => {
    navigate(`/${basePath}/${encodeSlug(post.slug)}`, { preventScrollReset: true });
  };

  const closePostModal = () => {
    navigate(`/${basePath}`, { preventScrollReset: true });
  };

  const applySeatDelta = (activityId, deltaRegistered) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.activity?.id !== activityId) return post;
        const max =
          post.seatInfo?.max_participants ?? post.activity.max_participants ?? null;
        if (!post.seatInfo) return post;
        const nextRegistered = Math.max(
          0,
          (post.seatInfo.registered_count ?? 0) + deltaRegistered
        );
        const nextRemaining =
          typeof max === "number" ? Math.max(max - nextRegistered, 0) : null;
        return {
          ...post,
          seatInfo: {
            ...post.seatInfo,
            registered_count: nextRegistered,
            remaining_seats: nextRemaining,
          },
        };
      })
    );
  };

  const handleRegister = async (activityId) => {
    if (!user?.id) return;
    setActionBusy(true);
    setActionError("");
    setActionNotice("");
    try {
      await registerForActivity(activityId);
      setRegisteredIds((prev) => new Set([...prev, activityId]));
      applySeatDelta(activityId, 1);
      setActionNotice(t("Inscripción confirmada. Puedes gestionarla aquí o en Mi cuenta."));
    } catch (err) {
      setActionError(err.message || t("No se pudo completar la inscripción."));
    } finally {
      setActionBusy(false);
    }
  };

  const handleUnregister = async (activityId) => {
    if (!user?.id) return;
    setActionBusy(true);
    setActionError("");
    setActionNotice("");
    try {
      await unregisterFromActivity(activityId, user.id);
      setRegisteredIds((prev) => {
        const next = new Set(prev);
        next.delete(activityId);
        return next;
      });
      applySeatDelta(activityId, -1);
      setActionNotice(t("Has cancelado tu inscripción y la plaza ha quedado libre."));
    } catch (err) {
      setActionError(err.message || t("No se pudo cancelar la inscripción."));
    } finally {
      setActionBusy(false);
    }
  };

  if (loading && showSkeleton) {
    return <PostsPageSkeleton />;
  }

  return (
    <section id={`${basePath}-page`} className="posts-feed-page">
      <Container size="xl" py="xl" pb={120}>
        <TerminalTypingTitle>
          <T>{copy.heading}</T>
        </TerminalTypingTitle>

        <p className="lead intro">{t(copy.lead)}</p>

        {slugNotFound && (
          <Alert
            color="yellow"
            variant="light"
            icon={<IconAlertCircle size={18} />}
            mb="lg"
            title={t(copy.notFoundMessage)}
          >
            <Group justify="space-between" align="center" gap="sm" wrap="wrap">
              <Text size="sm">
                {t("Es posible que la publicación se haya archivado o que el enlace no sea válido.")}
              </Text>
              <Button size="xs" variant="light" color="green" onClick={closePostModal}>
                {t("Volver al listado")}
              </Button>
            </Group>
          </Alert>
        )}

        {error ? (
          <Window title={copy.windowTitle}>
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
                onClick={loadFeed}
              >
                {t("Reintentar")}
              </Button>
            </div>
          </Window>
        ) : !loading && posts.length === 0 ? (
          <Window title={copy.windowTitle}>
            <ul className="terminal-log">
              <li className="is-cmd">
                <span aria-hidden="true">$</span>
                ls -la /{basePath}
              </li>
              <li className="is-out">
                <span aria-hidden="true">&gt;</span>
                {t(copy.emptyMessage)}
              </li>
            </ul>
          </Window>
        ) : (
          <>
            <div className="content-toolbar">
              <div className="content-toolbar-row">
                <div className="content-view-tabs" role="tablist" aria-label={t("Filtrar vista")}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === "all"}
                    className={`content-view-tab${activeView === "all" ? " is-active" : ""}`}
                    onClick={() => setActiveView("all")}
                  >
                    <span>{t("Todos")}</span>
                    <span className="content-view-tab-count">({counts.all})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === "open"}
                    className={`content-view-tab${activeView === "open" ? " is-active" : ""}`}
                    onClick={() => setActiveView("open")}
                  >
                    <span>{t("Con inscripción abierta")}</span>
                    <span className="content-view-tab-count">({counts.open})</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeView === "mine"}
                    className={`content-view-tab${activeView === "mine" ? " is-active" : ""}`}
                    onClick={() => setActiveView("mine")}
                  >
                    <span>{t("Mis inscripciones")}</span>
                    <span className="content-view-tab-count">({counts.mine})</span>
                  </button>
                </div>

                <TextInput
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                  placeholder={t("Buscar por título, tema o aula...")}
                  leftSection={<IconSearch size={15} stroke={1.6} />}
                  rightSection={
                    search.trim() ? (
                      <ActionIcon
                        size="sm"
                        variant="subtle"
                        color="gray"
                        aria-label={t("Limpiar búsqueda")}
                        onClick={() => setSearch("")}
                      >
                        <IconX size={14} />
                      </ActionIcon>
                    ) : null
                  }
                  classNames={{
                    input: `content-search-input${search.trim() ? " content-search-input--active" : ""}`,
                  }}
                  style={{ flex: "1 1 240px", maxWidth: 360 }}
                  aria-label={t("Buscar publicaciones")}
                />
              </div>

              {allTags.length > 0 && (
                <div className="posts-tags-bar" role="group" aria-label={t("Filtrar por etiquetas")}>
                  {allTags.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        className={`admin-tag-chip admin-tag-chip--interactive${active ? " admin-tag-chip--active" : ""}`}
                        onClick={() => toggleTag(tag)}
                        aria-pressed={active}
                      >
                        {active ? (
                          <IconCheck size={12} stroke={2.6} aria-hidden="true" />
                        ) : (
                          <span className="admin-tag-dot" aria-hidden="true" />
                        )}
                        <span>{tag}</span>
                        {active && <IconX size={11} stroke={2.4} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {hasActiveFilters && (
                <div className="posts-active-filters-bar">
                  <div className="posts-active-filters-list">
                    <Text size="xs" c="dimmed" ff="monospace">
                      {t("Filtros activos")}:
                    </Text>

                    {activeView !== "all" && (
                      <button
                        type="button"
                        className="posts-active-filter-pill"
                        onClick={() => setActiveView("all")}
                      >
                        <span>
                          {activeView === "open"
                            ? t("Con inscripción abierta")
                            : t("Mis inscripciones")}
                        </span>
                        <IconX size={12} aria-hidden="true" />
                      </button>
                    )}

                    {selectedTags.map((tag) => (
                      <button
                        key={`active-${tag}`}
                        type="button"
                        className="posts-active-filter-pill"
                        onClick={() => toggleTag(tag)}
                      >
                        <span>#{tag}</span>
                        <IconX size={12} aria-hidden="true" />
                      </button>
                    ))}

                    {search.trim() && (
                      <button
                        type="button"
                        className="posts-active-filter-pill"
                        onClick={() => setSearch("")}
                      >
                        <span>&ldquo;{search.trim()}&rdquo;</span>
                        <IconX size={12} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <Group gap="sm" wrap="wrap">
                    <Text size="xs" c="dimmed" ff="monospace">
                      {filteredPosts.length} / {posts.length}
                    </Text>
                    <Button
                      size="compact-xs"
                      variant="light"
                      color="green"
                      leftSection={<IconRotateClockwise size={13} />}
                      onClick={resetFilters}
                    >
                      {t("Limpiar filtros")}
                    </Button>
                  </Group>
                </div>
              )}
            </div>

            {activeView === "mine" && !user ? (
              <Window title={copy.windowTitle}>
                <div className="window-content">
                  <Text size="sm" c="dimmed">
                    {t("Inicia sesión para ver las actividades en las que estás inscrito.")}
                  </Text>
                  <Button
                    component={Link}
                    to={`/login?redirect=${encodeURIComponent(`/${basePath}`)}`}
                    color="green"
                    leftSection={<IconLogin size={16} />}
                  >
                    {t("Iniciar sesión")}
                  </Button>
                </div>
              </Window>
            ) : filteredPosts.length === 0 ? (
              <Window title={copy.windowTitle}>
                <div className="window-content">
                  <Text size="sm" c="dimmed">
                    {activeView === "mine"
                      ? t("Todavía no te has apuntado a ninguna actividad en esta sección.")
                      : t("No hay publicaciones que coincidan con los filtros actuales.")}
                  </Text>
                  {hasActiveFilters && (
                    <Button
                      size="xs"
                      variant="light"
                      color="green"
                      leftSection={<IconRotateClockwise size={14} />}
                      onClick={resetFilters}
                    >
                      {t("Limpiar filtros")}
                    </Button>
                  )}
                </div>
              </Window>
            ) : (
              <div className="posts-grid">
                {filteredPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    activeTags={selectedTags}
                    isRegistered={Boolean(
                      post.activity?.id && registeredIds.has(post.activity.id)
                    )}
                    onOpen={openPostModal}
                  />
                ))}
              </div>
            )}
          </>
        )}

        <PostDetailModal
          post={selectedPost}
          opened={Boolean(selectedPost)}
          onClose={closePostModal}
          basePath={basePath}
          user={user}
          isRegistered={Boolean(
            selectedPost?.activity?.id && registeredIds.has(selectedPost.activity.id)
          )}
          busy={actionBusy}
          actionError={actionError}
          actionNotice={actionNotice}
          onRegister={handleRegister}
          onUnregister={handleUnregister}
        />
      </Container>
    </section>
  );
}
