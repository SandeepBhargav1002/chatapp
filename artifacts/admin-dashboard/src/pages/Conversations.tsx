import { useState } from "react";
import { useLocation } from "wouter";
import {
  useAdminListConversations,
  getAdminListConversationsQueryKey,
} from "@workspace/api-client-react";
import { Search, Flag, ChevronLeft, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";

export default function Conversations() {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const params = { search: search || undefined, flagged: flaggedOnly || undefined, page, limit: 20 };
  const { data, isLoading } = useAdminListConversations(params, {
    query: { queryKey: getAdminListConversationsQueryKey(params) },
  });

  const totalPages = data ? Math.ceil(data.total / 20) : 1;

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Conversations</h1>
          <p className="text-sm text-muted-foreground">
            {data ? `${data.total.toLocaleString()} total conversations` : "Loading..."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={flaggedOnly ? "destructive" : "outline"}
            onClick={() => { setFlaggedOnly(!flaggedOnly); setPage(1); }}
            data-testid="button-filter-flagged"
          >
            <Flag className="w-3.5 h-3.5 mr-1.5" />
            Flagged only
          </Button>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search conversations..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="pl-9"
              data-testid="input-search-conversations"
            />
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Conversation</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Participants</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Last Message</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</th>
              <th className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Created</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              [...Array(8)].map((_, i) => (
                <tr key={i} className="border-b border-border/50">
                  <td className="px-4 py-3"><Skeleton className="h-4 w-28" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-36" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-48" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-5 w-16 rounded-full" /></td>
                  <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                </tr>
              ))
            ) : data?.conversations.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">No conversations found</td>
              </tr>
            ) : (
              data?.conversations.map((conv) => (
                <tr
                  key={conv.id}
                  className="border-b border-border/50 hover:bg-muted/30 cursor-pointer transition-colors"
                  onClick={() => setLocation(`/conversations/${conv.id}`)}
                  data-testid={`row-conversation-${conv.id}`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {conv.isFlagged && <Flag className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />}
                      <span className="font-medium text-foreground">
                        {conv.isGroup ? (conv.name ?? "Group Chat") : "Direct Message"}
                      </span>
                      {conv.isGroup && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Group</Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {conv.members.slice(0, 3).map(m => m.name).join(", ")}
                    {conv.members.length > 3 && ` +${conv.members.length - 3}`}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground max-w-xs truncate text-xs">
                    {conv.lastMessage ? conv.lastMessage.content : "No messages"}
                  </td>
                  <td className="px-4 py-3">
                    {conv.isFlagged ? (
                      <Badge className="text-[10px] bg-orange-100 text-orange-700 border-orange-200">Flagged</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">Normal</Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground text-xs">
                    {formatDistanceToNow(new Date(conv.createdAt), { addSuffix: true })}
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
    </div>
  );
}
