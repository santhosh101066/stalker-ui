import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import { URL_PATHS } from '@/services/api';
import { isTizenDevice, getClientDeviceType } from '@/utils/helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import type { Device, PlaybackInfo } from '@/context/SocketContextTypes';

export type { Device, PlaybackInfo };

export interface SocketState {
  socket: Socket | null;
  isConnected: boolean;
  receivers: Device[];
  isReceiver: boolean;
  activeUserCount: number;
  activeDevices: Device[];

  // Actions
  initializeSocket: () => () => void;
  registerDevice: () => void;
  castTo: (
    targetDeviceId: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    media: any,
    playbackInfo?: PlaybackInfo
  ) => void;
  refreshReceivers: () => void;
}

const SOCKET_URL = URL_PATHS.HOST;

const getIsReceiver = () => {
  const isTizen = isTizenDevice();
  const searchParams = new URLSearchParams(window.location.search);
  return isTizen || searchParams.get('device') === 'receiver';
};

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  isConnected: false,
  receivers: [],
  isReceiver: getIsReceiver(),
  activeUserCount: 1,
  activeDevices: [],

  registerDevice: () => {
    const { socket, isConnected, isReceiver } = get();
    if (!socket || !isConnected) return;

    const deviceId = localStorage.getItem('device_id') || '';
    const user = useAuthStore.getState().user;
    const displayName =
      user?.name || user?.email || (isReceiver ? 'TV' : 'Controller');
    const deviceName = `${displayName} (${deviceId.substring(0, 4)})`;

    socket.emit('register', {
      id: deviceId,
      name: deviceName,
      type: isReceiver ? 'receiver' : 'controller',
    });
  },

  initializeSocket: () => {
    let deviceId = localStorage.getItem('device_id');
    if (!deviceId) {
      deviceId = uuidv4();
      localStorage.setItem('device_id', deviceId);
    }
    const currentDeviceId = deviceId;
    const isReceiver = get().isReceiver;

    const newSocket = io(SOCKET_URL, {
      transports: ['polling', 'websocket'],
      reconnection: true,
    });

    const handleListUpdate = (data: unknown) => {
      const list = (
        Array.isArray(data)
          ? data
          : (data as Record<string, unknown>).receivers || []
      ) as Device[];
      const filtered = list.filter((r: Device) => r.id !== currentDeviceId);
      set({ receivers: filtered });
    };

    const handleActiveDevicesUpdate = (data: unknown) => {
      const list = (Array.isArray(data) ? data : []) as Device[];
      set({ activeDevices: list });
    };

    newSocket.on('connect', () => {
      set({ isConnected: true });

      const user = useAuthStore.getState().user;
      const displayName =
        user?.name || user?.email || (isReceiver ? 'TV' : 'Controller');
      const deviceName = `${displayName} (${currentDeviceId.substring(0, 4)})`;

      const clientType = isReceiver ? 'tv' : getClientDeviceType();

      newSocket.emit('register', {
        id: currentDeviceId,
        name: deviceName,
        type: isReceiver ? 'receiver' : 'controller',
        clientType,
      });

      newSocket.emit('get_receivers');
      newSocket.emit('get_active_devices');
    });

    newSocket.on('receivers_updated', handleListUpdate);
    newSocket.on('receivers_list', handleListUpdate);

    newSocket.on('active_user_count', (count: number) => {
      set({ activeUserCount: count });
    });

    newSocket.on('active_devices_updated', handleActiveDevicesUpdate);
    newSocket.on('active_devices_list', handleActiveDevicesUpdate);

    newSocket.on('config_changed', (data: { hash: string }) => {
      const currentHash = localStorage.getItem('config_hash');
      if (currentHash !== data.hash) {
        localStorage.setItem('config_hash', data.hash);
        if (currentHash) {
          window.dispatchEvent(new Event('config-changed'));
        }
      }
    });

    newSocket.on('notification:new', (data: unknown) => {
      window.dispatchEvent(
        new CustomEvent('app-notification', { detail: data })
      );
    });

    newSocket.on('download:progress', (data: unknown) => {
      window.dispatchEvent(
        new CustomEvent('download-progress', { detail: data })
      );
    });

    newSocket.on('disconnect', () => set({ isConnected: false }));

    set({ socket: newSocket });

    // Cleanup function
    return () => {
      newSocket.off('receivers_updated');
      newSocket.off('receivers_list');
      newSocket.off('active_user_count');
      newSocket.off('active_devices_updated');
      newSocket.off('active_devices_list');
      newSocket.off('config_changed');
      newSocket.off('notification:new');
      newSocket.off('download:progress');
      newSocket.disconnect();
      set({ socket: null, isConnected: false });
    };
  },

  castTo: (
    targetDeviceId: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    content: any,
    playbackInfo?: PlaybackInfo
  ) => {
    const { socket } = get();
    if (!socket) return;
    socket.emit('cast_command', {
      targetDeviceId,
      command: 'play',
      payload: {
        ...content,
        playbackInfo,
      },
    });
  },

  refreshReceivers: () => {
    const { socket, isConnected } = get();
    if (socket && isConnected) {
      socket.emit('get_receivers');
    }
  },
}));
