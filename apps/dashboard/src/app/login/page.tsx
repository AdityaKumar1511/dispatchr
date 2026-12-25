import { AuthCard } from "@/components/auth/auth-card";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <AuthCard
      initialMode="signin"
      requireEmailVerification={process.env.REQUIRE_EMAIL_VERIFICATION === "true"}
      disableSignUp={process.env.DISABLE_SIGNUP === "true"}
    />
  );
}
