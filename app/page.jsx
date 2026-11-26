import LandingHeader from "@/components/landing/LandingHeader";
import Hero from "@/components/landing/Hero";
import ProblemSolution from "@/components/landing/ProblemSolution";
import HowItWorks from "@/components/landing/HowItWorks";
import Features from "@/components/landing/Features";
import Workflow from "@/components/landing/Workflow";
import PlatformStats from "@/components/landing/PlatformStats";
import CallToAction from "@/components/landing/CallToAction";
import LandingFooter from "@/components/landing/LandingFooter";

// The landing page is just the sections stacked in order.
// Each section is its own small component in components/landing/.
export default function LandingPage() {
  return (
    <>
      <LandingHeader />
      <main>
        <Hero />
        <ProblemSolution />
        <HowItWorks />
        <Features />
        <Workflow />
        <PlatformStats />
        <CallToAction />
      </main>
      <LandingFooter />
    </>
  );
}
