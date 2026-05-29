import { useGetAdminStats, getGetAdminStatsQueryKey, useGetAdminActivity, getGetAdminActivityQueryKey } from "@workspace/api-client-react";
import { Users, MessageSquare, Phone, Flag, UserX, TrendingUp, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";

function StatCard({ label, value, icon: Icon, accent }: { label: string; value?: number; icon: React.ElementType; accent?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium mb-1">{label}</p>
            {value !== undefined ? (
              <p className="text-2xl font-bold text-foreground" data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}>
                {value.toLocaleString()}
              </p>
            ) : (
              <Skeleton className="h-8 w-16" />
            )}
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent ?? "bg-primary/10"}`}>
            <Icon className={`w-5 h-5 ${accent ? "text-white" : "text-primary"}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const activityTypeColors: Record<string, string> = {
  user_registered: "bg-green-100 text-green-700",
  message_sent: "bg-blue-100 text-blue-700",
  call_started: "bg-purple-100 text-purple-700",
  user_banned: "bg-red-100 text-red-700",
  conversation_flagged: "bg-orange-100 text-orange-700",
};

const activityTypeLabels: Record<string, string> = {
  user_registered: "Registered",
  message_sent: "Message",
  call_started: "Call",
  user_banned: "Banned",
  conversation_flagged: "Flagged",
};

export default function Dashboard() {
  const { data: stats } = useGetAdminStats({ query: { queryKey: getGetAdminStatsQueryKey() } });
  const { data: activity, isLoading: activityLoading } = useGetAdminActivity({ query: { queryKey: getGetAdminActivityQueryKey() } });

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Platform overview and recent activity</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Users" value={stats?.totalUsers} icon={Users} />
        <StatCard label="Active Users" value={stats?.activeUsers} icon={TrendingUp} />
        <StatCard label="Total Messages" value={stats?.totalMessages} icon={MessageSquare} />
        <StatCard label="Total Calls" value={stats?.totalCalls} icon={Phone} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Msgs Last 24h" value={stats?.messagesLast24h} icon={Activity} />
        <StatCard label="Conversations" value={stats?.totalConversations} icon={MessageSquare} />
        <StatCard label="Flagged" value={stats?.flaggedConversations} icon={Flag} accent="bg-orange-500" />
        <StatCard label="Banned Users" value={stats?.bannedUsers} icon={UserX} accent="bg-red-500" />
      </div>

      {/* Activity feed */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          ) : activity && activity.length > 0 ? (
            <div className="space-y-2">
              {activity.map((event) => (
                <div key={event.id} className="flex items-center gap-3 py-1.5" data-testid={`activity-event-${event.id}`}>
                  <Badge
                    className={`text-[10px] px-1.5 py-0.5 font-medium border-0 ${activityTypeColors[event.type] ?? "bg-gray-100 text-gray-700"}`}
                  >
                    {activityTypeLabels[event.type] ?? event.type}
                  </Badge>
                  <span className="text-sm text-foreground flex-1 truncate">{event.description}</span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDistanceToNow(new Date(event.createdAt), { addSuffix: true })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-6">No recent activity</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
