import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { useListConversations, getListConversationsQueryKey } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import { formatDistanceToNow } from "date-fns";

export default function ChatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();

  const { data: conversations, isLoading, refetch, isRefetching } = useListConversations({
    query: { queryKey: getListConversationsQueryKey() },
  });

  const s = makeStyles(colors);

  const getConvName = (conv: NonNullable<typeof conversations>[0]) => {
    if (conv.isGroup) return conv.name ?? "Group Chat";
    const other = conv.members.find((m) => m.id !== user?.id);
    return other?.name ?? "Unknown";
  };

  const getConvAvatar = (conv: NonNullable<typeof conversations>[0]) => {
    if (conv.isGroup) return { name: conv.name ?? "G", url: conv.avatarUrl };
    const other = conv.members.find((m) => m.id !== user?.id);
    return { name: other?.name ?? "?", url: other?.avatarUrl };
  };

  const getOnline = (conv: NonNullable<typeof conversations>[0]) => {
    if (conv.isGroup) return false;
    const other = conv.members.find((m) => m.id !== user?.id);
    return other?.isOnline ?? false;
  };

  return (
    <View style={[s.container, { paddingTop: insets.top + (Platform.OS === "web" ? 20 : 0) }]}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Chats</Text>
        <View style={s.headerActions}>
          <TouchableOpacity
            style={s.iconButton}
            onPress={() => router.push("/new-group")}
            testID="button-new-group"
          >
            <Feather name="users" size={22} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={s.iconButton}
            onPress={() => router.push("/new-chat")}
            testID="button-new-chat"
          >
            <Feather name="edit" size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* List */}
      <FlatList
        data={conversations ?? []}
        keyExtractor={(c) => String(c.id)}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        renderItem={({ item: conv }) => {
          const { name, url } = getConvAvatar(conv);
          const convName = getConvName(conv);
          const online = getOnline(conv);
          const lastMsg = conv.lastMessage;

          return (
            <TouchableOpacity
              style={s.row}
              onPress={() => router.push(`/chat/${conv.id}`)}
              testID={`row-conversation-${conv.id}`}
            >
              <Avatar name={name} avatarUrl={url} size={50} online={online} />
              <View style={s.rowContent}>
                <View style={s.rowTop}>
                  <Text style={s.rowName} numberOfLines={1}>{convName}</Text>
                  {lastMsg && (
                    <Text style={s.rowTime}>
                      {formatDistanceToNow(new Date(lastMsg.createdAt), { addSuffix: false })}
                    </Text>
                  )}
                </View>
                <View style={s.rowBottom}>
                  <Text style={s.rowPreview} numberOfLines={1}>
                    {lastMsg
                      ? (lastMsg.isDeleted ? "This message was deleted" : lastMsg.content)
                      : "No messages yet"}
                  </Text>
                  {(conv.unreadCount ?? 0) > 0 && (
                    <View style={[s.badge, { backgroundColor: colors.primary }]}>
                      <Text style={s.badgeText}>{conv.unreadCount}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          isLoading ? null : (
            <View style={s.empty}>
              <Feather name="message-circle" size={48} color={colors.mutedForeground} />
              <Text style={s.emptyTitle}>No chats yet</Text>
              <Text style={s.emptyText}>Tap the edit icon to start a conversation</Text>
            </View>
          )
        }
        contentContainerStyle={[
          { paddingBottom: insets.bottom + 84 },
          (!conversations || conversations.length === 0) && { flex: 1 },
        ]}
      />
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.card,
    },
    headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    headerActions: { flexDirection: "row", gap: 12 },
    iconButton: { padding: 4 },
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
    rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 3 },
    rowName: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, flex: 1 },
    rowTime: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginLeft: 8 },
    rowBottom: { flexDirection: "row", alignItems: "center" },
    rowPreview: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular", flex: 1 },
    badge: {
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
      marginLeft: 8,
    },
    badgeText: { fontSize: 11, color: "#fff", fontFamily: "Inter_600SemiBold" },
    empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8, paddingTop: 60 },
    emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    emptyText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular", textAlign: "center", paddingHorizontal: 32 },
  });
}
