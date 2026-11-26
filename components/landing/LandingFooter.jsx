import Logo from "@/components/layout/Logo";

export default function LandingFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
        <Logo />
        <p className="text-center text-xs text-muted sm:text-right">
          RoadGuard AI is a portfolio project. All data shown is simulated and does not represent
          any real municipality.
        </p>
      </div>
    </footer>
  );
}
