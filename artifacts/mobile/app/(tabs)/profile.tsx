import { View, Text, TouchableOpacity, StyleSheet, Platform, Alert, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const s = makeStyles(colors);

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: logout },
    ]);
  };

  return (
    <View style={[s.container, { paddingTop: insets.top + (Platform.OS === "web" ? 20 : 0) }]}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Profile</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 84 }}>
        {/* Profile card */}
        <View style={s.profileCard}>
          <Avatar name={user?.name ?? "?"} avatarUrl={user?.avatarUrl} size={80} online />
          <View style={s.profileInfo}>
            <Text style={s.profileName}>{user?.name ?? "Unknown"}</Text>
            <Text style={s.profilePhone}>{user?.phone ?? ""}</Text>
          </View>
        </View>

        {/* Settings rows */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Account</Text>

          <TouchableOpacity style={s.settingRow} testID="button-edit-profile">
            <View style={[s.settingIcon, { backgroundColor: "#007AFF20" }]}>
              <Feather name="user" size={18} color="#007AFF" />
            </View>
            <Text style={s.settingLabel}>Edit Profile</Text>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>

          <TouchableOpacity style={s.settingRow} testID="button-notifications">
            <View style={[s.settingIcon, { backgroundColor: "#FF950020" }]}>
              <Feather name="bell" size={18} color="#FF9500" />
            </View>
            <Text style={s.settingLabel}>Notifications</Text>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>

          <TouchableOpacity style={s.settingRow} testID="button-privacy">
            <View style={[s.settingIcon, { backgroundColor: "#34C75920" }]}>
              <Feather name="lock" size={18} color="#34C759" />
            </View>
            <Text style={s.settingLabel}>Privacy</Text>
            <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <View style={s.section}>
          <TouchableOpacity style={s.settingRow} onPress={handleLogout} testID="button-logout">
            <View style={[s.settingIcon, { backgroundColor: `${colors.destructive}20` }]}>
              <Feather name="log-out" size={18} color={colors.destructive} />
            </View>
            <Text style={[s.settingLabel, { color: colors.destructive }]}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.card,
    },
    headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    profileCard: {
      backgroundColor: colors.card,
      padding: 24,
      alignItems: "center",
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 12,
    },
    profileInfo: { alignItems: "center" },
    profileName: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    profilePhone: { fontSize: 15, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 4 },
    section: {
      marginTop: 24,
      marginHorizontal: 16,
      backgroundColor: colors.card,
      borderRadius: 12,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionTitle: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.mutedForeground,
      marginBottom: 8,
      paddingHorizontal: 16,
      paddingTop: 12,
      textTransform: "uppercase",
      letterSpacing: 0.5,
    },
    settingRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      gap: 12,
    },
    settingIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    settingLabel: { flex: 1, fontSize: 16, fontFamily: "Inter_400Regular", color: colors.foreground },
  });
}
