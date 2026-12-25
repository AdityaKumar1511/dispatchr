import { AuthCard } from "@/components/auth/auth-card";
import { getAuthProvidersConfig } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  const cfg = getAuthProvidersConfig();
  return (
    <AuthCard
      initialMode="signup"
      requireEmailVerification={cfg.requireEmailVerification}
      disableSignUp={cfg.disableSignUp}
      githubEnabled={cfg.githubEnabled}
      googleEnabled={cfg.googleEnabled}
      emailPasswordEnabled={cfg.emailPasswordEnabled}
    />
  );
}
