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
  useCreateGroup,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";

export default function NewGroupScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [groupName, setGroupName] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number[]>([]);

  const { data: users, isLoading } = useListUsers(
    { search: search || undefined },
    { query: { queryKey: getListUsersQueryKey({ search: search || undefined }) } }
  );

  const createGroup = useCreateGroup({
    mutation: {
      onSuccess: (conv) => {
        queryClient.invalidateQueries({ queryKey: ["listConversations"] });
        router.replace(`/chat/${conv.id}`);
      },
    },
  });

  const filtered = users?.filter((u) => u.id !== user?.id) ?? [];

  const toggle = (id: number) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const handleCreate = () => {
    if (!groupName.trim() || selected.length === 0) return;
    createGroup.mutate({ data: { name: groupName.trim(), memberIds: selected } });
  };

  const s = makeStyles(colors);

  return (
    <View style={[s.container, { paddingTop: insets.top + (Platform.OS === "web" ? 20 : 0) }]}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={s.headerTitle}>New Group</Text>
        <TouchableOpacity
          onPress={handleCreate}
          disabled={!groupName.trim() || selected.length === 0 || createGroup.isPending}
          style={[s.createBtn, { opacity: (!groupName.trim() || selected.length === 0) ? 0.4 : 1 }]}
          testID="button-create-group"
        >
          {createGroup.isPending ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <Text style={[s.createText, { color: colors.primary }]}>Create</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={s.nameInput}>
        <Feather name="users" size={20} color={colors.mutedForeground} />
        <TextInput
          style={s.nameField}
          value={groupName}
          onChangeText={setGroupName}
          placeholder="Group name"
          placeholderTextColor={colors.mutedForeground}
          testID="input-group-name"
        />
      </View>

      {selected.length > 0 && (
        <View style={s.selectedBar}>
          <Text style={s.selectedCount}>{selected.length} member{selected.length !== 1 ? "s" : ""} selected</Text>
        </View>
      )}

      <View style={s.searchBar}>
        <Feather name="search" size={18} color={colors.mutedForeground} />
        <TextInput
          style={s.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search contacts..."
          placeholderTextColor={colors.mutedForeground}
          testID="input-search"
        />
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(u) => String(u.id)}
          renderItem={({ item: u }) => {
            const isSelected = selected.includes(u.id);
            return (
              <TouchableOpacity
                style={s.row}
                onPress={() => toggle(u.id)}
                testID={`row-user-${u.id}`}
              >
                <Avatar name={u.name} avatarUrl={u.avatarUrl} size={46} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{u.name}</Text>
                  <Text style={s.phone}>{u.phone}</Text>
                </View>
                <View style={[s.checkCircle, isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  {isSelected && <Feather name="check" size={14} color="#fff" />}
                </View>
              </TouchableOpacity>
            );
          }}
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
    headerTitle: { flex: 1, fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    createBtn: { padding: 4 },
    createText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
    nameInput: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 12,
    },
    nameField: {
      flex: 1,
      fontSize: 16,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
    },
    selectedBar: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: `${colors.primary}15`,
    },
    selectedCount: { fontSize: 13, color: colors.primary, fontFamily: "Inter_600SemiBold" },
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
    checkCircle: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
