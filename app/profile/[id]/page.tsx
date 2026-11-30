import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import { Avatar } from "@/components/Shell";
import { ReportUser } from "@/components/session-ui";
import { HOME_BY_ROLE } from "@/lib/types";
import { safeHttpsLink } from "@/lib/format";

export default async function UniversalProfile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await requireProfile();
  const { id } = await params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    notFound();
  }

  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, avatar_path")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error("Profile could not be loaded.");
  if (!profile) notFound();

  if (me.role === "student" && profile.role === "mentor") {
    redirect(`/student/mentors/${id}`);
  }

  const studentResult = profile.role === "student"
    ? await supabase.from("student_profiles")
        .select("institution, field_of_study, custom_field, year_of_study, interests, bio")
        .eq("id", id)
        .maybeSingle()
    : null;

  const mentorResult = profile.role === "mentor"
    ? await supabase.from("mentor_profiles")
        .select("headline, job_title, organisation, years_experience, category_id, custom_category, linkedin_url, bio")
        .eq("id", id)
        .maybeSingle()
    : null;

  if (studentResult?.error || mentorResult?.error) {
    throw new Error("Profile details could not be loaded.");
  }

  const student = studentResult?.data;
  const mentor = mentorResult?.data;
  let category = mentor?.custom_category ?? "";

  if (mentor?.category_id) {
    const result = await supabase.from("categories")
      .select("name")
      .eq("id", mentor.category_id)
      .maybeSingle();

    if (result.error) throw new Error("Category could not be loaded.");
    category = result.data?.name ?? category;
  }

  const linkedIn = safeHttpsLink(mentor?.linkedin_url);

  return (
    <>
      <div className="mb-4">
        <Link
          href={HOME_BY_ROLE[me.role]}
          className="text-sm text-brand underline"
        >
          Back to dashboard
        </Link>
      </div>

      <div className="card mx-auto max-w-2xl">
        <div className="flex items-center gap-4 border-b border-line pb-4">
          <Avatar
            name={profile.full_name}
            path={profile.avatar_path}
            size={72}
          />
          <div>
            <h1 className="text-2xl font-extrabold">{profile.full_name}</h1>
            <p className="text-sm font-semibold capitalize text-brand">
              {profile.role}
            </p>
          </div>
        </div>

        {student && (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Institution</dt>
              <dd>{student.institution || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Field of study</dt>
              <dd>{student.custom_field || student.field_of_study || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Year</dt>
              <dd>{student.year_of_study || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Interests</dt>
              <dd>{student.interests || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted">Bio</dt>
              <dd className="whitespace-pre-wrap">
                {student.bio || "No bio provided."}
              </dd>
            </div>
          </dl>
        )}

        {mentor && (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Headline</dt>
              <dd>{mentor.headline || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Role</dt>
              <dd>
                {[mentor.job_title, mentor.organisation]
                  .filter(Boolean).join(" at ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Experience</dt>
              <dd>{mentor.years_experience} years</dd>
            </div>
            <div>
              <dt className="text-muted">Field</dt>
              <dd>{category || "—"}</dd>
            </div>
            {linkedIn && (
              <div className="sm:col-span-2">
                <dt className="text-muted">LinkedIn</dt>
                <dd>
                  <a
                    href={linkedIn}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-brand underline"
                  >
                    View LinkedIn profile
                  </a>
                </dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="text-muted">Bio</dt>
              <dd className="whitespace-pre-wrap">
                {mentor.bio || "No bio provided."}
              </dd>
            </div>
          </dl>
        )}

        {!student && !mentor && (
          <p className="mt-4 text-sm text-muted">
            No additional profile details are available.
          </p>
        )}

        {profile.id !== me.id && (
          <div className="mt-6 border-t border-line pt-4">
            <ReportUser userId={profile.id} name={profile.full_name} />
          </div>
        )}
      </div>
    </>
  );
}