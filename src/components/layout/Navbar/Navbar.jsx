import { useDisclosure } from "@mantine/hooks";
import { Link, useLocation } from "react-router-dom";
import {
    Container, Group, Anchor, Burger, Drawer, Stack,
    NavLink, Text, SegmentedControl, Menu
} from "@mantine/core";
import {
    IconArticle,
    IconChevronDown,
    IconPhoto,
    IconSchool,
    IconTerminal2,
} from "@tabler/icons-react";

import { useLang, msg } from "../../../i18n/lang";
import UseSvg from "../../../common/Svg/UseSvg";
import ThemeToggle from "../../../common/Theme/ThemeToggle";
import { useAuth } from "../../../context/AuthContext";

const communityLinks = [
    {
        label: msg("Academies"),
        description: msg("Talleres prácticos, cursos y formación"),
        path: "/academies",
        icon: IconSchool,
    },
    {
        label: msg("Blog"),
        description: msg("Artículos, noticias y actividades"),
        path: "/blog",
        icon: IconArticle,
    },
    {
        label: msg("Hemeroteca"),
        description: msg("Fotos y resultados de eventos pasados"),
        path: "/hemeroteca",
        icon: IconPhoto,
    },
    {
        label: msg("Tablón"),
        description: msg("Proyectos abiertos en GitHub"),
        path: "/tablon",
        icon: IconTerminal2,
    },
];

const trailingLinks = [
    { label: msg("Tienda"), path: "/tienda" },
    { label: msg("Contacto"), path: "/contacto" },
];

