import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar, Card, Container, SimpleGrid, Skeleton } from "@mantine/core";
import "./Loading.css";

const DEV_SLOW_STORAGE_KEY = "core_dev_slow";
const DEFAULT_DEV_SLOW_MS = 2500;
const DEFAULT_SKELETON_DELAY_MS = 150;

/**
 * Simulador de red lenta exclusivamente en modo desarrollo (`vite dev`).
 * Se activa con `?slow=1` o `?slow=2500` y se desactiva con `?slow=0` o `?slow=off`.
 * En producción (`import.meta.env.DEV === false`) devuelve siempre 0 y se elimina en build.
 */
export function getDevSlowDelay(kind = "media") {
  if (!import.meta.env.DEV || typeof window === "undefined") return 0;

  let baseMs = 0;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("slow")) {
      const raw = (params.get("slow") ?? "").trim().toLowerCase();
      if (raw === "0" || raw === "false" || raw === "off") {
        sessionStorage.removeItem(DEV_SLOW_STORAGE_KEY);
        return 0;
      }
      const parsed = Number(raw);
      baseMs = Number.isFinite(parsed) && parsed >= 100 ? parsed : DEFAULT_DEV_SLOW_MS;
      sessionStorage.setItem(DEV_SLOW_STORAGE_KEY, String(baseMs));
    } else {
      const stored = sessionStorage.getItem(DEV_SLOW_STORAGE_KEY);
      if (stored) {
        const parsed = Number(stored);
        if (Number.isFinite(parsed) && parsed >= 100) {
          baseMs = parsed;
        }
      }
    }
  } catch {
    return 0;
  }

  if (baseMs <= 0) return 0;

  if (kind === "chunk") return Math.round(baseMs * 0.45);
  if (kind === "catalog" || kind === "auth") return Math.round(baseMs * 0.65);
  return baseMs;
}

/**
 * Retrasa la aparición del esqueleto `delayMs` milisegundos.
 * Si la carga termina antes (internet normal o caché), `showSkeleton` nunca pasa a true.
 */
export function useDelayedLoading(isLoading, delayMs = DEFAULT_SKELETON_DELAY_MS) {
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [wasSlow, setWasSlow] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setShowSkeleton(false);
      return;
    }

    const timer = setTimeout(() => {
      setShowSkeleton(true);
      setWasSlow(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isLoading, delayMs]);

  return { showSkeleton, wasSlow };
}

export function CoreSkeleton({ className = "", ...props }) {
  return (
    <Skeleton
      className={`core-skeleton ${className}`.trim()}
      {...props}
    />
  );
}

export function DelayedBlock({ delay = DEFAULT_SKELETON_DELAY_MS, className = "", children }) {
  return (
    <div
      className={`core-delayed-skeleton ${className}`.trim()}
      style={{ "--core-skeleton-delay": `${delay}ms` }}
    >
      {children}
    </div>
  );
}

