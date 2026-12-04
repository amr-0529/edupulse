import ui from "@/components/AccountPages.module.css";
import { Brand } from "@/components/Brand";
import { RegisterForm } from "@/components/forms";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const sp = await searchParams;
  const initialRole = sp.role === "mentor" ? "mentor" : "student";

  return (
    <main className={ui.auth}>
      <div className={ui.authBrand}>
        <Brand stacked />
      </div>

      <div className={ui.authContent}>
        <RegisterForm initialRole={initialRole} />
      </div>
    </main>
  );
}