import { AuthCard } from "@/components/auth/auth-card";
import { getAuthProvidersConfig } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const cfg = getAuthProvidersConfig();
  return (
    <AuthCard
      initialMode="signin"
      requireEmailVerification={cfg.requireEmailVerification}
      disableSignUp={cfg.disableSignUp}
      githubEnabled={cfg.githubEnabled}
      googleEnabled={cfg.googleEnabled}
      emailPasswordEnabled={cfg.emailPasswordEnabled}
    />
  );
}
