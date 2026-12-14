import { useEffect, useState, useCallback, useMemo } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ExecutorProfileModal, { formatRoleLabel } from '../components/ExecutorProfileModal';
import { FaEye } from "react-icons/fa";
import { FaEyeSlash } from "react-icons/fa6";
import { FaRandom } from "react-icons/fa";

import '../styles/UsersAdmin.css';

const ITEMS_PER_PAGE = 6;

const STANDARD_ROLES_CATALOG = [
  {
    name: 'ADMIN',
    label: 'Super Admin (ADMIN)',
    desc: 'Acceso global a todos los Squads, proyectos y Visto Bueno (VB) de tickets.',
  },
  {
    name: 'ADMIN_SQUAD',
    label: 'Admin de Squad (Chapter Member)',
    desc: 'Administra usuarios, préstamos, historial y tickets de su Squad asignado.',
  },
  {
    name: 'QA_AUTOMATIZADOR',
    label: 'QA Automatizador',
    desc: 'Ejecuta suites automatizadas, gestiona dispositivos y genera matrices .xlsx.',
  },
  {
    name: 'QA_FUNCIONAL',
    label: 'QA Funcional',
    desc: 'Ejecuta pruebas funcionales y gestiona matrices en los proyectos de su Squad.',
  },
];

const getInitials = (name, fallback = 'QA') => {
  if (!name || !name.trim()) return fallback;
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const getRoleVariant = (roleName) => {
  const upper = (roleName || '').toUpperCase();
  if (upper === 'ADMIN' || upper === 'ADMIN_SQUAD') return 'admin';
  if (upper.includes('AUTOMATIZADOR')) return 'automator';
  return 'manual';
};

const getRoleIcon = (variant) => {
  if (variant === 'admin') return '🛡️';
  if (variant === 'automator') return '⚡';
  return '🧪';
};

export default function UsersAdminPage() {
  const { auth } = useAuth();
  const currentUser = auth?.user || {};
  const currentRole = (
    typeof currentUser.role === 'object' ? currentUser.role?.name : currentUser.role || ''
  ).toUpperCase();
  const isSuperAdmin = currentRole === 'ADMIN';
  const isSquadAdmin = currentRole === 'ADMIN_SQUAD';

  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [qaHeadName, setQaHeadName] = useState('');
  const [chapterMembers, setChapterMembers] = useState([]);
  const [squads, setSquads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Paginación y filtros
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [chapterFilter, setChapterFilter] = useState('TODOS');
  const [squadFilter, setSquadFilter] = useState('TODOS');
  const [roleFilter, setRoleFilter] = useState('TODOS');
  const [statusFilter, setStatusFilter] = useState('TODOS');

  // Modal Crear / Editar Usuario (incluye modo Préstamo Temporal)
  const [formModal, setFormModal] = useState({ open: false, mode: 'create', userId: null });
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    chapterMemberId: '',
    squadId: '',
    roleId: '',
    isTemporary: false,
    accessExpiresAt: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Modal Extender Préstamo / Hacer Permanente
  const [tempModal, setTempModal] = useState({
    open: false,
    user: null,
    accessExpiresAt: '',
    loading: false,
  });

  // Modal Delegar Segundo Mando
  const [delegateModal, setDelegateModal] = useState({
    open: false,
    delegateUserId: '',
    delegateUntil: '',
    loading: false,
  });

  // Modales auxiliares: Chapter Member (crea cuenta ADMIN_SQUAD), Squad y Rol (solo Super Admin)
  const [chapterModal, setChapterModal] = useState({
    open: false,
    name: '',
    email: '',
    password: '',
    loading: false,
  });
  const [squadModal, setSquadModal] = useState({
    open: false,
    name: '',
    description: '',
    chapterMemberId: '',
    loading: false,
  });
  const [roleModal, setRoleModal] = useState({
    open: false,
    selectedStandardRoles: [],
    customToggle: false,
    customName: '',
    loading: false,
  });

  // Modal Perfil del Ejecutador
  const [profileUserId, setProfileUserId] = useState(null);

  const [resetModal, setResetModal] = useState({
    open: false,
    user: null,
    mode: "MANUAL",
    newPassword: "",
    showPassword: false,
    mustChangePassword: false,
    loading: false,
    tempPasswordFallback: "",
  });

  function generateQuickPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$";
    let pass = "Qa";
    for (let i = 0; i < 8; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setResetModal((prev) => ({
      ...prev,
      newPassword: pass,
      showPassword: true,
    }));
  }

  const [deleteModal, setDeleteModal] = useState({
    open: false,
    user: null,
    loading: false,
  });

  const triggerSuccess = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 6000);
  };

  async function apiRequest(method, path, body) {
    const m = method.toUpperCase();
    if (m === 'GET') return api.get(path, auth.token);
    if (m === 'POST') return api.post(path, body ?? {}, auth.token);
    if (m === 'PUT') return api.put(path, body ?? {}, auth.token);
    if (m === 'PATCH' && typeof api.patch === 'function') {
      return api.patch(path, body ?? {}, auth.token);
    }
    if (m === 'DELETE' && typeof api.del === 'function') {
      return api.del(path, auth.token);
    }

    const base = import.meta.env.VITE_API_URL || '/api';
    const res = await fetch(`${base}${path}`, {
      method: m,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || 'Error en la operación');
    return data;
  }

  const refresh = useCallback(() => {
    if (!auth?.token) return;
    setLoading(true);
    Promise.all([
      api.get('/users', auth.token),
      api.get('/users/roles', auth.token).catch(() => []),
      api.get('/users/org-structure', auth.token).catch(() => ({
        qaHeadName: '',
        chapterMembers: [],
        squads: [],
      })),
    ])
      .then(([usersData, rolesData, orgData]) => {
        const allUsers = Array.isArray(usersData) ? usersData : [];
        const scopedUsers =
          isSquadAdmin && currentUser.squadId
            ? allUsers.filter((u) => Number(u.squadId) === Number(currentUser.squadId))
            : allUsers;

        setUsers(scopedUsers);
        setRoles(Array.isArray(rolesData) ? rolesData : []);
        setQaHeadName(orgData?.qaHeadName || 'Joseph');
        setChapterMembers(Array.isArray(orgData?.chapterMembers) ? orgData.chapterMembers : []);
        setSquads(Array.isArray(orgData?.squads) ? orgData.squads : []);

        if (isSquadAdmin && currentUser.squadId) {
          setSquadFilter(String(currentUser.squadId));
        }
      })
      .catch((err) => setError(err.message || 'Error al cargar datos'))
      .finally(() => setLoading(false));
  }, [auth?.token, isSquadAdmin, currentUser.squadId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, chapterFilter, squadFilter, roleFilter, statusFilter]);

  const mySquadObj = useMemo(
    () => squads.find((s) => Number(s.id) === Number(currentUser.squadId)),
    [squads, currentUser.squadId]
  );

  // Super Admin puede elegir cualquier rol; ADMIN_SQUAD puede elegir todos excepto ADMIN
  const assignableRoles = useMemo(() => {
    if (isSuperAdmin) return roles;
    if (isSquadAdmin) {
      return roles.filter((r) => (r.name || '').toUpperCase() !== 'ADMIN');
    }
    return [];
  }, [roles, isSuperAdmin, isSquadAdmin]);

  const formAvailableSquads = useMemo(
    () =>
      form.chapterMemberId
        ? squads.filter((s) => Number(s.chapterMemberId) === Number(form.chapterMemberId))
        : [],
    [squads, form.chapterMemberId]
  );

  const filterAvailableSquads = useMemo(
    () =>
      chapterFilter !== 'TODOS'
        ? squads.filter((s) => Number(s.chapterMemberId) === Number(chapterFilter))
        : squads,
    [squads, chapterFilter]
  );

  function openCreateModal() {
    setError('');
    const lockedSquad = isSquadAdmin && mySquadObj ? mySquadObj : null;

    const defaultChapterId = lockedSquad?.chapterMemberId
      ? String(lockedSquad.chapterMemberId)
      : chapterFilter !== 'TODOS'
      ? String(chapterFilter)
      : chapterMembers[0]?.id
      ? String(chapterMembers[0].id)
      : '';

    const squadsForDefaultChapter = defaultChapterId
      ? squads.filter((s) => Number(s.chapterMemberId) === Number(defaultChapterId))
      : [];

    const defaultSquadId = lockedSquad
      ? String(lockedSquad.id)
      : squadFilter !== 'TODOS'
      ? String(squadFilter)
      : squadsForDefaultChapter[0]?.id
      ? String(squadsForDefaultChapter[0].id)
      : '';

    const defaultRole =
      assignableRoles.find(
        (r) => !['ADMIN', 'ADMIN_SQUAD'].includes(r.name.toUpperCase())
      ) || assignableRoles[0];

    setForm({
      name: '',
      email: '',
      password: '',
      chapterMemberId: defaultChapterId,
      squadId: defaultSquadId,
      roleId: defaultRole ? String(defaultRole.id) : '',
      isTemporary: false,
      accessExpiresAt: '',
    });
    setFormModal({ open: true, mode: 'create', userId: null });
  }

  function openEditModal(user) {
    setError('');
    setForm({
      name: user.name || '',
      email: user.email || '',
      password: '',
      chapterMemberId: user.chapterMemberId ? String(user.chapterMemberId) : '',
      squadId: user.squadId ? String(user.squadId) : '',
      roleId: user.roleId ? String(user.roleId) : '',
      isTemporary: Boolean(user.isTemporary),
      accessExpiresAt: user.accessExpiresAt
        ? new Date(user.accessExpiresAt).toISOString().slice(0, 16)
        : '',
    });
    setFormModal({ open: true, mode: 'edit', userId: user.id });
  }

  function handleChapterChangeInForm(newChapterId) {
    const matchingSquads = squads.filter(
      (s) => Number(s.chapterMemberId) === Number(newChapterId)
    );
    setForm((prev) => ({
      ...prev,
      chapterMemberId: newChapterId,
      squadId: matchingSquads[0]?.id ? String(matchingSquads[0].id) : '',
    }));
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!form.chapterMemberId || !form.squadId) {
      setError('Debes seleccionar un Chapter Member y un Squad asignado.');
      return;
    }

    if (form.isTemporary && !form.accessExpiresAt) {
      setError('Debes indicar la fecha y hora de vencimiento para el usuario temporal (préstamo).');
      return;
    }

    setSubmitting(true);
    const payload = {
      name: form.name,
      email: form.email,
      squadId: Number(form.squadId),
      roleId: Number(form.roleId),
      isTemporary: Boolean(form.isTemporary),
      accessExpiresAt: form.isTemporary ? new Date(form.accessExpiresAt).toISOString() : null,
      ...(formModal.mode === 'create' ? { password: form.password } : {}),
    };

    try {
      if (formModal.mode === 'create') {
        await api.post('/users', payload, auth.token);
        triggerSuccess(
          form.isTemporary
            ? '¡Usuario de préstamo registrado con fecha de expiración!'
            : '¡Usuario registrado y asignado al Squad!'
        );
      } else {
        await apiRequest('PUT', `/users/${formModal.userId}`, payload);
        triggerSuccess('¡Usuario actualizado correctamente!');
      }
      setFormModal({ open: false, mode: 'create', userId: null });
      refresh();
    } catch (err) {
      setError(err.message || 'Error al guardar usuario');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleExtendOrMakePermanent(makePermanent) {
    if (!tempModal.user) return;
    if (!makePermanent && !tempModal.accessExpiresAt) {
      setError('Selecciona la nueva fecha y hora de vencimiento.');
      return;
    }

    setTempModal((prev) => ({ ...prev, loading: true }));
    try {
      await apiRequest('PATCH', `/squad-governance/users/${tempModal.user.id}/access-type`, {
        makePermanent,
        accessExpiresAt: makePermanent ? null : new Date(tempModal.accessExpiresAt).toISOString(),
      });
      triggerSuccess(
        makePermanent
          ? `${tempModal.user.name} ahora tiene acceso permanente en el Squad.`
          : `Préstamo de ${tempModal.user.name} extendido correctamente.`
      );
      setTempModal({ open: false, user: null, accessExpiresAt: '', loading: false });
      refresh();
    } catch (err) {
      setError(err.message || 'Error actualizando el acceso temporal.');
      setTempModal((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleSaveDelegation(e) {
    e.preventDefault();
    const targetSquadId = mySquadObj?.id || Number(squadFilter);
    if (!targetSquadId) return;

    if (delegateModal.delegateUserId && !delegateModal.delegateUntil) {
      setError('Indica hasta qué fecha y hora estará activo el Segundo Mando.');
      return;
    }

    setDelegateModal((prev) => ({ ...prev, loading: true }));
    try {
      await apiRequest('POST', `/squad-governance/users/squads/${targetSquadId}/delegate`, {
        delegateUserId: delegateModal.delegateUserId ? Number(delegateModal.delegateUserId) : null,
        delegateUntil: delegateModal.delegateUntil
          ? new Date(delegateModal.delegateUntil).toISOString()
          : null,
      });
      triggerSuccess(
        delegateModal.delegateUserId
          ? 'Segundo Mando temporal asignado en el Squad.'
          : 'Delegación de Segundo Mando revocada.'
      );
      setDelegateModal({ open: false, delegateUserId: '', delegateUntil: '', loading: false });
      refresh();
    } catch (err) {
      setError(err.message || 'Error al delegar mando del Squad.');
      setDelegateModal((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleCreateRole(e) {
    e.preventDefault();
    setError('');

    const rolesToCreate = roleModal.customToggle
      ? roleModal.customName.trim()
        ? [roleModal.customName.trim().toUpperCase().replace(/\s+/g, '_')]
        : []
      : roleModal.selectedStandardRoles;

    if (rolesToCreate.length === 0) {
      setError(
        roleModal.customToggle
          ? 'Escribe el nombre del rol personalizado.'
          : 'Selecciona al menos un rol disponible para crear.'
      );
      return;
    }

    setRoleModal((prev) => ({ ...prev, loading: true }));
    try {
      for (const rName of rolesToCreate) {
        await api.post('/users/roles', { name: rName }, auth.token);
      }
      setRoleModal({
        open: false,
        selectedStandardRoles: [],
        customToggle: false,
        customName: '',
        loading: false,
      });
      triggerSuccess(
        rolesToCreate.length === 1
          ? `Rol "${formatRoleLabel(rolesToCreate[0])}" creado correctamente.`
          : `${rolesToCreate.length} roles creados correctamente.`
      );
      refresh();
    } catch (err) {
      setError(err.message || 'Error al crear rol');
      setRoleModal((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleCreateChapterMember(e) {
    e.preventDefault();
    setError('');
    if (!chapterModal.email.trim()) {
      setError('El correo es obligatorio para que el Chapter Member inicie sesión con rol ADMIN_SQUAD.');
      return;
    }

    setChapterModal((prev) => ({ ...prev, loading: true }));
    try {
      const created = await api.post(
        '/users/chapter-members',
        {
          name: chapterModal.name,
          email: chapterModal.email,
          password: chapterModal.password,
          qaHeadName,
        },
        auth.token
      );
      setChapterModal({ open: false, name: '', email: '', password: '', loading: false });
      triggerSuccess(
        created.tempPassword
          ? `Chapter Member "${created.name}" creado con rol ADMIN_SQUAD. Contraseña temporal: ${created.tempPassword}`
          : `Chapter Member "${created.name}" creado con rol ADMIN_SQUAD.`
      );
      refresh();
    } catch (err) {
      setError(err.message || 'Error al crear Chapter Member');
      setChapterModal((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleCreateSquad(e) {
    e.preventDefault();
    setError('');
    setSquadModal((prev) => ({ ...prev, loading: true }));
    try {
      const created = await api.post(
        '/users/squads',
        {
          name: squadModal.name,
          description: squadModal.description,
          chapterMemberId: Number(squadModal.chapterMemberId),
        },
        auth.token
      );
      setSquadModal({ open: false, name: '', description: '', chapterMemberId: '', loading: false });
      triggerSuccess(`Squad "${created.name}" asignado a ${created.chapterMember?.name || 'Chapter Member'}.`);
      refresh();
    } catch (err) {
      setError(err.message || 'Error al crear Squad');
      setSquadModal((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleToggleStatus(user) {
    setError('');
    setSuccessMessage('');
    const nextActive = user.active === false;

    try {
      await apiRequest('PATCH', `/users/${user.id}/status`, { active: nextActive });
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, active: nextActive } : u))
      );
      triggerSuccess(
        nextActive ? `Usuario ${user.name} activado.` : `Usuario ${user.name} desactivado.`
      );
    } catch (err) {
      setError(err.message || 'Error al cambiar estado del usuario');
    }
  }

  async function handleConfirmResetPassword(e) {
    if (e) e.preventDefault();
    if (!resetModal.user) return;
    setError("");
    setSuccessMessage("");

    if (resetModal.mode === "MANUAL") {
      if (!resetModal.newPassword || resetModal.newPassword.trim().length < 6) {
        setError("La nueva contraseña debe tener al menos 6 caracteres.");
        return;
      }

      setResetModal((prev) => ({ ...prev, loading: true }));
      try {
        const res = await apiRequest(
          "PUT",
          `/users/${resetModal.user.id}/password`,
          {
            newPassword: resetModal.newPassword.trim(),
            mustChangePassword: resetModal.mustChangePassword,
          }
        );
        triggerSuccess(
          res?.message || `Contraseña actualizada para ${resetModal.user.name}.`
        );
        setResetModal({
          open: false,
          user: null,
          mode: "MANUAL",
          newPassword: "",
          showPassword: false,
          mustChangePassword: false,
          loading: false,
          tempPasswordFallback: "",
        });
      } catch (err) {
        setError(err.message || "Error al actualizar la contraseña");
        setResetModal((prev) => ({ ...prev, loading: false }));
      }
      return;
    }

    setResetModal((prev) => ({
      ...prev,
      loading: true,
      tempPasswordFallback: "",
    }));

    try {
      const res = await apiRequest(
        "POST",
        `/users/${resetModal.user.id}/reset-password`,
        {}
      );
      if (res?.emailSent) {
        triggerSuccess(
          res.message || `Contraseña temporal enviada a ${resetModal.user.email}`
        );
        setResetModal({
          open: false,
          user: null,
          mode: "MANUAL",
          newPassword: "",
          showPassword: false,
          mustChangePassword: false,
          loading: false,
          tempPasswordFallback: "",
        });
      } else {
        setResetModal((prev) => ({
          ...prev,
          loading: false,
          tempPasswordFallback: res?.tempPassword || "Actualizada en BD",
        }));
        triggerSuccess(res?.message || "Contraseña temporal generada.");
      }
    } catch (err) {
      setError(err.message || "Error al restablecer contraseña");
      setResetModal((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleConfirmDelete() {
    if (!deleteModal.user) return;
    setError('');
    setSuccessMessage('');
    setDeleteModal((prev) => ({ ...prev, loading: true }));

    try {
      await apiRequest('DELETE', `/users/${deleteModal.user.id}`);
      triggerSuccess(`Usuario ${deleteModal.user.name} eliminado.`);
      setDeleteModal({ open: false, user: null, loading: false });
      refresh();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el usuario');
      setDeleteModal({ open: false, user: null, loading: false });
    }
  }

  const totalUsers = users.length;
  const countActivos = users.filter((u) => u.active !== false).length;
  const countInactivos = users.filter((u) => u.active === false).length;
  const countTemporales = users.filter((u) => u.isTemporary).length;

  const selectedSquadObj =
    squadFilter !== 'TODOS'
      ? squads.find((s) => Number(s.id) === Number(squadFilter))
      : null;

  const formSelectedRole = roles.find((r) => Number(r.id) === Number(form.roleId));
  const formRoleVariant = getRoleVariant(formSelectedRole?.name);
  const formSelectedChapter = chapterMembers.find(
    (c) => Number(c.id) === Number(form.chapterMemberId)
  );
  const formSelectedSquad = squads.find((s) => Number(s.id) === Number(form.squadId));

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        const query = searchTerm.toLowerCase();
        const matchesSearch =
          (u.name || '').toLowerCase().includes(query) ||
          (u.email || '').toLowerCase().includes(query) ||
          (u.squadName || '').toLowerCase().includes(query) ||
          (u.chapterMemberName || '').toLowerCase().includes(query);
        if (!matchesSearch) return false;

        if (chapterFilter !== 'TODOS' && Number(u.chapterMemberId) !== Number(chapterFilter)) {
          return false;
        }

        if (squadFilter !== 'TODOS' && Number(u.squadId) !== Number(squadFilter)) {
          return false;
        }

        if (roleFilter !== 'TODOS' && Number(u.roleId) !== Number(roleFilter)) {
          return false;
        }

        const isActive = u.active !== false;
        if (statusFilter === 'ACTIVOS' && !isActive) return false;
        if (statusFilter === 'INACTIVOS' && isActive) return false;
        if (statusFilter === 'PRESTAMO' && !u.isTemporary) return false;

        return true;
      }),
    [users, searchTerm, chapterFilter, squadFilter, roleFilter, statusFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedUsers = filteredUsers.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const activeSquadForDelegation = mySquadObj || selectedSquadObj;
  const activeDelegateUser =
    activeSquadForDelegation?.delegateUserId &&
    activeSquadForDelegation?.delegateUntil &&
    new Date(activeSquadForDelegation.delegateUntil) > new Date()
      ? users.find((u) => Number(u.id) === Number(activeSquadForDelegation.delegateUserId))
      : null;

  const kpiCards = [
    {
      id: 'JEFE',
      label: isSquadAdmin ? 'Squad Administrado' : 'Jefe de QA (Chapter Lead)',
      value: isSquadAdmin ? mySquadObj?.name || 'Mi Squad' : qaHeadName,
      sub: isSquadAdmin
        ? `Chapter: ${mySquadObj?.chapterMember?.name || 'Asignado'}`
        : `${chapterMembers.length} Chapter Members · ${squads.length} Squads`,
      theme: 'amber',
      isSelected: false,
      onClick: () => {
        if (!isSquadAdmin) {
          setChapterFilter('TODOS');
          setSquadFilter('TODOS');
        }
      },
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ),
    },
    {
      id: 'TOTAL',
      label: 'Ejecutadores QA',
      value: totalUsers,
      sub: `${countTemporales} en préstamo temporal`,
      theme: 'blue',
      isSelected: statusFilter === 'TODOS' && roleFilter === 'TODOS',
      onClick: () => {
        setStatusFilter('TODOS');
        setRoleFilter('TODOS');
      },
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      id: 'ACTIVOS',
      label: 'Usuarios Activos',
      value: countActivos,
      sub: 'Con acceso habilitado',
      theme: 'green',
      isSelected: statusFilter === 'ACTIVOS',
      onClick: () => setStatusFilter((prev) => (prev === 'ACTIVOS' ? 'TODOS' : 'ACTIVOS')),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <polyline points="16 11 18 13 22 9" />
        </svg>
      ),
    },
    {
      id: 'PRESTAMO',
      label: 'En Préstamo (Temporal)',
      value: countTemporales,
      sub: `${countInactivos} inactivos / vencidos`,
      theme: 'red',
      isSelected: statusFilter === 'PRESTAMO',
      onClick: () => setStatusFilter((prev) => (prev === 'PRESTAMO' ? 'TODOS' : 'PRESTAMO')),
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      ),
    },
  ];

  return (
    <div className="users-admin-container">
      {/* Header */}
      <div className="ua-header">
        <div>
          <h1 className="ua-title">
            {isSquadAdmin
              ? `Administración de Squad: ${mySquadObj?.name || ''}`
              : 'Usuarios, Chapter Members y Squads'}
          </h1>
          <p className="ua-subtitle">
            {isSquadAdmin
              ? 'Gestiona integrantes, roles operativos, préstamos y segundo mando de tu Squad.'
              : `Jerarquía QA: ${qaHeadName} (Jefe de QA) → Chapter Member → Squad → Rol.`}
          </p>
        </div>

        <div className="ua-header-actions">
          {error && (
            <div className="ua-alert ua-alert--error">
              <span>⚠️ {error}</span>
              <span className="ua-alert-close" onClick={() => setError('')}>✕</span>
            </div>
          )}

          {successMessage && (
            <div className="ua-alert ua-alert--success">
              <span>✅ {successMessage}</span>
              <span className="ua-alert-close" onClick={() => setSuccessMessage('')}>✕</span>
            </div>
          )}

          {activeSquadForDelegation && (
            <button
              type="button"
              className="ua-top-btn ua-top-btn--chapter"
              onClick={() =>
                setDelegateModal({
                  open: true,
                  delegateUserId: activeSquadForDelegation.delegateUserId
                    ? String(activeSquadForDelegation.delegateUserId)
                    : '',
                  delegateUntil: activeSquadForDelegation.delegateUntil
                    ? new Date(activeSquadForDelegation.delegateUntil).toISOString().slice(0, 16)
                    : '',
                  loading: false,
                })
              }
            >
              🛡️ Segundo Mando
            </button>
          )}

          {/* Solo Super Admin puede crear Roles, Chapter Members y Squads */}
          {isSuperAdmin && (
            <>
              <button
                type="button"
                className="ua-top-btn ua-top-btn--role"
                onClick={() =>
                  setRoleModal({
                    open: true,
                    selectedStandardRoles: [],
                    customToggle: false,
                    customName: '',
                    loading: false,
                  })
                }
              >
                + Rol
              </button>

              <button
                type="button"
                className="ua-top-btn ua-top-btn--chapter"
                onClick={() =>
                  setChapterModal({ open: true, name: '', email: '', password: '', loading: false })
                }
              >
                + Chapter Member
              </button>

              <button
                type="button"
                className="ua-top-btn ua-top-btn--squad"
                onClick={() =>
                  setSquadModal({
                    open: true,
                    name: '',
                    description: '',
                    chapterMemberId: chapterMembers[0]?.id ? String(chapterMembers[0].id) : '',
                    loading: false,
                  })
                }
              >
                + Nuevo Squad
              </button>
            </>
          )}

          {(isSuperAdmin || isSquadAdmin) && (
            <button
              type="button"
              className="ua-top-btn--primary"
              onClick={openCreateModal}
            >
              <span className="ua-top-btn-plus">+</span> Nuevo Usuario / Préstamo
            </button>
          )}
        </div>
      </div>

      {/* Aviso de Segundo Mando activo en el Squad */}
      {activeDelegateUser && (
        <div className="ua-hierarchy-banner" style={{ marginBottom: '14px' }}>
          <div className="ua-hierarchy-chain">
            <div>
              <div className="ua-hierarchy-tag ua-hierarchy-tag--blue">
                Segundo Mando Activo (Delegación Temporal)
              </div>
              <div className="ua-hierarchy-val ua-hierarchy-val--blue">
                {activeDelegateUser.name} · Facultades de Admin Squad hasta{' '}
                {new Date(activeSquadForDelegation.delegateUntil).toLocaleString('es-HN')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4 Cards de Resumen */}
      <div className="ua-kpi-grid">
        {kpiCards.map((card) => (
          <div
            key={card.id}
            className={`kpi-user-card ${card.isSelected ? 'kpi-user-card--selected' : ''}`}
            onClick={card.onClick}
          >
            <div className={`ua-kpi-icon ua-kpi-icon--${card.theme}`}>{card.icon}</div>
            <div>
              <div className="ua-kpi-label">{card.label}</div>
              <div className="ua-kpi-value">{loading ? '—' : card.value}</div>
              <div className={`ua-kpi-sub ua-kpi-sub--${card.theme}`}>{card.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Barra de Búsqueda + Filtros */}
      <div className="ua-toolbar">
        <div className="ua-search-wrap">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#94a3b8"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="ua-search-icon"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="ua-input ua-input--search input-focus"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar ejecutador, chapter o squad..."
          />
        </div>

        <div className="ua-filters-group">
          {isSuperAdmin && (
            <>
              <select
                className={`ua-input ua-filter-select ua-filter-select--chapter input-focus ${
                  chapterFilter !== 'TODOS' ? 'ua-filter-select--chapter-active' : ''
                }`}
                value={chapterFilter}
                onChange={(e) => {
                  setChapterFilter(e.target.value);
                  setSquadFilter('TODOS');
                }}
              >
                <option value="TODOS">Todos los Chapter ({chapterMembers.length})</option>
                {chapterMembers.map((cm) => (
                  <option key={cm.id} value={cm.id}>
                    Chapter: {cm.name} ({cm.squads?.length || 0} squads)
                  </option>
                ))}
              </select>

              <select
                className={`ua-input ua-filter-select ua-filter-select--squad input-focus ${
                  squadFilter !== 'TODOS' ? 'ua-filter-select--squad-active' : ''
                }`}
                value={squadFilter}
                onChange={(e) => setSquadFilter(e.target.value)}
              >
                <option value="TODOS">Todos los Squads ({filterAvailableSquads.length})</option>
                {filterAvailableSquads.map((sq) => (
                  <option key={sq.id} value={sq.id}>
                    Squad: {sq.name} ({sq.users?.length || 0})
                  </option>
                ))}
              </select>
            </>
          )}

          <select
            className="ua-input ua-filter-select ua-filter-select--role input-focus"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="TODOS">Todos los roles ({roles.length})</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {formatRoleLabel(r.name)}
              </option>
            ))}
          </select>

          <select
            className="ua-input ua-filter-select ua-filter-select--status input-focus"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="TODOS">Todos ({totalUsers})</option>
            <option value="ACTIVOS">Activos ({countActivos})</option>
            <option value="PRESTAMO">En Préstamo ({countTemporales})</option>
            <option value="INACTIVOS">Inactivos ({countInactivos})</option>
          </select>
        </div>
      </div>

      {/* Paginación Superior */}
      <div className="ua-pagination-bar">
        <div className="ua-pagination-info">
          Página <strong className="ua-pagination-strong">{safePage}</strong> de{' '}
          <strong className="ua-pagination-strong">{totalPages}</strong>
          <span className="ua-pagination-total">
            ({filteredUsers.length} {filteredUsers.length === 1 ? 'usuario' : 'usuarios'})
          </span>
        </div>

        <div className="ua-pagination-btns">
          <button
            type="button"
            className="ua-page-btn ua-page-btn--prev"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          >
            ← Anterior
          </button>

          <button
            type="button"
            className="ua-page-btn ua-page-btn--next"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          >
            Siguiente →
          </button>
        </div>
      </div>

      {/* Tabla de Usuarios */}
      <div className="ua-table-wrap">
        <div className="ua-table-grid ua-table-head">
          <span>Ejecutador</span>
          <span>Correo</span>
          <span>Chapter Member / Squad</span>
          <span>Rol</span>
          <span>Tipo / Estado</span>
          <span className="ua-th-right">Acciones</span>
        </div>

        {loading ? (
          <div className="ua-state-box">Cargando usuarios...</div>
        ) : paginatedUsers.length === 0 ? (
          <div className="ua-state-box ua-state-box--bordered">
            No hay usuarios que coincidan con los filtros seleccionados.
          </div>
        ) : (
          paginatedUsers.map((u) => {
            const isActive = u.active !== false;
            const roleVariant = getRoleVariant(u.role);

            return (
              <div
                key={u.id}
                className={`ua-table-grid user-item-card ${
                  isActive ? '' : 'user-item-card--inactive'
                }`}
              >
                <div
                  className="ua-user-cell"
                  onClick={() => setProfileUserId(u.id)}
                  title="Ver perfil del ejecutador"
                >
                  <div className={`ua-avatar ua-avatar--${roleVariant}`}>
                    {getInitials(u.name)}
                  </div>
                  <div>
                    <div className="ua-user-name">{u.name}</div>
                    <div className="ua-user-meta">
                      ID #{u.id} · {u.executionsCount || 0} ejecuciones
                    </div>
                  </div>
                </div>

                <div className="ua-email-cell">{u.email}</div>

                <div className="ua-org-cell">
                  {u.squadName ? (
                    <div>
                      <div className="ua-squad-name">{u.squadName}</div>
                      <div className="ua-chapter-name">
                        Chapter: {u.chapterMemberName || 'Sin asignar'}
                      </div>
                    </div>
                  ) : (
                    <span className="ua-unassigned">Sin Squad asignado</span>
                  )}
                </div>

                <div>
                  <span className={`ua-role-badge ua-role-badge--${roleVariant}`}>
                    {getRoleIcon(roleVariant)} {formatRoleLabel(u.role)}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span
                    className={`ua-status-badge ${
                      isActive ? 'ua-status-badge--active' : 'ua-status-badge--inactive'
                    }`}
                  >
                    <span className="ua-status-dot" />
                    {isActive ? 'Activo' : 'Inactivo'}
                  </span>

                  {u.isTemporary ? (
                    <span
                      style={{
                        fontSize: '0.72rem',
                        color: '#d97706',
                        fontWeight: 600,
                      }}
                    >
                      ⏳ Préstamo:{' '}
                      {u.accessExpiresAt
                        ? new Date(u.accessExpiresAt).toLocaleDateString('es-HN')
                        : 'Temporal'}
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                      Permanente
                    </span>
                  )}
                </div>

                <div className="ua-actions-cell">
                  {u.isTemporary && (
                    <button
                      type="button"
                      className="action-icon-btn action-icon-btn--activate"
                      title="Extender préstamo o hacer permanente"
                      onClick={() =>
                        setTempModal({
                          open: true,
                          user: u,
                          accessExpiresAt: u.accessExpiresAt
                            ? new Date(u.accessExpiresAt).toISOString().slice(0, 16)
                            : '',
                          loading: false,
                        })
                      }
                    >
                      ⏳
                    </button>
                  )}

                  <button
                    type="button"
                    className="action-icon-btn action-icon-btn--view"
                    title="Ver perfil del ejecutador"
                    onClick={() => setProfileUserId(u.id)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="action-icon-btn action-icon-btn--edit"
                    title="Editar usuario, Squad y Rol"
                    onClick={() => openEditModal(u)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className={`action-icon-btn ${
                      isActive ? 'action-icon-btn--deactivate' : 'action-icon-btn--activate'
                    }`}
                    title={isActive ? 'Desactivar usuario' : 'Activar usuario'}
                    onClick={() => handleToggleStatus(u)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                      <line x1="12" y1="2" x2="12" y2="12" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="action-icon-btn action-icon-btn--reset"
                    title="Cambiar o restablecer contraseña"
                    onClick={() =>
                      setResetModal({
                        open: true,
                        user: u,
                        mode: "MANUAL",
                        newPassword: "",
                        showPassword: false,
                        mustChangePassword: false,
                        loading: false,
                        tempPasswordFallback: "",
                      })
                    }
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="action-icon-btn action-icon-btn--delete"
                    title="Eliminar usuario"
                    onClick={() => setDeleteModal({ open: true, user: u, loading: false })}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ExecutorProfileModal
        userId={profileUserId}
        token={auth?.token}
        onClose={() => setProfileUserId(null)}
        onSelectUser={(id) => setProfileUserId(id)}
      />

      {/* MODAL 1: Crear / Editar Ejecutador QA (con opción Préstamo Temporal) */}
      {formModal.open && (
        <div
          className="ua-modal-overlay"
          onClick={() => setFormModal({ open: false, mode: 'create', userId: null })}
        >
          <div className="ua-modal-card ua-modal-card--user" onClick={(e) => e.stopPropagation()}>
            <div className="ua-modal-dark-header ua-modal-dark-header--lg">
              <div className="ua-modal-hero ua-modal-hero--lg">
                <div
                  className={`ua-modal-avatar ua-modal-avatar--lg ua-modal-avatar--${formRoleVariant}`}
                >
                  {getInitials(form.name, 'QA')}
                </div>

                <div>
                  <div className="ua-modal-title-row">
                    <h3 className="ua-modal-title ua-modal-title--lg">
                      {form.name.trim()
                        ? form.name.trim()
                        : formModal.mode === 'create'
                        ? 'Registrar ejecutador QA'
                        : 'Editar ejecutador QA'}
                    </h3>
                    <span className="ua-modal-pill ua-modal-pill--green">
                      ● {form.isTemporary ? 'Préstamo Temporal' : 'Permanente'}
                    </span>
                  </div>

                  <div className="ua-modal-subtitle ua-modal-subtitle--lg">
                    {form.email.trim() || 'Ingresa el correo corporativo del ejecutador'}
                  </div>

                  <div className="ua-modal-badge-wrap--lg">
                    <span className={`ua-modal-hero-badge ua-modal-hero-badge--${formRoleVariant}`}>
                      {getRoleIcon(formRoleVariant)}{' '}
                      {formatRoleLabel(formSelectedRole?.name || 'QA_FUNCIONAL')}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="ua-modal-close-btn"
                onClick={() => setFormModal({ open: false, mode: 'create', userId: null })}
              >
                ✕
              </button>
            </div>

            <form className="ua-modal-body--lg" onSubmit={handleFormSubmit}>
              <div className="ua-field">
                <label className="ua-label">Nombre completo *</label>
                <input
                  className="ua-input input-focus"
                  placeholder="Nombre completo"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className={formModal.mode === 'create' ? 'ua-form-grid-2' : 'ua-form-grid-1'}>
                <div>
                  <label className="ua-label">Correo electrónico *</label>
                  <input
                    className="ua-input input-focus"
                    type="email"
                    placeholder="correo.correo@ficohsa.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                </div>

                {formModal.mode === 'create' && (
                  <div>
                    <label className="ua-label">Contraseña temporal *</label>
                    <input
                      className="ua-input input-focus"
                      type="password"
                      placeholder="••••••••"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      required
                    />
                  </div>
                )}
              </div>

              {/* Bloque de Acceso Temporal (Préstamo de otro Squad) */}
              <div className="ua-org-box" style={{ marginBottom: '12px' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontWeight: 600,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={form.isTemporary}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        isTemporary: e.target.checked,
                        accessExpiresAt: e.target.checked ? form.accessExpiresAt : '',
                      })
                    }
                  />
                  ⏳ Usuario temporal (Préstamo al Squad por tiempo limitado)
                </label>

                {form.isTemporary && (
                  <div style={{ marginTop: '10px' }}>
                    <label className="ua-label">Fecha y hora de vencimiento del préstamo *</label>
                    <input
                      type="datetime-local"
                      className="ua-input input-focus"
                      value={form.accessExpiresAt}
                      onChange={(e) => setForm({ ...form, accessExpiresAt: e.target.value })}
                      required
                    />
                  </div>
                )}
              </div>

              {/* Estructura Organizacional QA */}
              <div className="ua-org-box">
                <div className="ua-org-box-title">Estructura Organizacional QA</div>

                <div className="ua-preview-grid-3">
                  <div className="ua-preview-card ua-preview-card--amber">
                    <div className="ua-preview-tag ua-preview-tag--amber">Jefe de QA</div>
                    <div className="ua-preview-val ua-preview-val--amber">{qaHeadName}</div>
                  </div>

                  <div className="ua-preview-card ua-preview-card--blue">
                    <div className="ua-preview-tag ua-preview-tag--blue">Chapter Member</div>
                    <div className="ua-preview-val ua-preview-val--blue">
                      {formSelectedChapter ? formSelectedChapter.name : 'Sin asignar'}
                    </div>
                  </div>

                  <div className="ua-preview-card ua-preview-card--green">
                    <div className="ua-preview-tag ua-preview-tag--green">Squad</div>
                    <div className="ua-preview-val ua-preview-val--green">
                      {formSelectedSquad ? formSelectedSquad.name : 'Sin Squad'}
                    </div>
                  </div>
                </div>

                <div className="ua-form-grid-cascade">
                  <div>
                    <label className="ua-label">1. Chapter Member *</label>
                    <select
                      className="ua-input input-focus"
                      value={form.chapterMemberId}
                      onChange={(e) => handleChapterChangeInForm(e.target.value)}
                      disabled={isSquadAdmin}
                      required
                    >
                      <option value="">-- Seleccionar --</option>
                      {chapterMembers.map((cm) => (
                        <option key={cm.id} value={cm.id}>
                          {cm.name} ({cm.squads?.length || 0} squads)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="ua-label">2. Squad asignado *</label>
                    <select
                      className="ua-input input-focus"
                      value={form.squadId}
                      onChange={(e) => setForm({ ...form, squadId: e.target.value })}
                      disabled={isSquadAdmin || !form.chapterMemberId}
                      required
                    >
                      <option value="">-- Seleccionar --</option>
                      {formAvailableSquads.map((sq) => (
                        <option key={sq.id} value={sq.id}>
                          {sq.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="ua-label">3. Rol del usuario *</label>
                  <select
                    className="ua-input input-focus"
                    value={form.roleId}
                    onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                    required
                  >
                    {assignableRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {formatRoleLabel(r.name)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="ua-modal-footer">
                <button
                  type="button"
                  className="ua-btn-cancel"
                  onClick={() => setFormModal({ open: false, mode: 'create', userId: null })}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="ua-btn-submit ua-btn-submit--dark"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Guardando...'
                    : formModal.mode === 'create'
                    ? 'Crear usuario'
                    : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EXTRA A: Gestionar Préstamo Temporal (Extender o Hacer Permanente) */}
      {tempModal.open && tempModal.user && (
        <div
          className="ua-modal-overlay"
          onClick={() => setTempModal({ open: false, user: null, accessExpiresAt: '', loading: false })}
        >
          <div className="ua-modal-card ua-modal-card--compact" onClick={(e) => e.stopPropagation()}>
            <h3 className="ua-compact-title">⏳ Gestionar acceso en préstamo</h3>
            <p className="ua-compact-text">
              Integrante: <strong className="ua-text-dark">{tempModal.user.name}</strong>
            </p>

            <div className="ua-field">
              <label className="ua-label">Nueva fecha/hora de expiración</label>
              <input
                type="datetime-local"
                className="ua-input input-focus"
                value={tempModal.accessExpiresAt}
                onChange={(e) =>
                  setTempModal((prev) => ({ ...prev, accessExpiresAt: e.target.value }))
                }
              />
            </div>

            <div className="ua-modal-footer" style={{ flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                className="ua-btn-cancel ua-btn-cancel--compact"
                disabled={tempModal.loading}
                onClick={() =>
                  setTempModal({ open: false, user: null, accessExpiresAt: '', loading: false })
                }
              >
                Cerrar
              </button>

              <button
                type="button"
                className="ua-btn-submit ua-btn-submit--blue"
                disabled={tempModal.loading}
                onClick={() => handleExtendOrMakePermanent(false)}
              >
                Extender tiempo
              </button>

              <button
                type="button"
                className="ua-btn-submit ua-btn-submit--dark"
                disabled={tempModal.loading}
                onClick={() => handleExtendOrMakePermanent(true)}
              >
                ✓ Hacer Permanente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EXTRA B: Delegar Segundo Mando del Squad */}
      {delegateModal.open && (
        <div
          className="ua-modal-overlay"
          onClick={() =>
            setDelegateModal({ open: false, delegateUserId: '', delegateUntil: '', loading: false })
          }
        >
          <div className="ua-modal-card ua-modal-card--compact" onClick={(e) => e.stopPropagation()}>
            <h3 className="ua-compact-title">🛡️ Delegar Segundo Mando del Squad</h3>
            <p className="ua-compact-text">
              Asigna temporalmente permisos de Admin del Squad a otro miembro por vacaciones o incapacidad.
            </p>

            <form onSubmit={handleSaveDelegation}>
              <div className="ua-field">
                <label className="ua-label">Integrante del Squad</label>
                <select
                  className="ua-input input-focus"
                  value={delegateModal.delegateUserId}
                  onChange={(e) =>
                    setDelegateModal((prev) => ({ ...prev, delegateUserId: e.target.value }))
                  }
                >
                  <option value="">-- Sin segundo mando (Revocar delegación) --</option>
                  {users
                    .filter((u) => u.active !== false && Number(u.id) !== Number(currentUser.id))
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({formatRoleLabel(u.role)})
                      </option>
                    ))}
                </select>
              </div>

              {delegateModal.delegateUserId && (
                <div className="ua-field">
                  <label className="ua-label">Delegado hasta *</label>
                  <input
                    type="datetime-local"
                    className="ua-input input-focus"
                    value={delegateModal.delegateUntil}
                    onChange={(e) =>
                      setDelegateModal((prev) => ({ ...prev, delegateUntil: e.target.value }))
                    }
                    required
                  />
                </div>
              )}

              <div className="ua-modal-footer">
                <button
                  type="button"
                  className="ua-btn-cancel ua-btn-cancel--compact"
                  disabled={delegateModal.loading}
                  onClick={() =>
                    setDelegateModal({
                      open: false,
                      delegateUserId: '',
                      delegateUntil: '',
                      loading: false,
                    })
                  }
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="ua-btn-submit ua-btn-submit--blue"
                  disabled={delegateModal.loading}
                >
                  {delegateModal.loading ? 'Guardando...' : 'Guardar delegación'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Registrar Roles (Solo Super Admin) */}
      {isSuperAdmin && roleModal.open && (() => {
        const existingRoleNames = new Set(roles.map((r) => (r.name || '').toUpperCase()));
        const allStandardCreated = STANDARD_ROLES_CATALOG.every((sr) =>
          existingRoleNames.has(sr.name)
        );

        const toggleStandardRole = (roleName) => {
          setRoleModal((prev) => {
            const exists = prev.selectedStandardRoles.includes(roleName);
            return {
              ...prev,
              selectedStandardRoles: exists
                ? prev.selectedStandardRoles.filter((x) => x !== roleName)
                : [...prev.selectedStandardRoles, roleName],
            };
          });
        };

        return (
          <div
            className="ua-modal-overlay"
            onClick={() =>
              setRoleModal({
                open: false,
                selectedStandardRoles: [],
                customToggle: false,
                customName: '',
                loading: false,
              })
            }
          >
            <div className="ua-modal-card ua-modal-card--role" onClick={(e) => e.stopPropagation()}>
              <div className="ua-modal-dark-header">
                <div className="ua-modal-hero">
                  <div className="ua-modal-avatar ua-modal-avatar--automator">⚡</div>
                  <div>
                    <div className="ua-modal-title-row">
                      <h3 className="ua-modal-title">Configurar Roles del Portal</h3>
                      <span className="ua-modal-pill ua-modal-pill--purple">● Catálogo QA</span>
                    </div>
                    <div className="ua-modal-subtitle">
                      Selecciona los perfiles estándar a habilitar en el sistema
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="ua-modal-close-btn"
                  onClick={() =>
                    setRoleModal({
                      open: false,
                      selectedStandardRoles: [],
                      customToggle: false,
                      customName: '',
                      loading: false,
                    })
                  }
                >
                  ✕
                </button>
              </div>

              <form className="ua-modal-body" onSubmit={handleCreateRole}>
                {allStandardCreated && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '10px',
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      color: '#10b981',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      marginBottom: '12px',
                    }}
                  >
                    ✅ Todos los roles estándar del portal ya están creados. Si necesitas uno adicional, activa la opción inferior.
                  </div>
                )}

                {!roleModal.customToggle && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '14px' }}>
                    {STANDARD_ROLES_CATALOG.map((item) => {
                      const alreadyExists = existingRoleNames.has(item.name);
                      const isChecked =
                        alreadyExists || roleModal.selectedStandardRoles.includes(item.name);

                      return (
                        <label
                          key={item.name}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '10px',
                            padding: '10px 12px',
                            borderRadius: '10px',
                            border: '1px solid rgba(148, 163, 184, 0.25)',
                            background: alreadyExists
                              ? 'rgba(148, 163, 184, 0.08)'
                              : isChecked
                              ? 'rgba(59, 130, 246, 0.08)'
                              : 'transparent',
                            opacity: alreadyExists ? 0.68 : 1,
                            cursor: alreadyExists ? 'not-allowed' : 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={alreadyExists}
                            onChange={() => toggleStandardRole(item.name)}
                            style={{ marginTop: '3px' }}
                          />
                          <div style={{ flex: 1 }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontWeight: 600,
                                fontSize: '0.88rem',
                              }}
                            >
                              <span>{item.label}</span>
                              {alreadyExists && (
                                <span
                                  style={{
                                    fontSize: '0.72rem',
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    background: 'rgba(16, 185, 129, 0.16)',
                                    color: '#10b981',
                                  }}
                                >
                                  ✓ Ya creado
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                              {item.desc}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="ua-org-box ua-org-box--sm" style={{ marginBottom: '12px' }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      fontSize: '0.86rem',
                      fontWeight: 600,
                    }}
                  >
                    <span>¿Deseas crear otro rol personalizado?</span>
                    <input
                      type="checkbox"
                      checked={roleModal.customToggle}
                      onChange={(e) =>
                        setRoleModal((prev) => ({
                          ...prev,
                          customToggle: e.target.checked,
                          selectedStandardRoles: [],
                        }))
                      }
                    />
                  </label>

                  {roleModal.customToggle && (
                    <div style={{ marginTop: '10px' }}>
                      <label className="ua-label">Nombre del nuevo rol *</label>
                      <input
                        className="ua-input input-focus"
                        placeholder="Ej. QA_PERFORMANCE, QA_SEGURIDAD..."
                        value={roleModal.customName}
                        onChange={(e) =>
                          setRoleModal((prev) => ({ ...prev, customName: e.target.value }))
                        }
                        required
                      />
                    </div>
                  )}
                </div>

                <div className="ua-modal-footer">
                  <button
                    type="button"
                    className="ua-btn-cancel"
                    onClick={() =>
                      setRoleModal({
                        open: false,
                        selectedStandardRoles: [],
                        customToggle: false,
                        customName: '',
                        loading: false,
                      })
                    }
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="ua-btn-submit ua-btn-submit--purple"
                    disabled={
                      roleModal.loading ||
                      (!roleModal.customToggle &&
                        (allStandardCreated || roleModal.selectedStandardRoles.length === 0))
                    }
                  >
                    {roleModal.loading ? 'Guardando...' : 'Crear Rol(es)'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL 3: Registrar Chapter Member (Crea cuenta ADMIN_SQUAD automáticamente) */}
      {isSuperAdmin && chapterModal.open && (
        <div
          className="ua-modal-overlay"
          onClick={() =>
            setChapterModal({ open: false, name: '', email: '', password: '', loading: false })
          }
        >
          <div className="ua-modal-card ua-modal-card--chapter" onClick={(e) => e.stopPropagation()}>
            <div className="ua-modal-dark-header">
              <div className="ua-modal-hero">
                <div className="ua-modal-avatar ua-modal-avatar--chapter">
                  {getInitials(chapterModal.name, 'CM')}
                </div>
                <div>
                  <div className="ua-modal-title-row">
                    <h3 className="ua-modal-title">
                      {chapterModal.name.trim() || 'Registrar Chapter Member'}
                    </h3>
                    <span className="ua-modal-pill ua-modal-pill--blue">● Rol ADMIN_SQUAD</span>
                  </div>
                  <div className="ua-modal-subtitle">
                    Se creará automáticamente su usuario con rol Admin de Squad
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="ua-modal-close-btn"
                onClick={() =>
                  setChapterModal({ open: false, name: '', email: '', password: '', loading: false })
                }
              >
                ✕
              </button>
            </div>

            <form className="ua-modal-body" onSubmit={handleCreateChapterMember}>
              <div className="ua-field">
                <label className="ua-label">Nombre del Chapter Member *</label>
                <input
                  className="ua-input input-focus"
                  placeholder="Coordinador"
                  value={chapterModal.name}
                  onChange={(e) => setChapterModal({ ...chapterModal, name: e.target.value })}
                  required
                />
              </div>

              <div className="ua-field">
                <label className="ua-label">Correo corporativo (para iniciar sesión) *</label>
                <input
                  className="ua-input input-focus"
                  type="email"
                  placeholder="diego.cortez@ficohsa.com"
                  value={chapterModal.email}
                  onChange={(e) => setChapterModal({ ...chapterModal, email: e.target.value })}
                  required
                />
              </div>

              <div className="ua-field--lg">
                <label className="ua-label">Contraseña temporal (opcional, se genera si se deja vacía)</label>
                <input
                  className="ua-input input-focus"
                  type="password"
                  placeholder="Mínimo 6 caracteres o dejar vacío"
                  value={chapterModal.password}
                  onChange={(e) => setChapterModal({ ...chapterModal, password: e.target.value })}
                />
              </div>

              <div className="ua-modal-footer">
                <button
                  type="button"
                  className="ua-btn-cancel"
                  onClick={() =>
                    setChapterModal({ open: false, name: '', email: '', password: '', loading: false })
                  }
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="ua-btn-submit ua-btn-submit--blue"
                  disabled={chapterModal.loading}
                >
                  {chapterModal.loading ? 'Guardando...' : 'Guardar Chapter y Crear Acceso'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Crear Nuevo Squad (Solo Super Admin) */}
      {isSuperAdmin && squadModal.open && (
        <div
          className="ua-modal-overlay"
          onClick={() =>
            setSquadModal({ open: false, name: '', description: '', chapterMemberId: '', loading: false })
          }
        >
          <div className="ua-modal-card ua-modal-card--squad" onClick={(e) => e.stopPropagation()}>
            <div className="ua-modal-dark-header">
              <div className="ua-modal-hero">
                <div className="ua-modal-avatar ua-modal-avatar--squad">
                  {getInitials(squadModal.name, 'SQ')}
                </div>
                <div>
                  <div className="ua-modal-title-row">
                    <h3 className="ua-modal-title">
                      {squadModal.name.trim() || 'Crear nuevo Squad'}
                    </h3>
                    <span className="ua-modal-pill ua-modal-pill--green">● Célula QA</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="ua-modal-close-btn"
                onClick={() =>
                  setSquadModal({ open: false, name: '', description: '', chapterMemberId: '', loading: false })
                }
              >
                ✕
              </button>
            </div>

            <form className="ua-modal-body" onSubmit={handleCreateSquad}>
              <div className="ua-field">
                <label className="ua-label">Chapter Member responsable *</label>
                <select
                  className="ua-input input-focus"
                  value={squadModal.chapterMemberId}
                  onChange={(e) => setSquadModal({ ...squadModal, chapterMemberId: e.target.value })}
                  required
                >
                  <option value="">-- Selecciona un Chapter Member --</option>
                  {chapterMembers.map((cm) => (
                    <option key={cm.id} value={cm.id}>
                      {cm.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ua-field">
                <label className="ua-label">Nombre del Squad *</label>
                <input
                  className="ua-input input-focus"
                  placeholder="Squad"
                  value={squadModal.name}
                  onChange={(e) => setSquadModal({ ...squadModal, name: e.target.value })}
                  required
                />
              </div>

              <div className="ua-field--lg">
                <label className="ua-label">Descripción (opcional)</label>
                <input
                  className="ua-input input-focus"
                  placeholder="Célula de negocio o plataforma"
                  value={squadModal.description}
                  onChange={(e) => setSquadModal({ ...squadModal, description: e.target.value })}
                />
              </div>

              <div className="ua-modal-footer">
                <button
                  type="button"
                  className="ua-btn-cancel"
                  onClick={() =>
                    setSquadModal({ open: false, name: '', description: '', chapterMemberId: '', loading: false })
                  }
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="ua-btn-submit ua-btn-submit--dark"
                  disabled={squadModal.loading}
                >
                  {squadModal.loading ? 'Creando...' : 'Guardar Squad'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: Gestionar / Restablecer Contraseña */}
      {resetModal.open && resetModal.user && (
        <div
          className="ua-modal-overlay"
          onClick={() =>
            !resetModal.loading &&
            setResetModal({
              open: false,
              user: null,
              mode: "MANUAL",
              newPassword: "",
              showPassword: false,
              mustChangePassword: false,
              loading: false,
              tempPasswordFallback: "",
            })
          }
        >
          <div
            className="ua-modal-card ua-modal-card--compact"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="ua-compact-title">🔑 Gestionar contraseña</h3>
            <p className="ua-compact-text">
              Usuario: <strong className="ua-text-dark">{resetModal.user.name}</strong> (
              <strong className="ua-text-blue">{resetModal.user.email}</strong>)
            </p>

            <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
              <button
                type="button"
                className={
                  resetModal.mode === "MANUAL"
                    ? "ua-btn-submit ua-btn-submit--violet-sm"
                    : "ua-btn-cancel ua-btn-cancel--compact"
                }
                style={{ flex: 1 }}
                disabled={resetModal.loading}
                onClick={() =>
                  setResetModal((prev) => ({
                    ...prev,
                    mode: "MANUAL",
                    tempPasswordFallback: "",
                  }))
                }
              >
                Asignar manual
              </button>

              <button
                type="button"
                className={
                  resetModal.mode === "EMAIL"
                    ? "ua-btn-submit ua-btn-submit--violet-sm"
                    : "ua-btn-cancel ua-btn-cancel--compact"
                }
                style={{ flex: 1 }}
                disabled={resetModal.loading}
                onClick={() =>
                  setResetModal((prev) => ({
                    ...prev,
                    mode: "EMAIL",
                    tempPasswordFallback: "",
                  }))
                }
              >
                Enviar por correo
              </button>
            </div>

            {resetModal.mode === "MANUAL" ? (
              <form onSubmit={handleConfirmResetPassword}>
                <div className="ua-field">
                  <label className="ua-label">Nueva contraseña *</label>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      type={resetModal.showPassword ? "text" : "password"}
                      className="ua-input input-focus"
                      placeholder="Mínimo 6 caracteres"
                      value={resetModal.newPassword}
                      onChange={(e) =>
                        setResetModal((prev) => ({
                          ...prev,
                          newPassword: e.target.value,
                        }))
                      }
                      required
                    />
                    <button
                      type="button"
                      className="ua-btn-cancel ua-btn-cancel--compact"
                      onClick={() =>
                        setResetModal((prev) => ({
                          ...prev,
                          showPassword: !prev.showPassword,
                        }))
                      }
                    >
                      {resetModal.showPassword ? <FaEyeSlash /> : <FaEye />}
                    </button>
                    <button
                      type="button"
                      className="ua-btn-cancel ua-btn-cancel--compact"
                      onClick={generateQuickPassword}
                    >
                      <FaRandom />
                    </button>
                  </div>
                </div>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    fontSize: "0.85rem",
                    marginBottom: "16px",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={resetModal.mustChangePassword}
                    onChange={(e) =>
                      setResetModal((prev) => ({
                        ...prev,
                        mustChangePassword: e.target.checked,
                      }))
                    }
                  />
                  Exigir cambio de contraseña al iniciar sesión
                </label>

                <div className="ua-modal-footer">
                  <button
                    type="button"
                    className="ua-btn-cancel ua-btn-cancel--compact"
                    disabled={resetModal.loading}
                    onClick={() =>
                      setResetModal({
                        open: false,
                        user: null,
                        mode: "MANUAL",
                        newPassword: "",
                        showPassword: false,
                        mustChangePassword: false,
                        loading: false,
                        tempPasswordFallback: "",
                      })
                    }
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="ua-btn-submit ua-btn-submit--violet-sm"
                    disabled={resetModal.loading}
                  >
                    {resetModal.loading ? "Guardando..." : "Guardar contraseña"}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p className="ua-compact-text">
                  Se generará una nueva contraseña temporal aleatoria y se enviará al correo{' '}
                  <strong className="ua-text-blue">{resetModal.user.email}</strong>.
                </p>

                <div className="ua-modal-footer">
                  <button
                    type="button"
                    className="ua-btn-cancel ua-btn-cancel--compact"
                    disabled={resetModal.loading}
                    onClick={() =>
                      setResetModal({
                        open: false,
                        user: null,
                        mode: "MANUAL",
                        newPassword: "",
                        showPassword: false,
                        mustChangePassword: false,
                        loading: false,
                        tempPasswordFallback: "",
                      })
                    }
                  >
                    Cancelar
                  </button>

                  <button
                    type="button"
                    className="ua-btn-submit ua-btn-submit--violet-sm"
                    disabled={resetModal.loading}
                    onClick={handleConfirmResetPassword}
                  >
                    {resetModal.loading ? "Generando..." : "Aplicar y enviar correo"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL 6: Confirmar Eliminación */}
      {deleteModal.open && deleteModal.user && (
        <div
          className="ua-modal-overlay"
          onClick={() =>
            !deleteModal.loading && setDeleteModal({ open: false, user: null, loading: false })
          }
        >
          <div
            className="ua-modal-card ua-modal-card--compact ua-modal-card--delete"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="ua-compact-title">Eliminar usuario</h3>
            <p className="ua-compact-text ua-compact-text--delete">
              ¿Estás seguro de eliminar permanentemente la cuenta de{' '}
              <strong className="ua-text-dark">{deleteModal.user.name}</strong> ({deleteModal.user.email})?
            </p>

            <div className="ua-modal-footer">
              <button
                type="button"
                className="ua-btn-cancel ua-btn-cancel--compact"
                disabled={deleteModal.loading}
                onClick={() => setDeleteModal({ open: false, user: null, loading: false })}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="ua-btn-submit ua-btn-submit--danger-sm"
                disabled={deleteModal.loading}
                onClick={handleConfirmDelete}
              >
                {deleteModal.loading ? 'Eliminando...' : 'Eliminar usuario'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}