function isPathActive(pathname, targetPath) {
    if (targetPath === "/") return pathname === "/";
    return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

export default function Navbar() {
    const { lang, setLang, t } = useLang();
    const { user, canAccessAdminPanel } = useAuth();
    const [opened, { toggle, close }] = useDisclosure(false);
    const location = useLocation();

    const isHomeActive = isPathActive(location.pathname, "/");
    const isCommunityActive = communityLinks.some((item) =>
        isPathActive(location.pathname, item.path)
    );

    const languageSwitcher = (
        <SegmentedControl
            size="xs"
            value={lang}
            onChange={setLang}
            aria-label={t("Idioma")}
            data={[
                { value: "es", label: "ES" },
                { value: "en", label: "EN" }
            ]}
        />
    );
    const themeSwitcher = (
        <ThemeToggle />
    );

    return (
        <nav aria-label={t("Navegación principal")}>
            <Container size="xl" h={70}>
                <Group justify="space-between" wrap="nowrap" h="100%">
                    <Anchor component={Link} to="/" underline="never" c="var(--text)">
                        <Group gap="xs" wrap="nowrap">
                            <div className="navbar-logo" style={{ display: "flex", alignItems: "end", color: "var(--text)" }} alt={t("Logo de CoreDumped")}>
                                <UseSvg icon="prompt" titleSvg={t("Logo de CoreDumped")} style={{ width: 31, height: 32 }} />
                                <UseSvg icon="cursor" style={{ width: 20, height: 3 }} />
                            </div>
                            <Text
                                fw={700}
                                size="lg"
                                visibleFrom="sm"
                                style={{ fontFamily: "Cont" }}
                                sx={{
                                    transition: "color 0.2s ease",
                                    "&:hover": {
                                        color: "var(--accent-hover)",
                                    },
                                }}
                            >
                                CoreDumped
                            </Text>
                        </Group>
                    </Anchor>

                    <Group gap="lg" visibleFrom="md">
                        <Anchor
                            component={Link}
                            to="/"
                            c={isHomeActive ? "green.8" : "var(--text)"}
                            fw={isHomeActive ? 700 : 400}
                            underline="never"
                            aria-current={isHomeActive ? "page" : undefined}
                        >
                            {t("Inicio")}
                        </Anchor>

                        <Menu
                            trigger="click-hover"
                            openDelay={80}
                            closeDelay={150}
                            position="bottom-start"
                            offset={10}
                            width={290}
                            withinPortal
                            classNames={{
                                dropdown: "navbar-community-dropdown",
                                item: "navbar-community-item",
                            }}
                        >
                            <Menu.Target>
                                <button
                                    type="button"
                                    className={`navbar-community-trigger${isCommunityActive ? " is-active" : ""}`}
                                    aria-haspopup="menu"
                                >
                                    <span>{t("Comunidad")}</span>
                                    <IconChevronDown size={15} stroke={1.8} aria-hidden="true" />
                                </button>
                            </Menu.Target>

                            <Menu.Dropdown>
                                {communityLinks.map((item) => {
                                    const Icon = item.icon;
                                    const active = isPathActive(location.pathname, item.path);
                                    return (
                                        <Menu.Item
                                            key={item.path}
                                            component={Link}
                                            to={item.path}
                                            className={active ? "is-active" : undefined}
                                            aria-current={active ? "page" : undefined}
                                        >
                                            <Group gap="sm" wrap="nowrap" align="center">
                                                <span className="navbar-community-item-icon" aria-hidden="true">
                                                    <Icon size={17} stroke={1.7} />
                                                </span>
                                                <div>
                                                    <div className="navbar-community-item-title">
                                                        {t(item.label)}
                                                    </div>
                                                    <div className="navbar-community-item-desc">
                                                        {t(item.description)}
                                                    </div>
                                                </div>
                                            </Group>
                                        </Menu.Item>
                                    );
                                })}
                            </Menu.Dropdown>
                        </Menu>

                        {trailingLinks.map((link) => {
                            const active = isPathActive(location.pathname, link.path);
                            return (
                                <Anchor
                                    key={link.path}
                                    component={Link}
                                    to={link.path}
                                    c={active ? "green.8" : "var(--text)"}
                                    fw={active ? 700 : 400}
                                    underline="never"
                                    aria-current={active ? "page" : undefined}
                                >
                                    {t(link.label)}
                                </Anchor>
                            );
                        })}

                        {canAccessAdminPanel && (
                            <Anchor
                                component={Link}
                                to="/admin"
                                c={location.pathname.startsWith("/admin") ? "green.8" : "var(--text)"}
                                fw={location.pathname.startsWith("/admin") ? 700 : 400}
                                underline="never"
                                aria-current={location.pathname.startsWith("/admin") ? "page" : undefined}
                            >
                                {t("Admin")}
                            </Anchor>
                        )}
                        {user ? (
                            <Anchor
                                component={Link}
                                to="/login"
                                c={location.pathname === "/login" ? "green.8" : "var(--text)"}
                                fw={location.pathname === "/login" ? 700 : 400}
                                underline="never"
                                aria-current={location.pathname === "/login" ? "page" : undefined}
                            >
                                {t("Mi cuenta")}
                            </Anchor>
                        ) : (
                            <Link
                                to="/login"
                                className="navbar-login-btn"
                                aria-current={location.pathname === "/login" ? "page" : undefined}
                            >
                                {t("Iniciar sesión")}
                            </Link>
                        )}
                        {languageSwitcher}
                        {themeSwitcher}
                    </Group>

                    <Burger
                        opened={opened}
                        onClick={toggle}
                        hiddenFrom="md"
                        aria-label={
                            opened
                                ? t("Cerrar menú de navegación")
                                : t("Abrir menú de navegación")
                        }
                        aria-expanded={opened}
                    />
                </Group>

                <Drawer
                    opened={opened}
                    onClose={close}
                    title={t("Navegación")}
                    position="right"
                    size="xs"
                >
                    <Stack gap="xs">
                        <NavLink
                            component={Link}
                            to="/"
                            label={t("Inicio")}
                            color="green"
                            active={isHomeActive}
                            aria-current={isHomeActive ? "page" : undefined}
                            onClick={close}
                        />

                        <NavLink
                            label={t("Comunidad")}
                            color="green"
                            defaultOpened={isCommunityActive}
                            childrenOffset={16}
                        >
                            {communityLinks.map((item) => {
                                const Icon = item.icon;
                                const active = isPathActive(location.pathname, item.path);
                                return (
                                    <NavLink
                                        key={item.path}
                                        component={Link}
                                        to={item.path}
                                        label={t(item.label)}
                                        color="green"
                                        leftSection={<Icon size={16} stroke={1.7} />}
                                        active={active}
                                        aria-current={active ? "page" : undefined}
                                        onClick={close}
                                    />
                                );
                            })}
                        </NavLink>

                        {trailingLinks.map((link) => {
                            const active = isPathActive(location.pathname, link.path);
                            return (
                                <NavLink
                                    key={link.path}
                                    component={Link}
                                    to={link.path}
                                    label={t(link.label)}
                                    color="green"
                                    active={active}
                                    aria-current={active ? "page" : undefined}
                                    onClick={close}
                                />
                            );
                        })}

                        {canAccessAdminPanel && (
                            <NavLink
                                component={Link}
                                to="/admin"
                                label={t("Admin")}
                                color="green"
                                active={location.pathname.startsWith("/admin")}
                                aria-current={location.pathname.startsWith("/admin") ? "page" : undefined}
                                onClick={close}
                            />
                        )}
                        {user ? (
                            <NavLink
                                component={Link}
                                to="/login"
                                label={t("Mi cuenta")}
                                color="green"
                                active={location.pathname === "/login"}
                                aria-current={location.pathname === "/login" ? "page" : undefined}
                                onClick={close}
                            />
                        ) : (
                            <Link
                                to="/login"
                                className="navbar-login-btn navbar-login-btn--full"
                                aria-current={location.pathname === "/login" ? "page" : undefined}
                                onClick={close}
                            >
                                {t("Iniciar sesión")}
                            </Link>
                        )}
                        {languageSwitcher}
                        {themeSwitcher}
                    </Stack>
                </Drawer>
            </Container>
        </nav>
    );
}
