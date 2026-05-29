import { useGetAdminActivity, getGetAdminActivityQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Users, MessageSquare, Phone, UserX, Flag } from "lucide-react";

const typeConfig: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  user_registered: { label: "Registered", icon: Users, color: "bg-green-100 text-green-700" },
  message_sent: { label: "Message Sent", icon: MessageSquare, color: "bg-blue-100 text-blue-700" },
  call_started: { label: "Call Started", icon: Phone, color: "bg-purple-100 text-purple-700" },
  user_banned: { label: "User Banned", icon: UserX, color: "bg-red-100 text-red-700" },
  conversation_flagged: { label: "Conv Flagged", icon: Flag, color: "bg-orange-100 text-orange-700" },
};

export default function ActivityPage() {
  const { data, isLoading } = useGetAdminActivity({ query: { queryKey: getGetAdminActivityQueryKey() } });

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-foreground">Activity Feed</h1>
        <p className="text-sm text-muted-foreground">All platform events in chronological order</p>
      </div>

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-4 space-y-3">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-2/3 mb-1" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : data && data.length > 0 ? (
          <div>
            {data.map((event, i) => {
              const cfg = typeConfig[event.type];
              const Icon = cfg?.icon ?? MessageSquare;
              return (
                <div
                  key={event.id}
                  className={`flex items-start gap-3 px-4 py-3 ${i < data.length - 1 ? "border-b border-border/50" : ""}`}
                  data-testid={`activity-item-${event.id}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${cfg?.color ?? "bg-gray-100 text-gray-700"}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <Badge className={`text-[10px] px-1.5 py-0.5 border-0 ${cfg?.color ?? "bg-gray-100 text-gray-700"}`}>
                        {cfg?.label ?? event.type}
                      </Badge>
                    </div>
                    <p className="text-sm text-foreground">{event.description}</p>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0 mt-0.5">
                    {format(new Date(event.createdAt), "MMM d, HH:mm")}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-12 text-center text-muted-foreground">No activity recorded yet</div>
        )}
      </div>
    </div>
  );
}
