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
    <main className="mx-auto max-w-md px-5 py-10">
      <div className="mb-6 text-center">
        <Brand stacked />
      </div>

      <div>
        <RegisterForm initialRole={initialRole} />
      </div>
    </main>
  );
}