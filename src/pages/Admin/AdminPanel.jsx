import { useEffect, useMemo } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Alert, Badge, Container, Group, Stack, Tabs, Text } from "@mantine/core";
import {
  IconAlertCircle,
  IconArticle,
  IconPhoto,
  IconSchool,
  IconShieldLock,
  IconShoppingBag,
  IconUsers,
} from "@tabler/icons-react";

import TerminalTypingTitle from "../../components/Animaciones/TerminalTypingTitle";
import Window from "../../components/ui/Window";
import { AdminPageSkeleton } from "../../common/Loading/Loading";
import { useAuth } from "../../context/AuthContext";
import { T, msg, usePageTitle, useT } from "../../i18n/lang";
import PostsActivitySection from "./sections/PostsActivitySection";
import HemerotecaSection from "./sections/HemerotecaSection";
import TiendaSection from "./sections/TiendaSection";
import "./AdminPanel.css";

const ALL_SECTIONS = [
  {
    id: "academies",
    label: msg("Academies"),
    icon: IconSchool,
    adminOnly: true,
  },
  {
    id: "tienda",
    label: msg("Tienda"),
    icon: IconShoppingBag,
    adminOnly: true,
  },
  {
    id: "blog",
    label: msg("Blog"),
    icon: IconArticle,
    adminOnly: false,
  },
  {
    id: "hemeroteca",
    label: msg("Hemeroteca"),
    icon: IconPhoto,
    adminOnly: false,
  },
  {
    id: "usuarios",
    label: msg("Usuarios"),
    icon: IconUsers,
    adminOnly: true,
  },
];

export default function AdminPanel() {
  const t = useT();
  usePageTitle(msg("Panel de administración | CoreDumped"));

  const navigate = useNavigate();
  const { section } = useParams();
  const {
    user,
    loading,
    roles,
    rolesLoading,
    isAdmin,
    canAccessAdminPanel,
  } = useAuth();

  const visibleSections = useMemo(
    () => ALL_SECTIONS.filter((item) => !item.adminOnly || isAdmin),
    [isAdmin]
  );

  const defaultSection = visibleSections[0]?.id || "blog";
  const activeSection = visibleSections.some((item) => item.id === section)
    ? section
    : defaultSection;

  useEffect(() => {
    if (loading || rolesLoading || !canAccessAdminPanel) return;
    if (!section || !visibleSections.some((item) => item.id === section)) {
      navigate(`/admin/${defaultSection}`, { replace: true });
    }
  }, [loading, rolesLoading, canAccessAdminPanel, section, visibleSections, defaultSection, navigate]);

  if (loading || rolesLoading) {
    return <AdminPageSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login?redirect=/admin" replace />;
  }

  if (!canAccessAdminPanel) {
    return (
      <section id="admin-page">
        <Container size="md" py="xl" pb={120}>
          <TerminalTypingTitle>
            <T>Acceso denegado</T>
          </TerminalTypingTitle>
          <Window title="admin@coredumped.es">
            <div className="admin-denied-body">
              <Alert
                color="red"
                variant="light"
                icon={<IconShieldLock size={18} />}
                title={t("Permisos insuficientes")}
              >
                <T>
                  Esta sección está reservada a cuentas con rol editor o administrador.
                </T>
              </Alert>
            </div>
          </Window>
        </Container>
      </section>
    );
  }

  return (
    <section id="admin-page">
      <Container size="xl" py="xl" pb={120}>
        <div className="admin-header">
          <div>
            <TerminalTypingTitle>
              <T>Panel de administración</T>
            </TerminalTypingTitle>
            <p className="lead admin-lead">
              <T>Gestiona el contenido, actividades, tienda y cuentas de Core Dumped.</T>
            </p>
          </div>
          <Group gap="xs" className="admin-role-summary">
            <Text size="sm" c="dimmed">
              {user.email}
            </Text>
            {roles.map((role) => (
              <Badge
                key={role}
                color={role === "admin" ? "green" : role === "editor" ? "teal" : "gray"}
                variant="light"
              >
                {role}
              </Badge>
            ))}
          </Group>
        </div>

        <Window title={`admin@coredumped.es:~/${activeSection}`}>
          <div className="admin-window-body">
            <Tabs
              value={activeSection}
              onChange={(next) => {
                if (next) navigate(`/admin/${next}`);
              }}
              keepMounted={false}
              classNames={{
                list: "admin-tabs-list",
                tab: "admin-tab",
              }}
            >
              <Tabs.List>
                {visibleSections.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Tabs.Tab
                      key={item.id}
                      value={item.id}
                      leftSection={<Icon size={16} stroke={1.6} aria-hidden="true" />}
                    >
                      {t(item.label)}
                    </Tabs.Tab>
                  );
                })}
              </Tabs.List>

              {visibleSections.map((item) => (
                <Tabs.Panel key={item.id} value={item.id} pt="lg">
                  {item.id === "blog" ? (
                    <PostsActivitySection category="blog" />
                  ) : item.id === "academies" ? (
                    <PostsActivitySection category="academy" />
                  ) : item.id === "hemeroteca" ? (
                    <HemerotecaSection />
                  ) : item.id === "tienda" ? (
                    <TiendaSection />
                  ) : (
                    <Stack gap="md">
                      <Alert
                        icon={<IconAlertCircle size={16} />}
                        variant="light"
                        color="green"
                      >
                        {t(item.label)}
                      </Alert>
                    </Stack>
                  )}
                </Tabs.Panel>
              ))}
            </Tabs>
          </div>
        </Window>
      </Container>
    </section>
  );
}
