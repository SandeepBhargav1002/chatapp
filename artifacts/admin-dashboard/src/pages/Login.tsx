import { useState } from "react";
import { useLocation } from "wouter";
import { Shield } from "lucide-react";
import { useAdminLogin } from "@workspace/api-client-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function Login() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const adminLogin = useAdminLogin({
    mutation: {
      onSuccess: (data) => {
        login(data.token, { id: data.user.id, name: data.user.name, isAdmin: true });
        setLocation("/dashboard");
      },
      onError: () => {
        setError("Invalid credentials. Please try again.");
      },
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!username || !password) {
      setError("Username and password are required.");
      return;
    }
    adminLogin.mutate({ data: { username, password } });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-sidebar">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center mb-3">
            <Shield className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-semibold text-white">Admin Panel</h1>
          <p className="text-sm text-sidebar-foreground/50 mt-1">Trust & Safety Operations</p>
        </div>

        {/* Card */}
        <div className="bg-sidebar-accent/50 border border-sidebar-border rounded-xl p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="username" className="text-sidebar-foreground/70 text-xs font-medium uppercase tracking-wide">
                Username
              </Label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                autoComplete="username"
                className="bg-sidebar border-sidebar-border text-white placeholder:text-sidebar-foreground/30 focus:border-primary"
                data-testid="input-username"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-sidebar-foreground/70 text-xs font-medium uppercase tracking-wide">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="bg-sidebar border-sidebar-border text-white placeholder:text-sidebar-foreground/30 focus:border-primary"
                data-testid="input-password"
              />
            </div>

            {error && (
              <p className="text-destructive text-sm" data-testid="text-login-error">{error}</p>
            )}

            <Button
              type="submit"
              className="w-full"
              disabled={adminLogin.isPending}
              data-testid="button-login"
            >
              {adminLogin.isPending ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </div>

        <p className="text-center text-xs text-sidebar-foreground/30 mt-4">
          Authorized personnel only
        </p>
      </div>
    </div>
  );
}
