import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import {
  useListUsers,
  getListUsersQueryKey,
  useCreateConversation,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";

export default function NewChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const { data: users, isLoading } = useListUsers(
    { search: search || undefined },
    { query: { queryKey: getListUsersQueryKey({ search: search || undefined }) } }
  );

  const createConv = useCreateConversation({
    mutation: {
      onSuccess: (conv) => {
        queryClient.invalidateQueries({ queryKey: ["listConversations"] });
        router.replace(`/chat/${conv.id}`);
      },
    },
  });

  const filtered = users?.filter((u) => u.id !== user?.id) ?? [];

  const s = makeStyles(colors);

  return (
    <View style={[s.container, { paddingTop: insets.top + (Platform.OS === "web" ? 20 : 0) }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>New Chat</Text>
      </View>

      <View style={s.searchBar}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput
          style={s.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name or phone..."
          placeholderTextColor={colors.mutedForeground}
          testID="input-search"
        />
      </View>

      {isLoading ? (
        <View style={s.loader}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(u) => String(u.id)}
          renderItem={({ item: u }) => (
            <TouchableOpacity
              style={s.row}
              onPress={() => createConv.mutate({ data: { participantId: u.id } })}
              testID={`row-user-${u.id}`}
            >
              <Avatar name={u.name} avatarUrl={u.avatarUrl} size={46} online={u.isOnline} />
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{u.name}</Text>
                <Text style={s.phone}>{u.phone}</Text>
              </View>
              {u.isOnline && (
                <Text style={[s.onlineBadge, { color: colors.secondary }]}>online</Text>
              )}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyText}>No users found</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        />
      )}
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      backgroundColor: colors.card,
      gap: 12,
    },
    backBtn: { padding: 4 },
    headerTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      margin: 12,
      paddingHorizontal: 14,
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
    },
    loader: { flex: 1, alignItems: "center", justifyContent: "center" },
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
    name: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    phone: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 2 },
    onlineBadge: { fontSize: 12, fontFamily: "Inter_500Medium" },
    empty: { padding: 32, alignItems: "center" },
    emptyText: { color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });
}
