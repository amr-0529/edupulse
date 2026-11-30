"use client";

import { useActionState, useState, type FormEvent } from "react";
import { updateMentorProfile, updateStudentProfile } from "@/app/actions/profile";
import { FieldError, FormMessage, SubmitButton } from "@/components/ui";
import { initialState, type ActionState, type Category } from "@/lib/types";
import {
  fieldErrorsFrom,
  mentorProfileSchema,
  parseSkills,
  studentProfileSchema,
} from "@/lib/validation";

type Values = Record<string, string>;

function TextField({
  name, label, values, set, state, max, rows, type = "text",
}: {
  name: string;
  label: string;
  values: Values;
  set: (name: string, value: string) => void;
  state: ActionState;
  max: number;
  rows?: number;
  type?: string;
}) {
  const props = {
    id: name,
    name,
    className: "input",
    value: values[name] ?? "",
    maxLength: max,
    "aria-invalid": !!state.fieldErrors?.[name],
    "aria-describedby": state.fieldErrors?.[name]
      ? `${name}-error`
      : undefined,
    onChange: (
      e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => set(name, e.target.value),
  };

  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      {rows
        ? <textarea {...props} rows={rows} />
        : <input {...props} type={type} />}
      <FieldError state={state} name={name} />
    </div>
  );
}

export function StudentProfileForm({
  fields,
  initial,
}: {
  fields: string[];
  initial: {
    fullName: string;
    institution: string;
    fieldOfStudy: string;
    customField: string;
    yearOfStudy: string;
    interests: string;
    bio: string;
  };
}) {
  const [values, setValues] = useState<Values>({
    ...initial,
    fieldOfStudy: initial.customField ? "custom" : initial.fieldOfStudy,
  });
  const [server, action, pending] = useActionState(
    updateStudentProfile,
    initialState
  );
  const [local, setLocal] = useState<ActionState | null>(null);
  const state = local ?? server;

  const set = (name: string, value: string) => {
    setValues(v => ({ ...v, [name]: value }));
    setLocal({ ok: false });
  };

  const options = Array.from(new Set([
    ...fields,
    ...(initial.fieldOfStudy ? [initial.fieldOfStudy] : []),
  ])).filter(v => v && v !== "custom");

  function submit(e: FormEvent<HTMLFormElement>) {
    const parsed = studentProfileSchema.safeParse(values);
    if (!parsed.success) {
      e.preventDefault();
      setLocal({
        ok: false,
        fieldErrors: fieldErrorsFrom(parsed.error),
      });
    } else {
      setLocal(null);
    }
  }

  return (
    <form
      action={action}
      onSubmit={submit}
      className="card max-w-xl"
      noValidate
    >
      <fieldset disabled={pending}>
        <TextField
          name="fullName"
          label="Full name"
          max={60}
          {...{ values, set, state }}
        />
        <TextField
          name="institution"
          label="Institution"
          max={100}
          {...{ values, set, state }}
        />

        <label className="label" htmlFor="fieldOfStudy">
          Field of study
        </label>
        <select
          id="fieldOfStudy"
          name="fieldOfStudy"
          className="input"
          value={values.fieldOfStudy}
          onChange={e => set("fieldOfStudy", e.target.value)}
          aria-invalid={!!state.fieldErrors?.fieldOfStudy}
          aria-describedby={
            state.fieldErrors?.fieldOfStudy
              ? "fieldOfStudy-error"
              : undefined
          }
        >
          <option value="">Select a field</option>
          {options.map(field => (
            <option key={field} value={field}>{field}</option>
          ))}
          <option value="custom">Other (Please specify)</option>
        </select>
        <FieldError state={state} name="fieldOfStudy" />

        {values.fieldOfStudy === "custom" && (
          <TextField
            name="customField"
            label="Specify your field"
            max={100}
            {...{ values, set, state }}
          />
        )}

        <TextField
          name="yearOfStudy"
          label="Year of study"
          max={30}
          {...{ values, set, state }}
        />
        <TextField
          name="interests"
          label="Interests"
          max={200}
          {...{ values, set, state }}
        />
        <TextField
          name="bio"
          label="Short bio (max 500 characters)"
          max={500}
          rows={4}
          {...{ values, set, state }}
        />

        <FormMessage state={state} />
        <SubmitButton
          className="mt-4"
          pending="Saving..."
          isPending={pending}
        >
          Save profile
        </SubmitButton>
      </fieldset>
    </form>
  );
}

