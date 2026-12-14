/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useRef } from 'react';
import { toast } from 'react-toastify';
import { api } from '@/services/api';
import ConfirmationModal from '@/components/molecules/ConfirmationModal';

type ConfigProfile = {
  id: number;
  name: string;
  description?: string;
  config: {
    hostname: string;
    port: string | number;
    contextPath: string;
    mac: string;
    deviceId1?: string;
    deviceId2?: string;
    serialNumber?: string;
    stbType: string;
    groups: string[];
    proxy: boolean;
    tokens: string[];
    playCensored: boolean;
    nativeCmd?: boolean;
    providerType?: 'stalker' | 'xtream';
    authType?: 'credentials' | 'mac';
    signature?: string;
    serialNumberCut?: string;
    username?: string;
    password?: string;
  };
  isActive: boolean;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
};

const ProfileManager = () => {
  const [profiles, setProfiles] = useState<ConfigProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileDescription, setNewProfileDescription] = useState('');
  const [newProfileProviderType, setNewProfileProviderType] = useState<
    'stalker' | 'xtream'
  >('stalker');

  const duplicateNameRef = useRef('');
  const [newProfileUsername, setNewProfileUsername] = useState('');
  const [newProfilePassword, setNewProfilePassword] = useState('');

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    isDestructive?: boolean;
    showInput?: boolean;
    inputValue?: string;
    inputPlaceholder?: string;
    onInputChange?: (val: string) => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    showInput: false,
    inputValue: '',
  });

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    try {
      setLoading(true);
      const response = await api.get<ConfigProfile[]>('/profiles');
      setProfiles(response.data);
    } catch (error) {
      toast.error('Failed to load profiles');
      console.error('Error loading profiles:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleActivateProfile = async (profileId: number) => {
    const profile = profiles.find((p) => p.id === profileId);
    if (!profile) return;

    const performActivation = async () => {
      setConfirmModal((prev) => ({ ...prev, isOpen: false }));
      try {
        const res = await api.post<{ message?: string }>(`/profiles/${profileId}/activate`);
        toast.success(
          res.data?.message || 'Profile activated and reloaded dynamically!'
        );
        await loadProfiles();
      } catch (error) {
        toast.error('Failed to activate profile');
        console.error('Error activating profile:', error);
      }
    };

    setConfirmModal({
      isOpen: true,
      title: 'Activate Profile',
      message:
        'Switch active provider profile? Configuration and caches will reload dynamically without restarting the server.',
      onConfirm: performActivation,
      isDestructive: false,
    });
  };

  const handleToggleEnabled = async (profile: ConfigProfile) => {
    const endpoint = profile.isEnabled ? 'disable' : 'enable';
    try {
      await api.post(`/profiles/${profile.id}/${endpoint}`);
      toast.success(`Profile ${profile.isEnabled ? 'disabled' : 'enabled'}`);
      loadProfiles();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to update profile');
      console.error('Error toggling profile:', error);
    }
  };

  const handleDeleteProfile = async (profile: ConfigProfile) => {
    setConfirmModal({
      isOpen: true,
      title: 'Delete Profile',
      message: `Are you sure you want to delete "${profile.name}"? This action cannot be undone.`,
      isDestructive: true,
      onConfirm: async () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        try {
          await api.delete(`/profiles/${profile.id}`);
          toast.success('Profile deleted');
          loadProfiles();
        } catch (error: any) {
          toast.error(
            error.response?.data?.error || 'Failed to delete profile'
          );
          console.error('Error deleting profile:', error);
        }
      },
    });
  };

  const handleCreateProfile = async () => {
    const safeName = newProfileName.trim();

    if (!safeName) {
      toast.error('Profile name is required');
      return;
    }

    try {
      const configResponse = await api.get<ConfigProfile['config']>('/config');
      const currentConfig = configResponse.data;

      const newConfig = {
        ...currentConfig,
        providerType: newProfileProviderType,
        username:
          newProfileProviderType === 'xtream'
            ? newProfileUsername
            : currentConfig.username,
        password:
          newProfileProviderType === 'xtream'
            ? newProfilePassword
            : currentConfig.password,
      };

      await api.post('/profiles', {
        name: safeName,
        description: newProfileDescription,
        config: newConfig,
      });
      toast.success('Profile created successfully');
      setShowCreateModal(false);
      setNewProfileName('');
      setNewProfileDescription('');
      setNewProfileProviderType('stalker');
      setNewProfileUsername('');
      setNewProfilePassword('');
      loadProfiles();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to create profile');
    }
  };

  const handleDuplicateProfile = async (profile: ConfigProfile) => {
    const initialName = `${profile.name} (Copy)`;
    duplicateNameRef.current = initialName;

    setConfirmModal({
      isOpen: true,
      title: 'Duplicate Profile',
      message: 'Enter a name for the new profile:',
      showInput: true,
      inputValue: initialName,
      inputPlaceholder: 'New Profile Name',
      onInputChange: (val) => {
        duplicateNameRef.current = val;
        setConfirmModal((prev) => ({ ...prev, inputValue: val }));
      },
      onConfirm: async () => {
        const safeName = duplicateNameRef.current.trim();
        if (!safeName) return;

        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        try {
          await api.post('/profiles', {
            name: safeName,
            description: profile.description,
            config: profile.config,
          });
          toast.success('Profile duplicated successfully');
          loadProfiles();
        } catch (error: any) {
          toast.error(
            error.response?.data?.error || 'Failed to duplicate profile'
          );
        }
      },
      isDestructive: false,
    });
  };

  if (loading) {
    return (
      <div className="mx-auto my-5 max-w-6xl rounded-lg bg-gray-800 p-5 text-center text-white">
        <div className="text-lg">Loading profiles...</div>
      </div>
    );
  }

  return (
    <div className="font-sans text-white">
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold">Profiles</h2>
          <p className="text-sm text-gray-400">
            Manage your different server configurations
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          data-focusable="true"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-bold text-white shadow-lg shadow-blue-500/20 transition-all hover:scale-105 hover:bg-blue-500 active:scale-95 sm:w-auto sm:py-2"
        >
          <span>+</span> New Profile
        </button>
      </div>

      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        isDestructive={confirmModal.isDestructive}
        showInput={confirmModal.showInput}
        inputValue={confirmModal.inputValue}
        onInputChange={confirmModal.onInputChange}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {profiles.map((profile) => (
          <div
            key={profile.id}
            data-focusable="true"
            className={`relative flex flex-col justify-between rounded-xl border p-5 shadow-lg backdrop-blur-md transition-all ${
              profile.isActive
                ? 'border-green-500 bg-green-900/10 ring-1 ring-green-500/50'
                : 'border-gray-700/50 bg-gray-800/40 hover:bg-gray-800/60'
            } ${!profile.isEnabled ? 'opacity-75 grayscale' : ''}`}
          >
            <div>
              <div className="flex items-start justify-between">
                <h3 className="truncate text-lg font-bold text-white">
                  {profile.name}
                </h3>
                {profile.isActive && (
                  <span className="shrink-0 rounded-full border border-green-500/30 bg-green-500/20 px-2 py-0.5 text-xs font-bold text-green-400 shadow-[0_0_10px_rgba(34,197,94,0.3)]">
                    ACTIVE
                  </span>
                )}
              </div>
              <p className="mt-2 line-clamp-2 min-h-[2.5em] text-sm text-gray-400">
                {profile.description || 'No description provided.'}
              </p>

              {}
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded bg-gray-700/50 px-2 py-1 text-gray-300 backdrop-blur-sm">
                  Type:{' '}
                  <span className="uppercase text-blue-400">
                    {profile.config.providerType || 'stalker'}
                  </span>
                </span>
                <span className="rounded bg-gray-700/50 px-2 py-1 text-gray-300 backdrop-blur-sm">
                  Host:{' '}
                  <span className="text-blue-400">
                    {profile.config.hostname}
                  </span>
                </span>
                <span className="rounded bg-gray-700/50 px-2 py-1 text-gray-300 backdrop-blur-sm">
                  Groups:{' '}
                  <span className="text-blue-400">
                    {profile.config.groups.length}
                  </span>
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-gray-700/50 pt-4">
              {!profile.isActive && (
                <>
                  <button
                    onClick={() => handleActivateProfile(profile.id)}
                    disabled={!profile.isEnabled}
                    data-focusable="true"
                    className="rounded-lg bg-green-600 px-3 py-1.5 text-xs font-bold text-white shadow-lg shadow-green-900/20 hover:bg-green-500 active:scale-95 disabled:cursor-not-allowed disabled:bg-gray-600 disabled:opacity-50"
                  >
                    Activate
                  </button>
                  <button
                    onClick={() => handleDeleteProfile(profile)}
                    data-focusable="true"
                    className="rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-400 hover:bg-red-500/20 active:scale-95"
                  >
                    Delete
                  </button>
                </>
              )}
              <button
                onClick={() => handleToggleEnabled(profile)}
                disabled={profile.isActive}
                data-focusable="true"
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                  profile.isActive
                    ? 'invisible'
                    : 'border border-gray-600/30 bg-gray-700/50 text-gray-300 hover:bg-gray-600/80'
                }`}
              >
                {profile.isEnabled ? 'Disable' : 'Enable'}
              </button>
              <button
                onClick={() => handleDuplicateProfile(profile)}
                data-focusable="true"
                className="rounded-lg border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-xs font-bold text-blue-400 hover:bg-blue-500/20 active:scale-95"
              >
                Clone
              </button>
            </div>
          </div>
        ))}
      </div>

      {}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-gray-700/50 bg-gray-900/80 p-6 shadow-2xl backdrop-blur-md">
            <h2 className="mb-4 text-xl font-bold text-white">
              Create Profile
            </h2>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-400">
                  Name
                </label>
                <input
                  type="text"
                  data-focusable="true"
                  className="w-full rounded-lg border border-gray-600/50 bg-gray-800/50 p-2 text-white placeholder-gray-500 backdrop-blur-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="e.g., Bedroom STB"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-400">
                  Description
                </label>
                <textarea
                  data-focusable="true"
                  className="w-full resize-none rounded-lg border border-gray-600/50 bg-gray-800/50 p-2 text-white placeholder-gray-500 backdrop-blur-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  rows={3}
                  value={newProfileDescription}
                  onChange={(e) => setNewProfileDescription(e.target.value)}
                />
              </div>

              {}
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-400">
                  Provider Type
                </label>
                <div className="flex gap-4">
                  <label className="group flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="newProfileProviderType"
                      value="stalker"
                      data-focusable="true"
                      checked={newProfileProviderType === 'stalker'}
                      onChange={() => setNewProfileProviderType('stalker')}
                      className="h-4 w-4 border-gray-600 bg-gray-700 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-300 transition-colors group-hover:text-white">
                      Stalker
                    </span>
                  </label>
                  <label className="group flex cursor-pointer items-center gap-2">
                    <input
                      type="radio"
                      name="newProfileProviderType"
                      value="xtream"
                      data-focusable="true"
                      checked={newProfileProviderType === 'xtream'}
                      onChange={() => setNewProfileProviderType('xtream')}
                      className="h-4 w-4 border-gray-600 bg-gray-700 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-300 transition-colors group-hover:text-white">
                      Xtream Codes
                    </span>
                  </label>
                </div>
              </div>

              {}
              {newProfileProviderType === 'xtream' && (
                <div className="space-y-3 rounded-xl border border-gray-700/50 bg-gray-800/30 p-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-400">
                      Username
                    </label>
                    <input
                      type="text"
                      data-focusable="true"
                      className="w-full rounded-lg border border-gray-600/50 bg-gray-800/50 p-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                      value={newProfileUsername}
                      onChange={(e) => setNewProfileUsername(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-400">
                      Password
                    </label>
                    <input
                      type="text"
                      data-focusable="true"
                      className="w-full rounded-lg border border-gray-600/50 bg-gray-800/50 p-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                      value={newProfilePassword}
                      onChange={(e) => setNewProfilePassword(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-blue-500/20 bg-blue-900/10 p-3 text-xs text-blue-300">
                This profile will inherit other settings from your current
                configuration.
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                data-focusable="true"
                className="rounded-lg px-4 py-2 text-sm font-semibold text-gray-400 transition-colors hover:bg-white/5 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateProfile}
                data-focusable="true"
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-blue-500/20 transition-all hover:bg-blue-500 active:scale-95"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileManager;
