import { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import {
  useListMessages,
  getListMessagesQueryKey,
  useSendMessage,
  useGetConversation,
  getGetConversationQueryKey,
  useInitiateCall,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";
import { format } from "date-fns";

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const convId = parseInt(conversationId ?? "0");
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const flatListRef = useRef<FlatList>(null);

  const { data: conversation } = useGetConversation(convId, {
    query: { queryKey: getGetConversationQueryKey(convId) },
  });

  const { data: messages } = useListMessages(convId, undefined, {
    query: { queryKey: getListMessagesQueryKey(convId) },
  });

  const sendMessage = useSendMessage({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(convId) });
        queryClient.invalidateQueries({ queryKey: ["listConversations"] });
        setText("");
      },
    },
  });

  const initiateCall = useInitiateCall({
    mutation: {
      onSuccess: (call) => {
        router.push(`/call/${call.id}`);
      },
    },
  });

  const getTitle = () => {
    if (!conversation) return "Chat";
    if (conversation.isGroup) return conversation.name ?? "Group Chat";
    const other = conversation.members.find((m) => m.id !== user?.id);
    return other?.name ?? "Chat";
  };

  const getOtherUser = () => {
    if (!conversation || conversation.isGroup) return null;
    return conversation.members.find((m) => m.id !== user?.id) ?? null;
  };

  const otherUser = getOtherUser();

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed) return;
    sendMessage.mutate({ conversationId: convId, data: { content: trimmed, type: "text" } });
  }, [text, convId]);

  const handleCall = (type: "voice" | "video") => {
    if (!otherUser) return;
    initiateCall.mutate({ data: { receiverId: otherUser.id, type } });
  };

  const s = makeStyles(colors);

  const reversed = [...(messages ?? [])].reverse();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Feather name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Avatar
          name={getTitle()}
          avatarUrl={conversation?.isGroup ? conversation.avatarUrl : otherUser?.avatarUrl}
          size={38}
          online={otherUser?.isOnline}
        />
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle} numberOfLines={1}>{getTitle()}</Text>
          {otherUser && (
            <Text style={s.headerSub}>{otherUser.isOnline ? "online" : "offline"}</Text>
          )}
        </View>
        {otherUser && (
          <>
            <TouchableOpacity onPress={() => handleCall("voice")} style={s.callBtn} testID="button-voice-call">
              <Feather name="phone" size={22} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleCall("video")} style={s.callBtn} testID="button-video-call">
              <Feather name="video" size={22} color="#fff" />
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={reversed}
          keyExtractor={(m) => String(m.id)}
          inverted
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8 }}
          renderItem={({ item: msg }) => {
            const isSelf = msg.senderId === user?.id;
            return (
              <View style={[s.bubbleRow, isSelf ? s.bubbleRowSelf : s.bubbleRowOther]}>
                {!isSelf && conversation?.isGroup && (
                  <Avatar name={msg.sender?.name ?? "?"} size={28} />
                )}
                <View
                  style={[
                    s.bubble,
                    isSelf
                      ? [s.bubbleSelf, { backgroundColor: colors.chatBubbleSelf }]
                      : [s.bubbleOther, { backgroundColor: colors.chatBubbleOther }],
                  ]}
                  testID={`bubble-message-${msg.id}`}
                >
                  {!isSelf && conversation?.isGroup && (
                    <Text style={[s.bubbleSender, { color: colors.primary }]}>
                      {msg.sender?.name}
                    </Text>
                  )}
                  <Text style={[s.bubbleText, { color: isSelf ? colors.chatBubbleSelfText : colors.chatBubbleOtherText }]}>
                    {msg.isDeleted ? <Text style={{ fontStyle: "italic", opacity: 0.5 }}>This message was deleted</Text> : msg.content}
                  </Text>
                  <Text style={s.bubbleTime}>{format(new Date(msg.createdAt), "HH:mm")}</Text>
                </View>
              </View>
            );
          }}
        />

        {/* Input */}
        <View style={[s.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          <TextInput
            style={s.input}
            value={text}
            onChangeText={setText}
            placeholder="Message"
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={2000}
            testID="input-message"
          />
          <TouchableOpacity
            style={[s.sendBtn, { backgroundColor: text.trim() ? colors.primary : colors.muted }]}
            onPress={handleSend}
            disabled={!text.trim() || sendMessage.isPending}
            testID="button-send"
          >
            <Feather name="send" size={18} color={text.trim() ? "#fff" : colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingBottom: 10,
      backgroundColor: colors.primary,
      gap: 10,
    },
    backBtn: { padding: 4 },
    headerTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
    headerSub: { fontSize: 12, color: "rgba(255,255,255,0.75)", fontFamily: "Inter_400Regular" },
    callBtn: { padding: 6 },
    bubbleRow: { flexDirection: "row", marginVertical: 2, alignItems: "flex-end", gap: 6 },
    bubbleRowSelf: { justifyContent: "flex-end" },
    bubbleRowOther: { justifyContent: "flex-start" },
    bubble: { maxWidth: "72%", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
    bubbleSelf: { borderBottomRightRadius: 4 },
    bubbleOther: { borderBottomLeftRadius: 4, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 2, elevation: 1 },
    bubbleSender: { fontSize: 12, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
    bubbleText: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 21 },
    bubbleTime: { fontSize: 11, color: "#9CA3AF", fontFamily: "Inter_400Regular", alignSelf: "flex-end", marginTop: 3 },
    inputBar: {
      flexDirection: "row",
      alignItems: "flex-end",
      paddingHorizontal: 12,
      paddingTop: 8,
      backgroundColor: colors.card,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      gap: 8,
    },
    input: {
      flex: 1,
      backgroundColor: colors.muted,
      borderRadius: 22,
      paddingHorizontal: 16,
      paddingVertical: 10,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
      maxHeight: 120,
    },
    sendBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
