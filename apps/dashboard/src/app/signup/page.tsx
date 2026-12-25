import { AuthCard } from "@/components/auth/auth-card";

export const dynamic = "force-dynamic";

export default function SignupPage() {
  return (
    <AuthCard
      initialMode="signup"
      requireEmailVerification={process.env.REQUIRE_EMAIL_VERIFICATION === "true"}
      disableSignUp={process.env.DISABLE_SIGNUP === "true"}
    />
  );
}
