import { useSocketStore } from '@/stores/useSocketStore';
import type { SocketContextProps } from '@/context/SocketContextTypes';

export const useSocket = (): SocketContextProps => {
  const socket = useSocketStore((state) => state.socket);
  const isConnected = useSocketStore((state) => state.isConnected);
  const receivers = useSocketStore((state) => state.receivers);
  const isReceiver = useSocketStore((state) => state.isReceiver);
  const activeUserCount = useSocketStore((state) => state.activeUserCount);
  const activeDevices = useSocketStore((state) => state.activeDevices);
  const castTo = useSocketStore((state) => state.castTo);
  const refreshReceivers = useSocketStore((state) => state.refreshReceivers);

  return {
    socket,
    isConnected,
    receivers,
    isReceiver,
    activeUserCount,
    activeDevices,
    castTo,
    refreshReceivers,
  };
};
