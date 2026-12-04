import ui from "@/components/AccountPages.module.css";
import { Brand } from "@/components/Brand";
import { LoginForm } from "@/components/forms";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; verified?: string }>;
}) {
  const sp = await searchParams;

  let notice: { text: string; tone: "ok" | "bad" } | undefined;

  if (sp.verified) {
    notice = {
      text: "Email verified. You can log in now.",
      tone: "ok",
    };
  } else if (sp.error === "deactivated") {
    notice = {
      text: "This account has been deactivated.",
      tone: "bad",
    };
  } else if (sp.error === "verification") {
    notice = {
      text: "The verification link is invalid or expired. Request a new email below.",
      tone: "bad",
    };
  } else if (sp.error === "noprofile") {
    notice = {
      text: "Your account profile could not be loaded.",
      tone: "bad",
    };
  }

  return (
    <main className={ui.auth}>
      <div className={ui.authBrand}>
        <Brand stacked />
      </div>

      <div className={ui.authContent}>
        <LoginForm
          notice={notice}
          showVerification={sp.error === "verification"}
        />
      </div>
    </main>
  );
}