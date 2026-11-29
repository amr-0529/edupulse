"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";
import {
  fieldErrorsFrom,
  isOwnAvatarPath,
  mentorProfileSchema,
  parseSkills,
  studentProfileSchema,
} from "@/lib/validation";
import type { ActionState } from "@/lib/types";

export async function updateStudentProfile(
  _p: ActionState,
  fd: FormData
): Promise<ActionState> {
  const values = Object.fromEntries(fd.entries()) as Record<string, string>;

  const parsed = studentProfileSchema.safeParse({
    fullName: values.fullName,
    institution: values.institution,
    fieldOfStudy: values.fieldOfStudy,
    customField: values.customField,
    yearOfStudy: values.yearOfStudy,
    interests: values.interests,
    bio: values.bio ?? "",
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const v = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Please log in first.", values };

  const { error } = await supabase.rpc("save_student_profile", { p_data: v });

  if (error) return { ok: false, error: friendlyError(error), values };

  revalidatePath("/student", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function updateMentorProfile(
  _p: ActionState,
  fd: FormData
): Promise<ActionState> {
  const values = Object.fromEntries(fd.entries()) as Record<string, string>;

  const parsed = mentorProfileSchema.safeParse({
    fullName: values.fullName,
    headline: values.headline,
    jobTitle: values.jobTitle ?? "",
    organisation: values.organisation ?? "",
    education: values.education ?? "",
    yearsExperience: values.yearsExperience,
    categoryId: values.categoryId,
    customCategory: values.customCategory,
    linkedinUrl: values.linkedinUrl,
    skills: parseSkills(String(values.skills ?? "")),
    bio: values.bio ?? "",
    acceptingStudents: values.acceptingStudents === "on",
  });

  if (!parsed.success) {
    return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error), values };
  }

  const v = parsed.data;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Please log in first.", values };

  const { error } = await supabase.rpc("save_mentor_profile", { p_data: v });

  if (error) return { ok: false, error: friendlyError(error), values };

  revalidatePath("/mentor", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function setAvatarAction(path: string | null): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Please log in first." };

  if (path !== null && !isOwnAvatarPath(user.id, path)) {
    return { ok: false, error: "Invalid image." };
  }

  const { data: old } = await supabase
    .from("profiles")
    .select("avatar_path")
    .eq("id", user.id)
    .single();

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_path: path })
    .eq("id", user.id);

  if (error) return { ok: false, error: friendlyError(error) };

  if (old?.avatar_path && old.avatar_path !== path) {
    await supabase.storage.from("avatars").remove([old.avatar_path]);
  }

  revalidatePath("/", "layout");
  return { ok: true, message: path ? "Photo updated." : "Photo removed." };
}
