import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Alert, Button, Container, Group, Text, TextInput } from "@mantine/core";
import {
  IconAlertCircle,
  IconRefresh,
  IconRotateClockwise,
  IconSearch,
} from "@tabler/icons-react";

import TerminalTypingTitle from "../../components/Animaciones/TerminalTypingTitle";
import Window from "../../components/ui/Window";
import HemerotecaCard from "./HemerotecaCard";
import HemerotecaModal from "./HemerotecaModal";
import {
  HemerotecaPageSkeleton,
  useDelayedLoading,
} from "../../common/Loading/Loading";
import { useAuth } from "../../context/AuthContext";
import { T, msg, useLang, usePageTitle } from "../../i18n/lang";
import { encodeSlug, getLocalizedField } from "../../utils/contentHelpers";
import { fetchPublishedHemeroteca } from "../../utils/services/publicContent";
import "./Hemeroteca.css";

function extractYear(post) {
  const raw = post.event_date || post.published_at;
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return String(date.getFullYear());
}

export default function Hemeroteca() {
  const { lang, t } = useLang();
  const navigate = useNavigate();
  const { slug } = useParams();
  const { isConfigured } = useAuth();
  usePageTitle(msg("Hemeroteca | CoreDumped"));

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedYear, setSelectedYear] = useState("all");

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
      const data = await fetchPublishedHemeroteca();
      setPosts(data);
    } catch (err) {
      setError(err.message || t("No se pudo cargar la Hemeroteca."));
    } finally {
      setLoading(false);
    }
  }, [isConfigured, t]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const years = useMemo(() => {
    const yearSet = new Set();
    for (const post of posts) {
      const y = extractYear(post);
      if (y) yearSet.add(y);
    }
    return [...yearSet].sort((a, b) => Number(b) - Number(a));
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return posts.filter((post) => {
      if (selectedYear !== "all" && extractYear(post) !== selectedYear) {
        return false;
      }
      if (!query) return true;

      const captions = (post.photos || []).map((p) => p.caption).filter(Boolean);
      const haystack = [
        getLocalizedField(post, "title", lang),
        getLocalizedField(post, "description", lang),
        ...captions,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [posts, selectedYear, search, lang]);

  const selectedPost = useMemo(() => {
    if (!slug) return null;
    return posts.find((item) => item.slug === slug) || null;
  }, [posts, slug]);

  const slugNotFound = Boolean(slug && !loading && !error && !selectedPost);
  const hasFilters = Boolean(search.trim() || selectedYear !== "all");

  const openModal = (post) => {
    navigate(`/hemeroteca/${encodeSlug(post.slug)}`, { preventScrollReset: true });
  };

  const closeModal = () => {
    navigate("/hemeroteca", { preventScrollReset: true });
  };

  const resetFilters = () => {
    setSearch("");
    setSelectedYear("all");
  };

  if (loading && showSkeleton) {
    return <HemerotecaPageSkeleton />;
  }

  return (
    <section id="hemeroteca-page">
      <Container size="xl" py="xl" pb={120}>
        <TerminalTypingTitle>
          <T>Hemeroteca</T>
        </TerminalTypingTitle>

        <p className="lead intro">
          <T>
            Archivo visual de competiciones, hackathons, talleres y momentos de Core Dumped.
          </T>
        </p>

        {slugNotFound && (
          <Alert
            color="yellow"
            variant="light"
            icon={<IconAlertCircle size={18} />}
            mb="lg"
            title={t("No se encontró el álbum solicitado.")}
          >
            <Group justify="space-between" align="center" gap="sm" wrap="wrap">
              <Text size="sm">
                {t("Es posible que el álbum se haya archivado o que el enlace no sea válido.")}
              </Text>
              <Button size="xs" variant="light" color="green" onClick={closeModal}>
                {t("Volver a Hemeroteca")}
              </Button>
            </Group>
          </Alert>
        )}

        {error ? (
          <Window title="hemeroteca@coredumped.es">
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
          <Window title="hemeroteca@coredumped.es">
            <ul className="terminal-log">
              <li className="is-cmd">
                <span aria-hidden="true">$</span>
                ls -la /hemeroteca
              </li>
              <li className="is-out">
                <span aria-hidden="true">&gt;</span>
                {t("Todavía no hay álbumes publicados en la Hemeroteca.")}
              </li>
            </ul>
          </Window>
        ) : (
          <>
            <div className="content-toolbar">
              <div className="content-toolbar-row">
                <div className="content-view-tabs" role="tablist" aria-label={t("Filtrar por año")}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedYear === "all"}
                    className={`content-view-tab${selectedYear === "all" ? " is-active" : ""}`}
                    onClick={() => setSelectedYear("all")}
                  >
                    <span>{t("Todos")}</span>
                    <span className="content-view-tab-count">({posts.length})</span>
                  </button>

                  {years.map((year) => (
                    <button
                      key={year}
                      type="button"
                      role="tab"
                      aria-selected={selectedYear === year}
                      className={`content-view-tab${selectedYear === year ? " is-active" : ""}`}
                      onClick={() => setSelectedYear(year)}
                    >
                      <span>{year}</span>
                    </button>
                  ))}
                </div>

                <TextInput
                  value={search}
                  onChange={(e) => setSearch(e.currentTarget.value)}
                  placeholder={t("Buscar evento o pie de foto...")}
                  leftSection={<IconSearch size={15} stroke={1.6} />}
                  classNames={{ input: "content-search-input" }}
                  style={{ flex: "1 1 240px", maxWidth: 360 }}
                  aria-label={t("Buscar en Hemeroteca")}
                />
              </div>
            </div>

            {filteredPosts.length === 0 ? (
              <Window title="hemeroteca@coredumped.es">
                <div className="window-content">
                  <Text size="sm" c="dimmed">
                    {t("No hay álbumes que coincidan con tu búsqueda.")}
                  </Text>
                  {hasFilters && (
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
              <div className="hemeroteca-grid">
                {filteredPosts.map((post) => (
                  <HemerotecaCard
                    key={post.id}
                    post={post}
                    onOpen={openModal}
                    modalOpen={Boolean(selectedPost)}
                  />
                ))}
              </div>
            )}
          </>
        )}

        <HemerotecaModal
          post={selectedPost}
          opened={Boolean(selectedPost)}
          onClose={closeModal}
        />
      </Container>
    </section>
  );
}
