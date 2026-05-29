import { View, Text, FlatList, TouchableOpacity, StyleSheet, Platform, RefreshControl } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useListCalls, getListCallsQueryKey } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import { formatDistanceToNow } from "date-fns";

export default function CallsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const { data: calls, isLoading, refetch, isRefetching } = useListCalls({
    query: { queryKey: getListCallsQueryKey() },
  });

  const s = makeStyles(colors);

  return (
    <View style={[s.container, { paddingTop: insets.top + (Platform.OS === "web" ? 20 : 0) }]}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Calls</Text>
      </View>

      <FlatList
        data={calls ?? []}
        keyExtractor={(c) => String(c.id)}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        renderItem={({ item: call }) => {
          const isOutgoing = call.callerId === user?.id;
          const other = isOutgoing ? call.receiver : call.caller;
          const status = call.status;
          const isMissed = status === "missed" && !isOutgoing;

          const statusIcon = isOutgoing ? "arrow-up-right" : isMissed ? "phone-missed" : "arrow-down-left";
          const statusColor = isMissed ? colors.destructive : colors.primary;

          return (
            <View style={s.row} testID={`row-call-${call.id}`}>
              <Avatar name={other?.name ?? "?"} avatarUrl={other?.avatarUrl} size={48} />
              <View style={s.rowContent}>
                <Text style={s.rowName}>{other?.name ?? "Unknown"}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Feather name={statusIcon} size={14} color={statusColor} />
                  <Text style={[s.rowSub, { color: isMissed ? colors.destructive : colors.mutedForeground }]}>
                    {call.type === "video" ? "Video" : "Voice"} call
                    {call.durationSeconds ? ` • ${Math.floor(call.durationSeconds / 60)}m ${call.durationSeconds % 60}s` : ""}
                  </Text>
                </View>
              </View>
              <View style={s.rowRight}>
                <Text style={s.rowTime}>
                  {formatDistanceToNow(new Date(call.createdAt), { addSuffix: false })}
                </Text>
                <Feather
                  name={call.type === "video" ? "video" : "phone"}
                  size={20}
                  color={colors.primary}
                  style={{ marginTop: 4 }}
                />
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          isLoading ? null : (
            <View style={s.empty}>
              <Feather name="phone" size={48} color={colors.mutedForeground} />
              <Text style={s.emptyTitle}>No calls yet</Text>
              <Text style={s.emptyText}>Start a call from within a conversation</Text>
            </View>
          )
        }
        contentContainerStyle={[
          { paddingBottom: insets.bottom + 84 },
          (!calls || calls.length === 0) && { flex: 1 },
        ]}
      />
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
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: colors.card,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: 12,
    },
    rowContent: { flex: 1 },
    rowName: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 3 },
    rowSub: { fontSize: 13, fontFamily: "Inter_400Regular" },
    rowRight: { alignItems: "flex-end" },
    rowTime: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingTop: 60 },
    emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    emptyText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular", textAlign: "center", paddingHorizontal: 32 },
  });
}
