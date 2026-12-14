import Link from "next/link";
import Form from "next/form";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { sanitizeSearch } from "@/lib/validation";
import { Avatar, Empty, Rating } from "@/components/Shell";
import type { Category, MentorCard } from "@/lib/types";

const PAGE_SIZE = 12; // FR-04.1
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Params = { q?: string; cat?: string; min?: string; max?: string; sort?: string; page?: string };

export default async function Discover({ searchParams }: { searchParams: Promise<Params> }) {
  await requireRole("student");
  const sp = await searchParams;
  const supabase = await createClient();

  const q = sanitizeSearch(sp.q ?? "");
  const cat = sp.cat && UUID.test(sp.cat) ? sp.cat : "";
  const min = sp.min ? Math.max(0, parseInt(sp.min, 10) || 0) : null;
  const max = sp.max ? Math.max(0, parseInt(sp.max, 10) || 0) : null;
  const sort = ["newest", "name", "experience", "rating"].includes(sp.sort ?? "") ? sp.sort! : "newest";
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);

  const rangeError = min !== null && max !== null && min > max ? "Minimum experience cannot be greater than maximum." : null;

  let query = supabase
    .from("mentor_directory")
    .select("*", { count: "exact" });

  if (q) {
    query = query.or(
      `full_name.ilike.%${q}%,headline.ilike.%${q}%,category_name.ilike.%${q}%,skills_text.ilike.%${q}%,custom_category.ilike.%${q}%`
    );
  }

  if (cat) query = query.eq("category_id", cat);
  if (min !== null) query = query.gte("years_experience", min);
  if (max !== null) query = query.lte("years_experience", max);

  query =
    sort === "name"
      ? query.order("full_name")
      : sort === "experience"
        ? query.order("years_experience", { ascending: false })
        : sort === "rating"
          ? query
              .order("avg_rating", {
                ascending: false,
                nullsFirst: false,
              })
              .order("review_count", { ascending: false })
          : query.order("created_at", { ascending: false });

  const [categoryResult, mentorResult] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, is_active")
      .eq("is_active", true)
      .order("name"),
    rangeError
      ? Promise.resolve({ data: null, count: 0, error: null })
      : query.range(
          (page - 1) * PAGE_SIZE,
          page * PAGE_SIZE - 1
        ),
  ]);

  const cats = categoryResult.data;
  const mentors = (mentorResult.data ?? []) as MentorCard[];
  const total = mentorResult.count ?? 0;
  const loadError = Boolean(mentorResult.error);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (cat) u.set("cat", cat);
    if (min !== null) u.set("min", String(min));
    if (max !== null) u.set("max", String(max));
    if (sort !== "newest") u.set("sort", sort);
    if (p > 1) u.set("page", String(p));
    return `/student/discover?${u.toString()}`;
  };

  return (
    <>
      <h1 className="text-3xl font-extrabold">Explore mentors who can guide your journey</h1>
      
      <Form key={JSON.stringify([q, cat, min, max, sort])} action="/student/discover" className="card mt-4 grid gap-3 md:grid-cols-6">
        <div className="md:col-span-2">
          <label className="label mt-0" htmlFor="q">Search</label>
          <input id="q" name="q" defaultValue={q} maxLength={100} className="input" placeholder="Name, skill, role or field" />
        </div>
        <div>
          <label className="label mt-0" htmlFor="cat">Category</label>
          <select id="cat" name="cat" defaultValue={cat} className="input">
            <option value="">All categories</option>
            {((cats ?? []) as Category[]).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label mt-0" htmlFor="min">Min years</label>
          <input id="min" name="min" type="number" min={0} max={60} defaultValue={min ?? ""} className="input" />
        </div>
        <div>
          <label className="label mt-0" htmlFor="max">Max years</label>
          <input id="max" name="max" type="number" min={0} max={60} defaultValue={max ?? ""} className="input" />
        </div>
        <div>
          <label className="label mt-0" htmlFor="sort">Sort by</label>
          <select id="sort" name="sort" defaultValue={sort} className="input">
            <option value="newest">Newest profile</option>
            <option value="name">Name</option>
            <option value="experience">Experience</option>
            <option value="rating">Rating</option>
          </select>
        </div>
        <div className="flex gap-2 md:col-span-6">
          <button className="btn" type="submit">Search</button>
          <Link href="/student/discover" className="btn btn-outline">Clear all filters</Link>
        </div>
      </Form>

      {rangeError && <p className="field-error mt-4" role="alert">{rangeError}</p>}
      
      {loadError && (
        <div className="mt-4">
          <Empty title="Mentors could not be loaded.">Please refresh the page to retry.</Empty>
        </div>
      )}
      
      {!rangeError && !loadError && mentors.length === 0 && (
        <div className="mt-4">
          <Empty title="No mentors found">Try a different keyword or clear the filters.</Empty>
        </div>
      )}

      {!loadError && (
        <>
          <p className="mt-4 text-sm text-muted">{total} mentor{total === 1 ? "" : "s"} found</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mentors.map((m) => (
              <article key={m.id} className="card flex flex-col">
                <div className="flex items-center gap-3">
                  <Avatar name={m.full_name} path={m.avatar_path} />
                  <div>
                    <h2 className="text-lg font-semibold">{m.full_name}</h2>
                    <p className="text-sm text-muted">{[m.headline, m.organisation].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
                
                <p className="mt-3 text-sm text-muted">
                  <b className="text-ink">Field:</b> {m.category_id ? m.category_name : m.custom_category}<br />
                  <b className="text-ink">Experience:</b> {m.years_experience}+ years<br />
                  <b className="text-ink">Rating:</b> <Rating avg={m.avg_rating} count={m.review_count} />
                </p>
                
                <div className="mt-2">
                  {m.skills.slice(0, 4).map((sk) => <span key={sk} className="chip">{sk}</span>)}
                </div>
                
                <Link href={`/student/mentors/${m.id}`} className="btn btn-outline mt-4 w-full">
                  View mentor profile
                </Link>
              </article>
            ))}
          </div>

          {pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              {page > 1 ? <Link href={link(page - 1)} className="btn btn-outline btn-sm">Previous</Link> : <span />}
              <span className="text-sm text-muted">Page {page} of {pages}</span>
              {page < pages ? <Link href={link(page + 1)} className="btn btn-outline btn-sm">Next</Link> : <span />}
            </div>
          )}
        </>
      )}
    </>
  );
}