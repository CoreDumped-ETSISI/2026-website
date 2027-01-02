import { useCallback, useEffect, useState } from "react";
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  CopyButton,
  Divider,
  Group,
  Loader,
  Modal,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconBan,
  IconCheck,
  IconCopy,
  IconLockOpen,
  IconMailOff,
  IconRefresh,
  IconSearch,
  IconShield,
  IconTrash,
  IconUserPlus,
  IconUsers,
} from "@tabler/icons-react";

import { useAuth } from "../../../context/AuthContext";
import { edgeFetch, formatDateTime } from "../../../utils/services/adminApi";
import { useT } from "../../../i18n/lang";

const ALL_ROLES = [
  { value: "user", label: "user", description: "Rol base obligatorio" },
  { value: "member", label: "member", description: "Socio/a de Core Dumped" },
  { value: "editor", label: "editor", description: "Edición de Blog y Hemeroteca" },
  { value: "print-admin", label: "print-admin", description: "Administración de impresora 3D" },
  { value: "admin", label: "admin", description: "Control total del panel y relevos de junta" },
];

const PRIVILEGED_ROLES = new Set(["editor", "print-admin", "admin"]);

function roleBadgeColor(role) {
  if (role === "admin") return "green";
  if (role === "editor") return "teal";
  if (role === "print-admin") return "cyan";
  if (role === "member") return "blue";
  return "gray";
}

