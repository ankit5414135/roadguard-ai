import PageHeader from "@/components/ui/PageHeader";
import AppearanceSettings from "@/components/settings/AppearanceSettings";
import AccessSummary from "@/components/settings/AccessSummary";
import AccountInfo from "@/components/settings/AccountInfo";
import NotificationPreferences from "@/components/settings/NotificationPreferences";
import PasswordForm from "@/components/settings/PasswordForm";
import ProfileForm from "@/components/settings/ProfileForm";
import SecuritySettings from "@/components/settings/SecuritySettings";
import SystemInfo from "@/components/settings/SystemInfo";
import { requireUser } from "@/lib/authz";
import { can, PERMISSIONS } from "@/lib/permissions";
import { currentStage } from "@/lib/stages";
import { getAccount, getSystemInfo } from "@/services/accountService";

export const metadata = { title: "Settings" };

const sections = [["profile", "Details"], ["password", "Password"], ["notifications", "Notifications"], ["appearance", "Appearance"], ["security", "Security"], ["account", "Account"], ["access", "Access"]];

export default async function SettingsPage() {
  const user = await requireUser();
  const account = await getAccount(user);
  const showSystem = can(user.role, PERMISSIONS.SETTINGS_SYSTEM);

  return (
    <>
      <PageHeader title="Settings" description="Your details, password, notifications and security." />
      <nav aria-label="On this page" className="mb-6 flex flex-wrap gap-x-4 gap-y-1 text-sm" data-testid="settings-nav">
        {[...sections, ...(showSystem ? [["system", "System"]] : [])].map(([id, label]) => <a key={id} href={`#${id}`} className="font-medium text-brand underline-offset-2 hover:underline">{label}</a>)}
      </nav>
      <div className="max-w-3xl space-y-6">
        <ProfileForm account={account} />
        <PasswordForm />
        <NotificationPreferences types={account.notificationTypes} mutedTypes={account.mutedTypes} />
        <div id="appearance"><AppearanceSettings /></div>
        <SecuritySettings />
        <AccountInfo account={account} />
        <div id="access"><AccessSummary role={user.role} /></div>
        {showSystem && <SystemInfo info={getSystemInfo(currentStage)} />}
      </div>
    </>
  );
}