export function SkeletonImage({
  src,
  alt = "",
  className = "",
  imgClassName = "",
  style,
  imgStyle,
  fit = "cover",
  height,
  width,
  radius,
  loading,
  onClick,
  onLoad,
  onError,
  ...imgProps
}) {
  const imgRef = useRef(null);
  const timerRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  const isPending = Boolean(src) && !loaded && !errored;
  const { showSkeleton, wasSlow } = useDelayedLoading(isPending, DEFAULT_SKELETON_DELAY_MS);

  const finishLoad = useCallback(
    (event) => {
      const devDelay = getDevSlowDelay("media");
      if (devDelay > 0) {
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setLoaded(true);
          onLoad?.(event);
        }, devDelay);
        return;
      }
      setLoaded(true);
      onLoad?.(event);
    },
    [onLoad]
  );

  useLayoutEffect(() => {
    clearTimeout(timerRef.current);
    setErrored(false);

    const img = imgRef.current;
    const devDelay = getDevSlowDelay("media");

    if (!src) {
      setLoaded(true);
      return;
    }

    if (img && img.complete && img.naturalWidth > 0) {
      if (devDelay > 0) {
        setLoaded(false);
        timerRef.current = setTimeout(() => {
          setLoaded(true);
        }, devDelay);
      } else {
        setLoaded(true);
      }
    } else {
      setLoaded(false);
    }

    return () => clearTimeout(timerRef.current);
  }, [src]);

  const handleError = (event) => {
    clearTimeout(timerRef.current);
    setErrored(true);
    onError?.(event);
  };

  const containerStyle = {
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(radius !== undefined ? { borderRadius: radius } : {}),
    ...style,
  };

  const computedImgClassName = [
    "core-skeleton-image__img",
    !loaded && !errored ? "core-skeleton-image__img--hidden" : "",
    wasSlow ? "core-skeleton-image__img--fade" : "",
    imgClassName,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={`core-skeleton-image ${className}`.trim()}
      style={containerStyle}
      onClick={onClick}
    >
      {showSkeleton && isPending && (
        <CoreSkeleton
          className="core-skeleton-image__overlay"
          w="100%"
          h="100%"
          radius={0}
          aria-hidden="true"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        className={computedImgClassName}
        style={{ objectFit: fit, ...imgStyle }}
        onLoad={finishLoad}
        onError={handleError}
        {...imgProps}
      />
    </span>
  );
}

export const SkeletonAvatar = forwardRef(function SkeletonAvatar(
  { src, className = "", imageProps, ...props },
  ref
) {
  const timerRef = useRef(null);
  const imgNodeRef = useRef(null);
  const [loaded, setLoaded] = useState(!src);
  const [errored, setErrored] = useState(false);

  const isPending = Boolean(src) && !loaded && !errored;
  const { showSkeleton } = useDelayedLoading(isPending, DEFAULT_SKELETON_DELAY_MS);

  const markLoaded = useCallback(() => {
    const devDelay = getDevSlowDelay("media");
    if (devDelay > 0) {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setLoaded(true);
      }, devDelay);
      return;
    }
    setLoaded(true);
  }, []);

  useLayoutEffect(() => {
    clearTimeout(timerRef.current);
    setErrored(false);

    if (!src) {
      setLoaded(true);
      return;
    }

    const img = imgNodeRef.current;
    const devDelay = getDevSlowDelay("media");

    if (img && img.complete && img.naturalWidth > 0) {
      if (devDelay > 0) {
        setLoaded(false);
        timerRef.current = setTimeout(() => {
          setLoaded(true);
        }, devDelay);
      } else {
        setLoaded(true);
      }
    } else {
      setLoaded(false);
    }

    return () => clearTimeout(timerRef.current);
  }, [src]);

  const setImgRef = useCallback((node) => {
    imgNodeRef.current = node;
    const externalRef = imageProps?.ref;
    if (typeof externalRef === "function") {
      externalRef(node);
    } else if (externalRef && typeof externalRef === "object") {
      externalRef.current = node;
    }
  }, [imageProps]);

  const mergedImageProps = {
    ...imageProps,
    ref: setImgRef,
    onLoad: (event) => {
      markLoaded();
      imageProps?.onLoad?.(event);
    },
    onError: (event) => {
      clearTimeout(timerRef.current);
      setErrored(true);
      imageProps?.onError?.(event);
    },
  };

  return (
    <Avatar
      ref={ref}
      src={src}
      className={`${className} ${showSkeleton && isPending ? "core-avatar-loading" : ""}`.trim()}
      imageProps={mergedImageProps}
      {...props}
    />
  );
});

/* ---------- Esqueletos específicos por página y bloque ---------- */

