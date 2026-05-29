import { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useUpdateCall, getListCallsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { Avatar } from "@/components/Avatar";
import * as Haptics from "expo-haptics";

export default function CallScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { callId } = useLocalSearchParams<{ callId: string }>();
  const queryClient = useQueryClient();
  const [duration, setDuration] = useState(0);
  const [status, setStatus] = useState<"ringing" | "active" | "ended">("ringing");

  const updateCall = useUpdateCall({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCallsQueryKey() });
      },
    },
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setStatus("active");
      updateCall.mutate({ callId: parseInt(callId ?? "0"), data: { status: "active" } });
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (status !== "active") return;
    const interval = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => clearInterval(interval);
  }, [status]);

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const handleEndCall = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setStatus("ended");
    updateCall.mutate({ callId: parseInt(callId ?? "0"), data: { status: "ended" } });
    router.back();
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.topSection}>
        <Avatar name="Caller" size={100} />
        <Text style={styles.callerName}>Connecting...</Text>
        <Text style={styles.status}>
          {status === "ringing" ? "Ringing..." : status === "active" ? formatDuration(duration) : "Call ended"}
        </Text>
      </View>

      <View style={styles.controls}>
        <TouchableOpacity style={[styles.controlBtn, { backgroundColor: "rgba(255,255,255,0.15)" }]}>
          <Feather name="mic-off" size={26} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.endBtn, { backgroundColor: colors.destructive }]}
          onPress={handleEndCall}
          testID="button-end-call"
        >
          <Feather name="phone-off" size={32} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.controlBtn, { backgroundColor: "rgba(255,255,255,0.15)" }]}>
          <Feather name="volume-2" size={26} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1a1a2e",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 60,
  },
  topSection: {
    alignItems: "center",
    gap: 16,
  },
  callerName: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  status: {
    fontSize: 18,
    color: "rgba(255,255,255,0.7)",
    fontFamily: "Inter_400Regular",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 32,
  },
  controlBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  endBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
});
