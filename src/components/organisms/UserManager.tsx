import React, { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { toast } from 'react-toastify';
import {
  Plus,
  Trash2,
  Edit2,
  Users,
  Check,
  X,
  Shield,
  Loader2,
  Monitor,
  Smartphone,
  Tv,
  Activity,
  Mail,
} from 'lucide-react';
import ConfirmationModal from '@/components/molecules/ConfirmationModal';
import { useSocket } from '@/context/useSocket';

interface UserRecord {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'user';
  isActive: boolean;
  createdAt: string;
  lastActiveAt?: number | string | null;
  preferences?: {
    allowAdult?: boolean;
    lastActiveAt?: number | string;
    [key: string]: unknown;
  };
}

function formatLastActive(val?: number | string | null): string {
  if (!val) return 'Never';
  const ts = typeof val === 'number' ? val : new Date(val).getTime();
  if (!ts || Number.isNaN(ts)) return 'Never';
  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return 'Active now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function UserManager() {
  const { activeDevices } = useSocket();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sendingInviteId, setSendingInviteId] = useState<number | null>(null);

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserRecord | null>(null);

  // Form Fields
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('user');
  const [isActive, setIsActive] = useState(true);
  const [allowAdult, setAllowAdult] = useState(false);
  const [password, setPassword] = useState('');
  const [sendInvite, setSendInvite] = useState(true);

  // Confirmation Modal
  const [confirmDelete, setConfirmDelete] = useState<{
    isOpen: boolean;
    userId: number | null;
    email: string;
  }>({
    isOpen: false,
    userId: null,
    email: '',
  });

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await api.get<UserRecord[]>('/admin/users');
      if (response.data) {
        setUsers(response.data);
      }
    } catch {
      toast.error('Failed to load user list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !name.trim()) {
      toast.error('Email and Name are required');
      return;
    }

    try {
      const response = await api.post<UserRecord>('/admin/users', {
        email: email.trim(),
        name: name.trim(),
        role,
        isActive,
        allowAdult,
        password: password.trim() || undefined,
        sendInvite,
      });

      if (response.data) {
        toast.success(`User ${name} added successfully${sendInvite ? ' & invitation sent' : ''}`);
        setShowAddModal(false);
        // Reset form
        setEmail('');
        setName('');
        setRole('user');
        setIsActive(true);
        setAllowAdult(false);
        setPassword('');
        setSendInvite(true);
        fetchUsers();
      }
    } catch (err) {
      const error = err as Error;
      toast.error(error.message || 'Failed to add user');
    }
  };

  const handleSendInvite = async (user: UserRecord) => {
    setSendingInviteId(user.id);
    try {
      await api.post(`/admin/users/${user.id}/invite`);
      toast.success(`Invitation email sent to ${user.email}`);
    } catch (err) {
      const error = err as Error;
      toast.error(error.message || 'Failed to send invitation');
    } finally {
      setSendingInviteId(null);
    }
  };

  const handleEditClick = (user: UserRecord) => {
    setCurrentUser(user);
    setName(user.name);
    setRole(user.role);
    setIsActive(user.isActive);
    setAllowAdult(user.preferences?.allowAdult ?? false);
    setPassword('');
    setShowEditModal(true);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    try {
      const response = await api.put<UserRecord>(
        `/admin/users/${currentUser.id}`,
        {
          name: name.trim(),
          role,
          isActive,
          allowAdult,
          password: password.trim() || undefined,
        }
      );

      if (response.data) {
        toast.success('User updated successfully');
        setShowEditModal(false);
        setCurrentUser(null);
        setPassword('');
        fetchUsers();
      }
    } catch (err) {
      const error = err as Error;
      toast.error(error.message || 'Failed to update user');
    }
  };

  const handleDeleteClick = (user: UserRecord) => {
    setConfirmDelete({
      isOpen: true,
      userId: user.id,
      email: user.email,
    });
  };

  const handleConfirmDelete = async () => {
    const { userId } = confirmDelete;
    if (!userId) return;

    try {
      await api.delete(`/admin/users/${userId}`);
      toast.success('User deleted successfully');
      setConfirmDelete({ isOpen: false, userId: null, email: '' });
      fetchUsers();
    } catch (err) {
      const error = err as Error;
      toast.error(error.message || 'Failed to delete user');
    }
  };

  const filteredUsers = users.filter((u) => {
    const term = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Active Sessions Panel */}
      <div className="space-y-4 rounded-3xl border border-gray-800 bg-gray-900/30 p-4 backdrop-blur-md sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-green-500/20 bg-green-500/10 text-green-400">
              <Activity className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500"></span>
              </span>
            </div>
            <div className="text-left">
              <h3 className="text-lg font-bold text-white">
                Currently Active Sessions
              </h3>
              <p className="text-xs text-gray-500">
                Real-time status of clients connected to the server.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-green-500/20 bg-green-500/10 px-3 py-1 text-xs font-black text-green-400">
            {activeDevices.length} Active
          </span>
        </div>

        {activeDevices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-800 bg-gray-950/20 py-6 text-center text-sm italic text-gray-500">
            No active connections detected.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeDevices.map((device) => {
              const clientType =
                device.clientType ||
                (device.type === 'receiver' ? 'tv' : 'desktop');

              const isTv = clientType === 'tv';
              const isMobile = clientType === 'mobile';

              return (
                <div
                  key={device.socketId || device.id}
                  className="flex items-center space-x-3.5 rounded-2xl border border-gray-800/60 bg-gray-950/40 p-4 transition-all duration-200 hover:border-gray-700/80"
                >
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                      isTv
                        ? 'border border-blue-500/20 bg-blue-500/10 text-blue-400'
                        : isMobile
                          ? 'border border-purple-500/20 bg-purple-500/10 text-purple-400'
                          : 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                    }`}
                  >
                    {isTv ? (
                      <Tv className="h-5 w-5" />
                    ) : isMobile ? (
                      <Smartphone className="h-5 w-5" />
                    ) : (
                      <Monitor className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <div className="truncate text-sm font-bold text-white">
                        {device.name}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          isTv
                            ? 'bg-blue-500/20 text-blue-300'
                            : isMobile
                              ? 'bg-purple-500/20 text-purple-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {isTv ? 'TV' : isMobile ? 'Mobile' : 'Desktop'}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-gray-500">
                      <span className="capitalize">{device.type}</span>
                      <span className="ml-2 truncate font-mono text-gray-600">
                        {device.ip || 'Unknown IP'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Control Bar */}
      <div className="flex flex-col items-stretch justify-between gap-4 rounded-3xl border border-gray-800 bg-gray-900/30 p-4 backdrop-blur-md sm:p-6 md:flex-row md:items-center">
        <div className="flex items-center space-x-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
            <Users className="h-5 w-5" />
          </div>
          <div className="text-left">
            <h3 className="text-lg font-bold text-white">User Registry</h3>
            <p className="text-xs text-gray-500">
              Manage user authorization and roles.
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3 md:w-auto">
          <input
            type="text"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-2.5 text-base text-gray-200 placeholder-gray-600 transition-all duration-300 hover:border-gray-700 focus:border-blue-500 focus:outline-none sm:flex-grow sm:text-sm md:w-64"
          />
          <button
            onClick={() => setShowAddModal(true)}
            className="flex shrink-0 cursor-pointer items-center justify-center space-x-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-500/15 transition-all hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* User Table / Mobile Cards */}
      {loading ? (
        <div className="flex flex-col items-center justify-center space-y-3 py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          <span className="text-sm text-gray-500">
            Loading user registry...
          </span>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="rounded-3xl border border-gray-800 p-12 text-center italic text-gray-500">
          No users found.
        </div>
      ) : (
        <>
          {/* Mobile Card Layout */}
          <div className="space-y-3 md:hidden">
            {filteredUsers.map((user) => {
              const lastActive =
                user.lastActiveAt ?? user.preferences?.lastActiveAt ?? null;
              return (
                <div
                  key={user.id}
                  className="rounded-2xl border border-gray-800 bg-gray-900/30 p-4 text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-white">{user.name}</p>
                      <p className="truncate text-xs text-gray-400">{user.email}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center space-x-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        user.isActive
                          ? 'border border-green-500/20 bg-green-500/10 text-green-400'
                          : 'border border-red-500/20 bg-red-500/10 text-red-400'
                      }`}
                    >
                      {user.isActive ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <X className="h-3 w-3" />
                      )}
                      <span>{user.isActive ? 'Active' : 'Disabled'}</span>
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center space-x-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        user.role === 'admin'
                          ? 'border border-indigo-500/20 bg-indigo-500/10 text-indigo-400'
                          : 'border border-slate-500/20 bg-slate-500/10 text-slate-400'
                      }`}
                    >
                      {user.role === 'admin' && <Shield className="h-3 w-3" />}
                      <span>{user.role}</span>
                    </span>
                    {user.preferences?.allowAdult && (
                      <span className="rounded-full border border-pink-500/20 bg-pink-500/10 px-2 py-0.5 text-[10px] font-bold text-pink-400">
                        18+ Adult
                      </span>
                    )}
                    <span className="text-[11px] text-gray-400">
                      Last active:{' '}
                      <strong className="font-semibold text-gray-200">
                        {formatLastActive(lastActive)}
                      </strong>
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-gray-800/60 pt-3">
                    <span className="text-[11px] text-gray-500">
                      Joined {new Date(user.createdAt).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSendInvite(user)}
                        disabled={sendingInviteId === user.id}
                        className="rounded-lg border border-blue-900/30 bg-blue-950/30 p-2 text-blue-400 hover:bg-blue-900/30 disabled:opacity-50"
                        title="Send Invitation Email"
                      >
                        {sendingInviteId === user.id ? (
                          <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                        ) : (
                          <Mail className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleEditClick(user)}
                        className="rounded-lg border border-gray-700 bg-gray-800/50 p-2 text-gray-300 hover:bg-gray-700"
                        title="Edit User"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(user)}
                        className="rounded-lg border border-red-900/30 bg-red-950/30 p-2 text-red-400 hover:bg-red-900/40"
                        title="Delete User"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table Layout */}
          <div className="hidden overflow-x-auto rounded-3xl border border-gray-800 bg-gray-900/10 md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-gray-800 bg-gray-900/20 text-xs font-bold uppercase tracking-wider text-gray-400">
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Last Active</th>
                  <th className="px-6 py-4">Created At</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/40 text-sm">
                {filteredUsers.map((user) => {
                  const lastActive =
                    user.lastActiveAt ?? user.preferences?.lastActiveAt ?? null;
                  return (
                    <tr
                      key={user.id}
                      className="transition-colors duration-200 hover:bg-gray-900/30"
                    >
                      <td className="px-6 py-4">
                        <div className="flex flex-col text-left">
                          <span className="font-bold text-white">{user.name}</span>
                          <span className="mt-0.5 text-xs text-gray-400">
                            {user.email}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`inline-flex items-center space-x-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
                              user.role === 'admin'
                                ? 'border border-indigo-500/20 bg-indigo-500/10 text-indigo-400'
                                : 'border border-slate-500/20 bg-slate-500/10 text-slate-400'
                            }`}
                          >
                            {user.role === 'admin' ? (
                              <Shield className="h-3.5 w-3.5" />
                            ) : null}
                            <span>{user.role}</span>
                          </span>
                          {user.preferences?.allowAdult && (
                            <span className="rounded-full border border-pink-500/20 bg-pink-500/10 px-2 py-0.5 text-[10px] font-bold text-pink-400">
                              18+ Adult
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center space-x-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${
                            user.isActive
                              ? 'border border-green-500/20 bg-green-500/10 text-green-400'
                              : 'border border-red-500/20 bg-red-500/10 text-red-400'
                          }`}
                        >
                          {user.isActive ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <X className="h-3 w-3" />
                          )}
                          <span>{user.isActive ? 'Active' : 'Disabled'}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-300">
                        {formatLastActive(lastActive)}
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-500">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        onClick={() => handleSendInvite(user)}
                        disabled={sendingInviteId === user.id}
                        className="cursor-pointer rounded-lg border border-blue-900/30 bg-blue-950/30 p-2 text-blue-400 transition-colors hover:bg-blue-900/30 hover:text-blue-300 disabled:opacity-50"
                        title="Send Invitation Email"
                      >
                        {sendingInviteId === user.id ? (
                          <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                        ) : (
                          <Mail className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleEditClick(user)}
                        className="cursor-pointer rounded-lg bg-gray-800 p-2 text-gray-300 transition-colors hover:bg-gray-700/80"
                        title="Edit User"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteClick(user)}
                        className="cursor-pointer rounded-lg border border-red-900/20 bg-red-950/20 p-2 text-red-500 transition-colors hover:bg-red-900/20 hover:text-red-400"
                        title="Delete User"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        </>
      )}

      {/* Add User Modal */}
      {showAddModal && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-200">
          <div className="border-gray-850 w-full max-w-md space-y-6 rounded-3xl border bg-gray-900 p-6 shadow-2xl">
            <h4 className="text-left text-lg font-bold text-white">
              Add Authorized User
            </h4>
            <form onSubmit={handleAddUser} className="space-y-4">
              <div className="space-y-1 text-left">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-3 text-sm text-white hover:border-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="space-y-1 text-left">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-3 text-sm text-white hover:border-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="space-y-1 text-left">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Password (Optional)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-3 text-sm text-white hover:border-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1 text-left">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Access Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as 'admin' | 'user')
                    }
                    className="w-full rounded-xl border border-gray-800 bg-gray-950 px-2 py-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Account State
                  </label>
                  <select
                    value={isActive ? 'true' : 'false'}
                    onChange={(e) => setIsActive(e.target.value === 'true')}
                    className="w-full rounded-xl border border-gray-800 bg-gray-950 px-2 py-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="true">Active</option>
                    <option value="false">Disabled</option>
                  </select>
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    18+ Adult
                  </label>
                  <select
                    value={allowAdult ? 'true' : 'false'}
                    onChange={(e) => setAllowAdult(e.target.value === 'true')}
                    className="w-full rounded-xl border border-gray-800 bg-gray-950 px-2 py-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="false">Disabled</option>
                    <option value="true">Allowed</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center space-x-3 rounded-xl border border-blue-900/30 bg-blue-950/20 p-3">
                <input
                  type="checkbox"
                  id="sendInviteCheckbox"
                  checked={sendInvite}
                  onChange={(e) => setSendInvite(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-700 bg-gray-900 text-blue-600 focus:ring-blue-500"
                />
                <label
                  htmlFor="sendInviteCheckbox"
                  className="cursor-pointer text-left text-xs font-medium text-blue-200"
                >
                  Send invitation email with login details to user
                </label>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setPassword('');
                  }}
                  className="flex-1 cursor-pointer rounded-xl border border-gray-800 py-3 text-sm font-bold text-gray-400 transition-colors hover:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 cursor-pointer rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/10 transition-colors hover:bg-blue-500"
                >
                  Add User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && currentUser && (
        <div className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-200">
          <div className="border-gray-850 w-full max-w-md space-y-6 rounded-3xl border bg-gray-900 p-6 shadow-2xl">
            <div className="text-left">
              <h4 className="text-lg font-bold text-white">
                Modify User Profile
              </h4>
              <p className="mt-1 text-xs text-gray-500">
                Editing authorization settings for {currentUser.email}
              </p>
            </div>
            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div className="space-y-1 text-left">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-3 text-sm text-white hover:border-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="space-y-1 text-left">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Reset Password (Optional)
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full rounded-xl border border-gray-800 bg-gray-950 px-4 py-3 text-sm text-white hover:border-gray-700 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1 text-left">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Access Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as 'admin' | 'user')
                    }
                    className="w-full rounded-xl border border-gray-800 bg-gray-950 px-2 py-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Account State
                  </label>
                  <select
                    value={isActive ? 'true' : 'false'}
                    onChange={(e) => setIsActive(e.target.value === 'true')}
                    className="w-full rounded-xl border border-gray-800 bg-gray-950 px-2 py-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="true">Active</option>
                    <option value="false">Disabled</option>
                  </select>
                </div>

                <div className="space-y-1 text-left">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    18+ Adult
                  </label>
                  <select
                    value={allowAdult ? 'true' : 'false'}
                    onChange={(e) => setAllowAdult(e.target.value === 'true')}
                    className="w-full rounded-xl border border-gray-800 bg-gray-950 px-2 py-3 text-sm text-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="false">Disabled</option>
                    <option value="true">Allowed</option>
                  </select>
                </div>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setCurrentUser(null);
                    setPassword('');
                  }}
                  className="flex-1 cursor-pointer rounded-xl border border-gray-800 py-3 text-sm font-bold text-gray-400 transition-colors hover:bg-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 cursor-pointer rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/10 transition-colors hover:bg-blue-500"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmationModal
        isOpen={confirmDelete.isOpen}
        title="Remove Authorized User"
        message={`Are you sure you want to delete user ${confirmDelete.email}? This will revoke their access immediately.`}
        isDestructive
        onConfirm={handleConfirmDelete}
        onCancel={() =>
          setConfirmDelete({ isOpen: false, userId: null, email: '' })
        }
      />
    </div>
  );
}