export function ConocenosSkeleton() {
  return (
    <Container size="xl" py="xl" pb={120} aria-busy="true">
      <CoreSkeleton h={38} w="min(100%, 460px)" radius="sm" mb="md" />

      <div className="core-conocenos-skeleton-section">
        <div className="core-conocenos-skeleton-grid">
          <div className="core-conocenos-skeleton-text">
            <CoreSkeleton h={48} w="72%" radius="sm" />
            <CoreSkeleton h={18} w="95%" radius="sm" />
            <CoreSkeleton h={18} w="86%" radius="sm" />
            <CoreSkeleton h={18} w="64%" radius="sm" />

            <div className="core-conocenos-skeleton-list">
              {[0, 1, 2].map((row) => (
                <div key={row} className="core-conocenos-skeleton-list-row">
                  <CoreSkeleton h={16} w="75%" radius="sm" />
                  <CoreSkeleton h={16} w="90%" radius="sm" />
                </div>
              ))}
            </div>
          </div>

          <div className="core-conocenos-skeleton-collage" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map((tile) => (
              <div key={tile} className="core-conocenos-skeleton-tile">
                <CoreSkeleton h="100%" w="100%" radius={0} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Container>
  );
}

export function ProyectoCardSkeleton() {
  return (
    <div className="core-project-skeleton-card project-card--skeleton" aria-hidden="true">
      <div className="core-project-skeleton-row">
        <CoreSkeleton h={16} w={76} radius="xl" />
        <CoreSkeleton h={16} w={118} radius="sm" />
      </div>

      <div className="core-project-skeleton-body">
        <CoreSkeleton h={22} w="74%" radius="sm" />
        <CoreSkeleton h={15} w="100%" radius="sm" />
        <CoreSkeleton h={15} w="88%" radius="sm" />
        <CoreSkeleton h={14} w="52%" radius="sm" />

        <div className="core-project-skeleton-tags">
          <CoreSkeleton h={22} w={56} radius="xs" />
          <CoreSkeleton h={22} w={68} radius="xs" />
          <CoreSkeleton h={22} w={48} radius="xs" />
        </div>
      </div>

      <div className="core-project-skeleton-footer">
        <div className="core-project-skeleton-row">
          <CoreSkeleton circle h={24} />
          <CoreSkeleton h={14} w={88} radius="sm" />
        </div>
        <CoreSkeleton h={24} w={68} radius="sm" />
      </div>
    </div>
  );
}

export function TablonCatalogSkeleton({ count = 6 }) {
  return (
    <div aria-busy="true">
      <div className="tablon-toolbar" aria-hidden="true">
        <div className="tablon-toolbar-top">
          <CoreSkeleton h={40} w="min(100%, 280px)" radius="md" />
          <CoreSkeleton h={16} w={180} radius="sm" />
        </div>
        <div className="tablon-filters">
          <CoreSkeleton h={36} w="100%" radius="md" />
          <CoreSkeleton h={36} w="100%" radius="md" />
          <CoreSkeleton h={36} w="100%" radius="md" />
          <CoreSkeleton h={36} w="100%" radius="md" />
        </div>
      </div>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing={16}>
        {Array.from({ length: count }, (_, idx) => (
          <ProyectoCardSkeleton key={idx} />
        ))}
      </SimpleGrid>
    </div>
  );
}

export function TablonPageSkeleton() {
  return (
    <section id="tablon-page" aria-busy="true">
      <Container size="xl" py="xl" pb={120}>
        <CoreSkeleton h={38} w={180} radius="sm" mb="lg" />

        <div className="tablon-header" aria-hidden="true">
          <CoreSkeleton h={22} w="min(100%, 520px)" radius="sm" />
          <div className="tablon-header-actions">
            <CoreSkeleton h={22} w={140} radius="sm" />
            <CoreSkeleton h={22} w={160} radius="sm" />
          </div>
        </div>

        <TablonCatalogSkeleton count={6} />
      </Container>
    </section>
  );
}

export function ProductoCardSkeleton() {
  return (
    <Card withBorder radius="md" padding="md" className="core-product-skeleton-card" aria-hidden="true">
      <Card.Section>
        <CoreSkeleton h={210} w="100%" radius={0} />
      </Card.Section>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "0.85rem" }}>
        <CoreSkeleton h={20} w="58%" radius="sm" />
        <CoreSkeleton h={22} w={64} radius="xl" />
      </div>
      <CoreSkeleton h={14} w="100%" radius="sm" mt="xs" />
      <CoreSkeleton h={14} w="78%" radius="sm" mt={6} />
      <div style={{ display: "flex", gap: "0.4rem", marginTop: "0.75rem" }}>
        <CoreSkeleton h={22} w={34} radius="xl" />
        <CoreSkeleton h={22} w={34} radius="xl" />
        <CoreSkeleton h={22} w={34} radius="xl" />
      </div>
    </Card>
  );
}

