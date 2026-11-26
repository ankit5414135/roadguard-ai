import Link from "next/link";
import { headers } from "next/headers";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";
import { getSafeCallbackUrl } from "@/lib/routes";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }) {
  const params = await searchParams; // in Next.js 15 searchParams is a Promise
  const requestHeaders = await headers();
  const callbackUrl = getSafeCallbackUrl(params.callbackUrl, requestHeaders.get("host"));

  const notice = params.signedOut ? "signedOut" : params.reset ? "reset" : params.ended ? (params.ended === "sessions" ? "sessions" : "ended") : "";

  // Demo buttons are shown in development, or when you deliberately set DEMO_LOGIN=true.
  const showDemo = process.env.NODE_ENV !== "production" || process.env.DEMO_LOGIN === "true";

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to RoadGuard AI to continue."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-brand hover:underline">
            Create account
          </Link>
        </>
      }
    >
      <LoginForm callbackUrl={callbackUrl} notice={notice} showDemo={showDemo} />
    </AuthShell>
  );
}
