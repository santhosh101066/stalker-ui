import React, { useEffect } from 'react';
import { useSocketStore } from '@/stores/useSocketStore';
import { useAuthStore } from '@/stores/useAuthStore';

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initializeSocket = useSocketStore((state) => state.initializeSocket);
  const registerDevice = useSocketStore((state) => state.registerDevice);
  const user = useAuthStore((state) => state.user);

  // Initialize socket on mount
  useEffect(() => {
    const cleanup = initializeSocket();
    return () => {
      cleanup();
    };
  }, [initializeSocket]);

  // Re-register display name whenever user profile changes
  useEffect(() => {
    registerDevice();
  }, [user?.name, user?.email, registerDevice]);

  return <>{children}</>;
};
