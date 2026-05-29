import React, { createContext, useContext, useEffect, useRef, ReactNode } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { useRegisterPushToken } from "@workspace/api-client-react";
import { useAuth } from "./AuthContext";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

interface NotificationContextType {
  expoPushToken: string | null;
}

const NotificationContext = createContext<NotificationContextType>({ expoPushToken: null });

async function requestPermissionsAndGetToken(): Promise<string | null> {
  if (Platform.OS === "web") return null;

  let perms = await Notifications.getPermissionsAsync() as unknown as { granted: boolean; canAskAgain: boolean };
  if (!perms.granted && perms.canAskAgain) {
    perms = await Notifications.requestPermissionsAsync() as unknown as { granted: boolean; canAskAgain: boolean };
  }

  if (!perms.granted) return null;

  const tokenData = await Notifications.getExpoPushTokenAsync();
  return tokenData.data;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const tokenRef = useRef<string | null>(null);
  const registerPushToken = useRegisterPushToken();

  useEffect(() => {
    if (!isAuthenticated) return;

    requestPermissionsAndGetToken()
      .then((token) => {
        if (!token) return;
        tokenRef.current = token;
        registerPushToken.mutate({ data: { token } });
      })
      .catch(() => {});

    const subscription = Notifications.addNotificationReceivedListener((_notification) => {
    });

    const responseSubscription = Notifications.addNotificationResponseReceivedListener((_response) => {
    });

    return () => {
      subscription.remove();
      responseSubscription.remove();
    };
  }, [isAuthenticated]);

  return (
    <NotificationContext.Provider value={{ expoPushToken: tokenRef.current }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