export function MentorProfileForm({
  categories,
  initial,
}: {
  categories: Category[];
  initial: {
    fullName: string;
    headline: string;
    jobTitle: string;
    organisation: string;
    education: string;
    yearsExperience: number;
    categoryId: string;
    customCategory: string;
    linkedinUrl: string;
    skills: string;
    bio: string;
    acceptingStudents: boolean;
  };
}) {
  const [values, setValues] = useState<Values>({
    fullName: initial.fullName,
    headline: initial.headline,
    jobTitle: initial.jobTitle,
    organisation: initial.organisation,
    education: initial.education,
    yearsExperience: String(initial.yearsExperience),
    categoryId: initial.categoryId ||
      (initial.customCategory ? "custom" : ""),
    customCategory: initial.customCategory,
    linkedinUrl: initial.linkedinUrl,
    skills: initial.skills,
    bio: initial.bio,
  });
  const [accepting, setAccepting] = useState(initial.acceptingStudents);
  const [server, action, pending] = useActionState(
    updateMentorProfile,
    initialState
  );
  const [local, setLocal] = useState<ActionState | null>(null);
  const state = local ?? server;

  const set = (name: string, value: string) => {
    setValues(v => ({ ...v, [name]: value }));
    setLocal({ ok: false });
  };

  function submit(e: FormEvent<HTMLFormElement>) {
    const parsed = mentorProfileSchema.safeParse({
      ...values,
      skills: parseSkills(values.skills),
      acceptingStudents: accepting,
    });
    if (!parsed.success) {
      e.preventDefault();
      setLocal({
        ok: false,
        fieldErrors: fieldErrorsFrom(parsed.error),
      });
    } else {
      setLocal(null);
    }
  }

  return (
    <form
      action={action}
      onSubmit={submit}
      className="card max-w-xl"
      noValidate
    >
      <fieldset disabled={pending}>
        <TextField
          name="fullName"
          label="Full name"
          max={60}
          {...{ values, set, state }}
        />
        <TextField
          name="headline"
          label="Headline"
          max={120}
          {...{ values, set, state }}
        />
        <TextField
          name="jobTitle"
          label="Current role"
          max={100}
          {...{ values, set, state }}
        />
        <TextField
          name="organisation"
          label="Organisation"
          max={100}
          {...{ values, set, state }}
        />
        <TextField
          name="education"
          label="Education"
          max={150}
          {...{ values, set, state }}
        />
        <TextField
          name="yearsExperience"
          label="Years of experience (0–60)"
          max={2}
          type="number"
          {...{ values, set, state }}
        />
        <TextField
          name="linkedinUrl"
          label="LinkedIn profile URL"
          max={300}
          type="url"
          {...{ values, set, state }}
        />

        <label className="label" htmlFor="categoryId">
          Mentoring field
        </label>
        <select
          id="categoryId"
          name="categoryId"
          className="input"
          value={values.categoryId}
          onChange={e => set("categoryId", e.target.value)}
          aria-invalid={!!state.fieldErrors?.categoryId}
          aria-describedby={
            state.fieldErrors?.categoryId ? "categoryId-error" : undefined
          }
        >
          <option value="">Choose a field</option>
          {values.categoryId &&
            values.categoryId !== "custom" &&
            !categories.some(c => c.id === values.categoryId) && (
              <option value={values.categoryId} disabled>
                Previous category unavailable — choose another
              </option>
            )}
          {categories.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          <option value="custom">Other (Please specify)</option>
        </select>
        <FieldError state={state} name="categoryId" />

        {values.categoryId === "custom" && (
          <TextField
            name="customCategory"
            label="Specify your field"
            max={100}
            {...{ values, set, state }}
          />
        )}

        <TextField
          name="skills"
          label="Skills (comma separated, up to 10)"
          max={420}
          {...{ values, set, state }}
        />
        <TextField
          name="bio"
          label="Bio (max 800 characters)"
          max={800}
          rows={5}
          {...{ values, set, state }}
        />

        <label className="mt-4 flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            name="acceptingStudents"
            checked={accepting}
            className="h-4 w-4"
            onChange={e => {
              setAccepting(e.target.checked);
              setLocal({ ok: false });
            }}
          />
          Accepting new students
        </label>

        <FormMessage state={state} />
        <SubmitButton
          className="mt-4"
          pending="Saving..."
          isPending={pending}
        >
          Save profile
        </SubmitButton>
      </fieldset>
    </form>
  );
}