export function TiendaPageSkeleton({ count = 8 }) {
  return (
    <div id="tienda-page" aria-busy="true">
      <Container size="xl" py="xl" pb={120}>
        <CoreSkeleton h={38} w={180} radius="sm" mb="sm" />
        <CoreSkeleton h={18} w="min(100%, 480px)" radius="sm" mb="xl" />

        <div className="content-toolbar" aria-hidden="true">
          <div className="content-toolbar-row">
            <CoreSkeleton h={38} w={240} radius="md" />
            <CoreSkeleton h={36} w={260} radius="md" />
          </div>
        </div>

        <SimpleGrid cols={{ base: 1, xs: 2, md: 3, lg: 4 }} spacing="lg">
          {Array.from({ length: count }, (_, idx) => (
            <ProductoCardSkeleton key={idx} />
          ))}
        </SimpleGrid>
      </Container>
    </div>
  );
}

export function PostsPageSkeleton({ count = 6 }) {
  return (
    <section className="posts-feed-page" aria-busy="true">
      <Container size="xl" py="xl" pb={120}>
        <CoreSkeleton h={40} w={220} radius="sm" mb="sm" />
        <CoreSkeleton h={18} w="min(100%, 520px)" radius="sm" mb="xl" />

        <div className="content-toolbar" aria-hidden="true">
          <div className="content-toolbar-row">
            <CoreSkeleton h={38} w={280} radius="md" />
            <CoreSkeleton h={36} w={280} radius="md" />
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <CoreSkeleton h={24} w={74} radius="xl" />
            <CoreSkeleton h={24} w={86} radius="xl" />
            <CoreSkeleton h={24} w={68} radius="xl" />
          </div>
        </div>

        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="lg">
          {Array.from({ length: count }, (_, idx) => (
            <Card key={idx} withBorder radius="md" padding="md" aria-hidden="true">
              <Card.Section>
                <CoreSkeleton h={195} w="100%" radius={0} />
              </Card.Section>
              <div style={{ display: "flex", gap: "0.45rem", marginTop: "0.85rem" }}>
                <CoreSkeleton h={20} w={92} radius="xl" />
                <CoreSkeleton h={20} w={118} radius="xl" />
              </div>
              <CoreSkeleton h={22} w="82%" radius="sm" mt="sm" />
              <CoreSkeleton h={14} w="60%" radius="sm" mt={6} />
              <CoreSkeleton h={14} w="100%" radius="sm" mt="sm" />
              <CoreSkeleton h={14} w="88%" radius="sm" mt={6} />
            </Card>
          ))}
        </SimpleGrid>
      </Container>
    </section>
  );
}

export function HemerotecaPageSkeleton({ count = 4 }) {
  return (
    <section id="hemeroteca-page" aria-busy="true">
      <Container size="xl" py="xl" pb={120}>
        <CoreSkeleton h={40} w={240} radius="sm" mb="sm" />
        <CoreSkeleton h={18} w="min(100%, 500px)" radius="sm" mb="xl" />

        <div className="content-toolbar" aria-hidden="true">
          <div className="content-toolbar-row">
            <CoreSkeleton h={38} w={240} radius="md" />
            <CoreSkeleton h={36} w={280} radius="md" />
          </div>
        </div>

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
          {Array.from({ length: count }, (_, idx) => (
            <Card key={idx} withBorder radius="md" padding="md" aria-hidden="true">
              <Card.Section>
                <CoreSkeleton h={300} w="100%" radius={0} />
              </Card.Section>
              <CoreSkeleton h={14} w={130} radius="sm" mt="md" />
              <CoreSkeleton h={24} w="72%" radius="sm" mt="xs" />
              <CoreSkeleton h={14} w="100%" radius="sm" mt="sm" />
              <CoreSkeleton h={14} w="85%" radius="sm" mt={6} />
            </Card>
          ))}
        </SimpleGrid>
      </Container>
    </section>
  );
}