export default function UsuariosSection() {
  const t = useT();
  const { user: currentUser, refreshRoles } = useAuth();

  const [subView, setSubView] = useState("users");
  const [users, setUsers] = useState([]);
  const [blockedEmails, setBlockedEmails] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Modal Invitar
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState("user");
  const [inviteDelivery, setInviteDelivery] = useState("link");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [generatedLink, setGeneratedLink] = useState("");

  // Modal Roles
  const [rolesTarget, setRolesTarget] = useState(null);
  const [selectedRoles, setSelectedRoles] = useState(["user"]);
  const [rolesReason, setRolesReason] = useState("");
  const [savingRoles, setSavingRoles] = useState(false);
  const [rolesError, setRolesError] = useState("");

  // Modal Eliminar
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteAlsoBlock, setDeleteAlsoBlock] = useState(true);
  const [deleteReason, setDeleteReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Modal / form Bloquear correo directo
  const [newBlockedEmail, setNewBlockedEmail] = useState("");
  const [newBlockedReason, setNewBlockedReason] = useState("");
  const [blockingEmail, setBlockingEmail] = useState(false);

  const [busyId, setBusyId] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await edgeFetch("admin-users", { method: "GET" });
      setUsers(data?.users || []);
      setBlockedEmails(data?.blocked_emails || []);
    } catch (err) {
      setError(err.message || t("No se pudo cargar el listado de usuarios."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleInviteSubmit = async (event) => {
    event.preventDefault();
    setInviteError("");
    setGeneratedLink("");
    setNotice("");

    const email = inviteEmail.trim();
    const displayName = inviteName.trim();
    if (!email || !displayName) {
      setInviteError(t("Introduce el correo electrónico y el nombre visible."));
      return;
    }

    setInviting(true);
    try {
      const res = await edgeFetch("admin-users", {
        method: "POST",
        body: JSON.stringify({
          email,
          display_name: displayName,
          role: inviteRole,
          delivery: inviteDelivery,
        }),
      });
      if (res?.action_link) {
        setGeneratedLink(res.action_link);
        setNotice(t("Usuario creado y enlace de invitación generado."));
      } else {
        setInviteOpen(false);
        setNotice(t("Invitación enviada por correo correctamente."));
      }
      setInviteEmail("");
      setInviteName("");
      await loadUsers();
    } catch (err) {
      setInviteError(err.message || t("No se pudo invitar al usuario."));
    } finally {
      setInviting(false);
    }
  };

  const openRolesModal = (u) => {
    setRolesTarget(u);
    setSelectedRoles(Array.from(new Set(["user", ...(u.roles || [])])));
    setRolesReason("");
    setRolesError("");
  };

  const toggleRoleInEditor = (roleName, checked) => {
    if (roleName === "user") return;
    setSelectedRoles((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(roleName);
        if (PRIVILEGED_ROLES.has(roleName)) {
          next.add("member");
        }
      } else {
        next.delete(roleName);
      }
      next.add("user");
      return Array.from(next);
    });
  };

  const handleSaveRoles = async (event) => {
    event.preventDefault();
    if (!rolesTarget) return;
    setRolesError("");
    setSavingRoles(true);
    try {
      await edgeFetch(`admin-users/${rolesTarget.id}/roles`, {
        method: "PATCH",
        body: JSON.stringify({
          roles: selectedRoles,
          reason: rolesReason.trim() || undefined,
        }),
      });
      setRolesTarget(null);
      setNotice(t("Roles actualizados correctamente."));
      await Promise.all([loadUsers(), refreshRoles()]);
    } catch (err) {
      setRolesError(err.message || t("No se pudieron actualizar los roles."));
    } finally {
      setSavingRoles(false);
    }
  };

  const handleToggleBan = async (u) => {
    setBusyId(u.id);
    setError("");
    setNotice("");
    try {
      if (u.is_banned || u.is_email_blocked) {
        await edgeFetch(`admin-users/${u.id}/ban`, { method: "DELETE" });
        setNotice(t("Cuenta y correo desbloqueados correctamente."));
      } else {
        const res = await edgeFetch(`admin-users/${u.id}/ban`, {
          method: "POST",
          body: JSON.stringify({ reason: "Bloqueado desde el panel de administración" }),
        });
        const removed = res?.removed_registrations || 0;
        setNotice(
          removed > 0
            ? `${t("Cuenta suspendida, correo bloqueado y")} ${removed} ${t("inscripciones eliminadas.")}`
            : t("Cuenta suspendida y correo añadido a la lista negra.")
        );
      }
      await loadUsers();
    } catch (err) {
      setError(err.message || t("No se pudo cambiar el estado de bloqueo."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      const qs = deleteAlsoBlock ? "?block_email=true" : "?block_email=false";
      const res = await edgeFetch(`admin-users/${deleteTarget.id}${qs}`, {
        method: "DELETE",
        body: JSON.stringify({
          block_email: deleteAlsoBlock,
          reason: deleteReason.trim() || undefined,
        }),
      });
      const removed = res?.removed_registrations || 0;
      setDeleteTarget(null);
      setDeleteReason("");
      const baseMsg = deleteAlsoBlock
        ? t("Cuenta eliminada y correo bloqueado en la lista negra.")
        : t("Cuenta eliminada correctamente.");
      setNotice(
        removed > 0
          ? `${baseMsg} (${removed} ${t("inscripciones eliminadas.")})`
          : baseMsg
      );
      await loadUsers();
    } catch (err) {
      setError(err.message || t("No se pudo eliminar la cuenta."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddBlockedEmail = async (event) => {
    event.preventDefault();
    const email = newBlockedEmail.trim();
    if (!email) return;
    setBlockingEmail(true);
    setError("");
    setNotice("");
    try {
      await edgeFetch("admin-users/blocked-emails", {
        method: "POST",
        body: JSON.stringify({
          email,
          reason: newBlockedReason.trim() || undefined,
        }),
      });
      setNewBlockedEmail("");
      setNewBlockedReason("");
      setNotice(t("Correo añadido a la lista negra."));
      await loadUsers();
    } catch (err) {
      setError(err.message || t("No se pudo bloquear el correo electrónico."));
    } finally {
      setBlockingEmail(false);
    }
  };

  const handleUnblockEmail = async (emailNorm) => {
    setBusyId(emailNorm);
    setError("");
    setNotice("");
    try {
      await edgeFetch(`admin-users/blocked-emails/${encodeURIComponent(emailNorm)}`, {
        method: "DELETE",
      });
      setNotice(t("Correo eliminado de la lista negra."));
      await loadUsers();
    } catch (err) {
      setError(err.message || t("No se pudo desbloquear el correo."));
    } finally {
      setBusyId(null);
    }
  };

  const activeUsers = users.filter((u) => !u.is_banned && !u.is_email_blocked);
  const query = search.trim().toLowerCase();
  const filteredUsers = activeUsers.filter((u) => {
    if (!query) return true;
    return (
      (u.display_name || "").toLowerCase().includes(query) ||
      (u.email || "").toLowerCase().includes(query) ||
      (u.username || "").toLowerCase().includes(query) ||
      (u.roles || []).some((r) => r.toLowerCase().includes(query))
    );
  });

  return (
    <Stack gap="md">
      <div className="admin-section-toolbar">
        <Group gap="sm">
          <SegmentedControl
            value={subView}
            onChange={setSubView}
            data={[
              {
                value: "users",
                label: (
                  <Group gap={6} wrap="nowrap">
                    <IconUsers size={15} />
                    <span>
                      {t("Cuentas")} ({activeUsers.length})
                    </span>
                  </Group>
                ),
              },
              {
                value: "blacklist",
                label: (
                  <Group gap={6} wrap="nowrap">
                    <IconMailOff size={15} />
                    <span>
                      {t("Lista negra")} ({blockedEmails.length})
                    </span>
                  </Group>
                ),
              },
            ]}
          />
          <ActionIcon
            variant="subtle"
            color="gray"
            onClick={loadUsers}
            aria-label={t("Recargar")}
          >
            <IconRefresh size={16} />
          </ActionIcon>
        </Group>

        <Button
          color="green"
          leftSection={<IconUserPlus size={16} />}
          onClick={() => {
            setInviteError("");
            setGeneratedLink("");
            setInviteOpen(true);
          }}
        >
          {t("Invitar usuario")}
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
      ) : subView === "users" ? (
        <Stack gap="sm">
          <TextInput
            placeholder={t("Buscar por nombre, correo o rol...")}
            leftSection={<IconSearch size={15} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            style={{ maxWidth: 380 }}
          />

          <div className="admin-table-wrap">
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t("Usuario")}</Table.Th>
                  <Table.Th>{t("Roles")}</Table.Th>
                  <Table.Th>{t("Estado")}</Table.Th>
                  <Table.Th>{t("Último acceso")}</Table.Th>
                  <Table.Th style={{ textAlign: "right" }}>{t("Acciones")}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {filteredUsers.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  const isBusy = busyId === u.id;

                  return (
                    <Table.Tr key={u.id}>
                      <Table.Td>
                        <Group gap={6}>
                          <Text size="sm" fw={600}>
                            {u.display_name}
                          </Text>
                          {isSelf && (
                            <Badge size="xs" color="green" variant="outline">
                              {t("Tú")}
                            </Badge>
                          )}
                        </Group>
                        <Text size="xs" c="dimmed" ff="monospace">
                          {u.email || "—"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {(u.roles || []).map((role) => (
                            <Badge
                              key={role}
                              size="xs"
                              variant="light"
                              color={roleBadgeColor(role)}
                            >
                              {role}
                            </Badge>
                          ))}
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        {!u.email_confirmed_at ? (
                          <Badge color="yellow" variant="light" size="sm">
                            {t("Invitado")}
                          </Badge>
                        ) : (
                          <Badge color="green" variant="light" size="sm">
                            {t("Activo")}
                          </Badge>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c="dimmed">
                          {u.last_sign_in_at
                            ? formatDateTime(u.last_sign_in_at)
                            : t("Sin accesos")}
                        </Text>
                      </Table.Td>
                      <Table.Td style={{ textAlign: "right" }}>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <Tooltip label={t("Editar roles")}>
                            <ActionIcon
                              variant="light"
                              color="blue"
                              aria-label={t("Editar roles")}
                              onClick={() => openRolesModal(u)}
                            >
                              <IconShield size={15} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip
                            label={
                              isSelf
                                ? t("No puedes bloquear tu propia cuenta")
                                : t("Bloquear cuenta y correo")
                            }
                          >
                            <ActionIcon
                              variant="light"
                              color="orange"
                              loading={isBusy}
                              disabled={isSelf}
                              aria-label={t("Bloquear")}
                              onClick={() => handleToggleBan(u)}
                            >
                              <IconBan size={15} />
                            </ActionIcon>
                          </Tooltip>
                          <Tooltip
                            label={
                              isSelf
                                ? t("No puedes eliminar tu propia cuenta")
                                : t("Eliminar cuenta")
                            }
                          >
                            <ActionIcon
                              variant="light"
                              color="red"
                              disabled={isSelf}
                              aria-label={t("Eliminar cuenta")}
                              onClick={() => {
                                setDeleteAlsoBlock(true);
                                setDeleteReason("");
                                setDeleteTarget(u);
                              }}
                            >
                              <IconTrash size={15} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </div>
        </Stack>
      ) : (
        <Stack gap="md">
          <form onSubmit={handleAddBlockedEmail}>
            <Group align="flex-end" wrap="wrap">
              <TextInput
                label={t("Bloquear correo electrónico")}
                placeholder="usuario@ejemplo.com"
                type="email"
                required
                value={newBlockedEmail}
                onChange={(e) => setNewBlockedEmail(e.currentTarget.value)}
                style={{ flex: 1, minWidth: 220 }}
              />
              <TextInput
                label={t("Motivo (opcional)")}
                placeholder={t("Motivo del bloqueo...")}
                value={newBlockedReason}
                onChange={(e) => setNewBlockedReason(e.currentTarget.value)}
                style={{ flex: 1, minWidth: 220 }}
              />
              <Button
                type="submit"
                color="red"
                loading={blockingEmail}
                leftSection={<IconMailOff size={15} />}
              >
                {t("Bloquear correo")}
              </Button>
            </Group>
          </form>

          <Divider />

          {blockedEmails.length === 0 ? (
            <Alert color="gray" variant="light">
              {t("No hay correos en la lista negra.")}
            </Alert>
          ) : (
            <div className="admin-table-wrap">
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t("Correo bloqueado")}</Table.Th>
                    <Table.Th>{t("Motivo")}</Table.Th>
                    <Table.Th>{t("Fecha")}</Table.Th>
                    <Table.Th style={{ textAlign: "right" }}>{t("Acción")}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {blockedEmails.map((row) => (
                    <Table.Tr key={row.email_normalized}>
                      <Table.Td>
                        <Text size="sm" ff="monospace">
                          {row.email_normalized}
                        </Text>
                        {row.banned_display_name && (
                          <Group gap={6} mt={2}>
                            <Badge size="xs" color="red" variant="light">
                              {t("Cuenta suspendida")}
                            </Badge>
                            <Text size="xs" c="dimmed">
                              {row.banned_display_name}
                            </Text>
                          </Group>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm" c="dimmed">
                          {row.reason || "—"}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs" c="dimmed">
                          {formatDateTime(row.created_at)}
                        </Text>
                      </Table.Td>
                      <Table.Td style={{ textAlign: "right" }}>
                        <Button
                          size="xs"
                          variant="light"
                          color="green"
                          loading={busyId === row.email_normalized}
                          leftSection={<IconLockOpen size={14} />}
                          onClick={() => handleUnblockEmail(row.email_normalized)}
                        >
                          {t("Desbloquear")}
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </div>
          )}
        </Stack>
      )}

      {/* Modal Invitar usuario */}
      <Modal
        opened={inviteOpen}
        onClose={() => !inviting && setInviteOpen(false)}
        title={t("Invitar nueva cuenta")}
        size="md"
      >
        <form onSubmit={handleInviteSubmit}>
          <Stack gap="sm">
            {inviteError && (
              <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
                {inviteError}
              </Alert>
            )}

            <TextInput
              label={t("Correo electrónico")}
              type="email"
              required
              placeholder="persona@ejemplo.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.currentTarget.value)}
            />

            <TextInput
              label={t("Nombre visible")}
              required
              maxLength={80}
              placeholder="Nombre y apellidos"
              value={inviteName}
              onChange={(e) => setInviteName(e.currentTarget.value)}
            />

            <Select
              label={t("Rol inicial")}
              value={inviteRole}
              onChange={(val) => setInviteRole(val || "user")}
              data={[
                { value: "user", label: "user (básico)" },
                { value: "member", label: "member (socio)" },
                { value: "editor", label: "editor (Blog y Hemeroteca)" },
                { value: "print-admin", label: "print-admin (Impresora 3D)" },
                { value: "admin", label: "admin (Administrador)" },
              ]}
            />

            <Select
              label={t("Método de entrega")}
              value={inviteDelivery}
              onChange={(val) => setInviteDelivery(val || "link")}
              data={[
                {
                  value: "link",
                  label: t("Generar enlace de invitación de un solo uso"),
                },
                {
                  value: "email",
                  label: t("Enviar correo de invitación (SMTP)"),
                },
              ]}
            />

            {generatedLink && (
              <Alert color="green" variant="light" title={t("Enlace de invitación generado")}>
                <Stack gap="xs">
                  <Text size="xs" ff="monospace" style={{ wordBreak: "break-all" }}>
                    {generatedLink}
                  </Text>
                  <CopyButton value={generatedLink}>
                    {({ copied, copy }) => (
                      <Button
                        size="xs"
                        variant="light"
                        color={copied ? "teal" : "green"}
                        leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                        onClick={copy}
                      >
                        {copied ? t("Enlace copiado") : t("Copiar enlace")}
                      </Button>
                    )}
                  </CopyButton>
                </Stack>
              </Alert>
            )}

            <Group justify="flex-end" mt="md">
              <Button
                variant="default"
                onClick={() => setInviteOpen(false)}
                disabled={inviting}
              >
                {t("Cerrar")}
              </Button>
              <Button type="submit" color="green" loading={inviting}>
                {t("Crear invitación")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Modal Editar roles */}
      <Modal
        opened={Boolean(rolesTarget)}
        onClose={() => !savingRoles && setRolesTarget(null)}
        title={`${t("Editar roles")} · ${rolesTarget?.display_name || ""}`}
        size="md"
      >
        <form onSubmit={handleSaveRoles}>
          <Stack gap="sm">
            <Text size="xs" c="dimmed" ff="monospace">
              {rolesTarget?.email}
            </Text>

            {rolesError && (
              <Alert color="red" variant="light" icon={<IconAlertCircle size={16} />}>
                {rolesError}
              </Alert>
            )}

            <Stack gap="xs">
              {ALL_ROLES.map((r) => {
                const isSelfAdmin =
                  rolesTarget?.id === currentUser?.id && r.value === "admin";
                return (
                  <Checkbox
                    key={r.value}
                    label={
                      <span>
                        <strong>{r.label}</strong> — {t(r.description)}
                      </span>
                    }
                    checked={selectedRoles.includes(r.value)}
                    disabled={r.value === "user" || isSelfAdmin}
                    onChange={(e) =>
                      toggleRoleInEditor(r.value, e.currentTarget.checked)
                    }
                  />
                );
              })}
            </Stack>

            <TextInput
              label={t("Motivo del cambio (auditoría, opcional)")}
              placeholder={t("Ej: Relevo de junta curso 2026-2027")}
              maxLength={500}
              value={rolesReason}
              onChange={(e) => setRolesReason(e.currentTarget.value)}
            />

            <Group justify="flex-end" mt="md">
              <Button
                variant="default"
                onClick={() => setRolesTarget(null)}
                disabled={savingRoles}
              >
                {t("Cancelar")}
              </Button>
              <Button type="submit" color="green" loading={savingRoles}>
                {t("Guardar roles")}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Modal Eliminar cuenta */}
      <Modal
        opened={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={t("Eliminar cuenta de usuario")}
      >
        <Stack gap="md">
          <Text size="sm">
            {t("¿Seguro que quieres eliminar la cuenta de")}{" "}
            <strong>{deleteTarget?.display_name}</strong> ({deleteTarget?.email})?{" "}
            {t("Esta acción es irreversible.")}
          </Text>

          <Checkbox
            label={t("Añadir también su correo electrónico a la lista negra")}
            checked={deleteAlsoBlock}
            onChange={(e) => setDeleteAlsoBlock(e.currentTarget.checked)}
          />

          {deleteAlsoBlock && (
            <TextInput
              label={t("Motivo del bloqueo (opcional)")}
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.currentTarget.value)}
            />
          )}

          <Group justify="flex-end">
            <Button
              variant="default"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              {t("Cancelar")}
            </Button>
            <Button color="red" loading={deleting} onClick={handleDeleteUser}>
              {t("Eliminar cuenta")}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
