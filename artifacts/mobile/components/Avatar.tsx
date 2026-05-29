import { View, Text, StyleSheet, Image } from "react-native";
import { useColors } from "@/hooks/useColors";

interface AvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: number;
  online?: boolean;
}

export function Avatar({ name, avatarUrl, size = 44, online }: AvatarProps) {
  const colors = useColors();
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <View style={{ width: size, height: size }}>
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
        />
      ) : (
        <View
          style={[
            styles.circle,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: colors.primary,
            },
          ]}
        >
          <Text style={[styles.initials, { fontSize: size * 0.38, color: colors.primaryForeground }]}>
            {initials}
          </Text>
        </View>
      )}
      {online !== undefined && (
        <View
          style={[
            styles.badge,
            {
              width: size * 0.28,
              height: size * 0.28,
              borderRadius: size * 0.14,
              backgroundColor: online ? colors.online : colors.offline,
              right: 0,
              bottom: 0,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
  },
  initials: {
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
  badge: {
    position: "absolute",
    borderWidth: 2,
    borderColor: "#fff",
  },
});
