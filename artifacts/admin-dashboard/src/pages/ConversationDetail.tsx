import { useState } from "react";
import { useLocation, useParams } from "wouter";
import {
  useAdminGetConversationMessages,
  getAdminGetConversationMessagesQueryKey,
  useAdminDeleteMessage,
  useFlagConversation,
  getAdminListConversationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Flag, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";

export default function ConversationDetail() {
  const [, setLocation] = useLocation();
  const params = useParams<{ conversationId: string }>();
  const conversationId = parseInt(params.conversationId ?? "0");
  const [page, setPage] = useState(1);
  const [flagDialog, setFlagDialog] = useState(false);
  const [flagReason, setFlagReason] = useState("");
  const queryClient = useQueryClient();

  const qParams = { page, limit: 50 };
  const { data, isLoading } = useAdminGetConversationMessages(conversationId, qParams, {
    query: {
      enabled: !!conversationId,
      queryKey: getAdminGetConversationMessagesQueryKey(conversationId, qParams),
    },
  });

  const deleteMessage = useAdminDeleteMessage({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getAdminGetConversationMessagesQueryKey(conversationId) });
      },
    },
  });

  const flagConv = useFlagConversation({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getAdminListConversationsQueryKey() });
        setFlagDialog(false);
        setFlagReason("");
      },
    },
  });

  const totalPages = data ? Math.ceil(data.total / 50) : 1;

  return (
    <div className="p-6">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/conversations")} className="h-8 w-8 p-0">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-lg font-semibold text-foreground">Conversation #{conversationId}</h1>
            <p className="text-xs text-muted-foreground">
              {data ? `${data.total} messages` : "Loading..."}
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setFlagDialog(true)}
          data-testid="button-flag-conversation"
        >
          <Flag className="w-3.5 h-3.5 mr-1.5" />
          Flag for Review
        </Button>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Sender</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Message</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Type</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Time</th>
              <th className="text-right px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              [...Array(8)].map((_, i) => (
                <tr key={i} className="border-b border-border/50">
                  {[...Array(5)].map((_, j) => (
                    <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>
                  ))}
                </tr>
              ))
            ) : data?.messages.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No messages found</td>
              </tr>
            ) : (
              data?.messages.map((msg) => (
                <tr key={msg.id} className={`border-b border-border/50 ${msg.isDeleted ? "opacity-50" : ""}`} data-testid={`row-message-${msg.id}`}>
                  <td className="px-4 py-3">
                    <span className="font-medium text-foreground text-xs">
                      {msg.sender?.name ?? `User #${msg.senderId}`}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    {msg.isDeleted ? (
                      <span className="text-muted-foreground italic text-xs">Deleted</span>
                    ) : (
                      <span className="text-foreground text-xs truncate block">{msg.content}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="text-[10px] px-1.5">{msg.type}</Badge>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs whitespace-nowrap">
                    {format(new Date(msg.createdAt), "MMM d, HH:mm")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!msg.isDeleted && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                        disabled={deleteMessage.isPending}
                        onClick={() => deleteMessage.mutate({ messageId: msg.id })}
                        data-testid={`button-delete-message-${msg.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {data && totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20">
            <span className="text-xs text-muted-foreground">Page {page} of {totalPages}</span>
            <div className="flex gap-1">
              <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <Button size="sm" variant="outline" className="h-7 w-7 p-0" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Flag dialog */}
      <Dialog open={flagDialog} onOpenChange={setFlagDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Flag Conversation for Review</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              This conversation will be flagged and visible under the Flagged filter.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="flag-reason">Reason</Label>
              <Input
                id="flag-reason"
                value={flagReason}
                onChange={(e) => setFlagReason(e.target.value)}
                placeholder="Reason for flagging..."
                data-testid="input-flag-reason"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFlagDialog(false)}>Cancel</Button>
            <Button
              disabled={!flagReason || flagConv.isPending}
              onClick={() => flagConv.mutate({ conversationId, data: { reason: flagReason } })}
              data-testid="button-confirm-flag"
            >
              {flagConv.isPending ? "Flagging..." : "Flag Conversation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
