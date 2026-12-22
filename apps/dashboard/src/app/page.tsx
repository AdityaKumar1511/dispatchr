import { getDashboardContext } from "@/lib/session";
import { RevealInit } from "@/components/landing/reveal";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { ArchitectureFlow } from "@/components/landing/architecture-flow";
import { Features } from "@/components/landing/features";
import { Compatibility } from "@/components/landing/compatibility";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { Quickstart } from "@/components/landing/quickstart";
import { Faq } from "@/components/landing/faq";
import { CtaBand } from "@/components/landing/cta-band";
import { Footer } from "@/components/landing/footer";

export default async function LandingPage() {
  const ctx = await getDashboardContext();
  const isLoggedIn = !!ctx?.user;

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <RevealInit />
      <Navbar isLoggedIn={isLoggedIn} />
      <Hero isLoggedIn={isLoggedIn} />
      <ArchitectureFlow />
      <Features />
      <Compatibility />
      <DashboardPreview />
      <Quickstart />
      <Faq />
      <CtaBand isLoggedIn={isLoggedIn} />
      <Footer />
    </main>
  );
}
