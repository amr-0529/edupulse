import ui from "@/components/AccountPages.module.css";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StudentProfileForm } from "@/components/ProfileForms";
import { AvatarUploader } from "@/components/session-ui";

export default async function StudentProfile() {
  const me = await requireRole("student");
  const supabase = await createClient();

  const [
    { data, error: profileError },
    { data: pr, error: avatarError },
    { data: cats, error: categoryError },
  ] = await Promise.all([
    supabase
      .from("student_profiles")
      .select("*")
      .eq("id", me.id)
      .single(),
    supabase
      .from("profiles")
      .select("avatar_path")
      .eq("id", me.id)
      .single(),
    supabase
      .from("categories")
      .select("name")
      .eq("is_active", true)
      .order("name"),
  ]);

  if (profileError || avatarError || categoryError || !data) {
    throw new Error("Profile or category list could not be loaded.");
  }

  return (
    <div className={ui.profile}>
      <h1 className="mb-4 text-3xl font-extrabold">My profile</h1>

      <p className={ui.profileIntro}>
        Keep your study details and mentoring interests up to date.
      </p>

      <div className={ui.profileGrid}>
        <div>
          <AvatarUploader
            userId={me.id}
            name={me.full_name}
            path={pr?.avatar_path ?? null}
          />
        </div>

        <div className={ui.profileForm}>
          <StudentProfileForm
            fields={(cats ?? []).map(c => c.name)}
            initial={{
              fullName: me.full_name,
              institution: data.institution ?? "",
              fieldOfStudy: data.field_of_study ?? "",
              customField: data.custom_field ?? "",
              yearOfStudy: data.year_of_study ?? "",
              interests: data.interests ?? "",
              bio: data.bio ?? "",
            }}
          />
        </div>
      </div>
    </div>
  );
}