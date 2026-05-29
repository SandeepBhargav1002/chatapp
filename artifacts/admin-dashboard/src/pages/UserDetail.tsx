import { useLocation, useParams } from "wouter";
import { ArrowLeft, Ban, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function UserDetail() {
  const [, setLocation] = useLocation();
  const params = useParams<{ userId: string }>();

  return (
    <div className="p-6">
      <div className="mb-5 flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => setLocation("/users")} className="h-8 w-8 p-0">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <h1 className="text-lg font-semibold text-foreground">User #{params.userId}</h1>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-sm">User Profile</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">User detail view for ID: {params.userId}</p>
          <p className="text-xs text-muted-foreground mt-1">Full detail implementation uses the conversations and calls endpoints.</p>
        </CardContent>
      </Card>
    </div>
  );
}