export function MapSkeleton({ height = 320 }) {
  return (
    <div className="core-map-skeleton" style={{ height }} aria-hidden="true">
      <CoreSkeleton h="100%" w="100%" radius={0} />
    </div>
  );
}

export function ContactoPageSkeleton() {
  return (
    <section id="contacto-page" aria-busy="true">
      <Container size="lg" py="xl" pb={120}>
        <CoreSkeleton h={38} w={200} radius="sm" mb="md" />
        <CoreSkeleton h={20} w="min(100%, 380px)" radius="sm" mb="xl" />
        <CoreSkeleton h={28} w={160} radius="sm" mb="md" />

        <ul className="card-grid" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <li key={idx} className="info-card">
              <CoreSkeleton h={48} w={48} radius="md" style={{ flexShrink: 0 }} />
              <div className="info-card-body" style={{ gap: 6 }}>
                <CoreSkeleton h={11} w={72} radius="sm" />
                <CoreSkeleton h={16} w="70%" radius="sm" />
                <CoreSkeleton h={13} w="90%" radius="sm" />
              </div>
            </li>
          ))}
        </ul>

        <CoreSkeleton h={28} w={170} radius="sm" mb="md" />
        <CoreSkeleton h={20} w="min(100%, 360px)" radius="sm" mb="xl" />

        <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
          <div className="window compact" aria-hidden="true">
            <div className="window-bar">
              <i />
              <i />
              <i />
              <CoreSkeleton h={12} w={120} radius="sm" />
            </div>
            <div className="window-content">
              <CoreSkeleton h={16} w="55%" radius="sm" />
              <CoreSkeleton h={16} w="70%" radius="sm" />
              <CoreSkeleton h={16} w="92%" radius="sm" />
            </div>
          </div>
          <MapSkeleton height={320} />
        </SimpleGrid>
      </Container>
    </section>
  );
}

export function SignInFormSkeleton() {
  return (
    <div className="core-signin-skeleton-form" aria-hidden="true">
      <div className="core-signin-skeleton-field">
        <CoreSkeleton h={14} w={130} radius="sm" />
        <CoreSkeleton h={40} w="100%" radius="md" />
      </div>
      <div className="core-signin-skeleton-field">
        <CoreSkeleton h={14} w={96} radius="sm" />
        <CoreSkeleton h={40} w="100%" radius="md" />
      </div>
      <CoreSkeleton h={40} w="100%" radius="md" />
      <CoreSkeleton h={14} w={180} radius="sm" />
    </div>
  );
}

export function SignInPageSkeleton() {
  return (
    <section id="login-page" aria-busy="true">
      <Container size="xl" py="xl" pb={120}>
        <div className="login-shell">
          <CoreSkeleton h={38} w={240} radius="sm" mb="md" />
          <CoreSkeleton h={20} w="100%" radius="sm" mb={8} />
          <CoreSkeleton h={20} w="78%" radius="sm" mb="xl" />

          <div className="window" aria-hidden="true">
            <div className="window-bar">
              <i />
              <i />
              <i />
              <CoreSkeleton h={12} w={130} radius="sm" />
            </div>
            <div className="login-window-body">
              <SignInFormSkeleton />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function AdminPageSkeleton() {
  return (
    <section id="admin-page" aria-busy="true">
      <Container size="xl" py="xl" pb={120}>
        <CoreSkeleton h={40} w={280} radius="sm" mb="sm" />
        <CoreSkeleton h={18} w={420} radius="sm" mb="xl" />
        <div className="window" aria-hidden="true">
          <div className="window-bar">
            <i />
            <i />
            <i />
            <CoreSkeleton h={12} w={160} radius="sm" />
          </div>
          <div style={{ padding: "1.5rem", display: "grid", gap: "1rem" }}>
            <CoreSkeleton h={38} w="100%" radius="md" />
            <CoreSkeleton h={120} w="100%" radius="md" />
            <CoreSkeleton h={120} w="100%" radius="md" />
          </div>
        </div>
      </Container>
    </section>
  );
}

export default CoreSkeleton;
