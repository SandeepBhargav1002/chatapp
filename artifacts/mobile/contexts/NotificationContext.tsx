import React, { createContext, useContext, useEffect, useRef, ReactNode } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { router } from "expo-router";
import { useRegisterPushToken } from "@workspace/api-client-react";
import { useAuth } from "./AuthContext";

const INCOMING_CALL_CATEGORY = "INCOMING_CALL";
const ACTION_ACCEPT = "ACCEPT_CALL";
const ACTION_DECLINE = "DECLINE_CALL";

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

async function registerCallCategory() {
  if (Platform.OS === "web") return;
  await Notifications.setNotificationCategoryAsync(INCOMING_CALL_CATEGORY, [
    {
      identifier: ACTION_ACCEPT,
      buttonTitle: "Accept",
      options: { opensAppToForeground: true },
    },
    {
      identifier: ACTION_DECLINE,
      buttonTitle: "Decline",
      options: { opensAppToForeground: false, isDestructive: true },
    },
  ]);
}

async function declineCall(callId: number, token: string | null) {
  if (!token) return;
  const baseUrl = process.env.EXPO_PUBLIC_DOMAIN
    ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
    : "";
  await fetch(`${baseUrl}/api/calls/${callId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status: "rejected" }),
  }).catch(() => {});
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, token } = useAuth();
  const tokenRef = useRef<string | null>(null);
  const registerPushToken = useRegisterPushToken();

  useEffect(() => {
    registerCallCategory().catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    requestPermissionsAndGetToken()
      .then((pushToken) => {
        if (!pushToken) return;
        tokenRef.current = pushToken;
        registerPushToken.mutate({ data: { token: pushToken } });
      })
      .catch(() => {});

    const receivedSub = Notifications.addNotificationReceivedListener((_notification) => {
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const { actionIdentifier, notification } = response;
      const data = notification.request.content.data as {
        callId?: number;
        type?: "incoming_call";
      };

      if (data?.type !== "incoming_call" || !data?.callId) return;

      const callId = data.callId;

      if (actionIdentifier === ACTION_ACCEPT || actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        router.push(`/call/${callId}` as never);
      } else if (actionIdentifier === ACTION_DECLINE) {
        declineCall(callId, token);
      }
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [isAuthenticated, token]);

  return (
    <NotificationContext.Provider value={{ expoPushToken: tokenRef.current }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
