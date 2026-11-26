import AuthShell from "@/components/auth/AuthShell";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export const metadata = { title: "Reset password" };

export default async function ResetPasswordPage({ searchParams }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  const email = typeof params.email === "string" ? params.email : "";

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password you have not used before.">
      <ResetPasswordForm token={token} email={email} />
    </AuthShell>
  );
}
