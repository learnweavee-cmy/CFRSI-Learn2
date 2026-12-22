import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";
import { ProgressBar } from "@/components/ui";
import { LogoutButton } from "@/components/auth/logout-button";
import { listBookmarks } from "@/lib/bookmarks";

export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ forbidden?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { forbidden } = await searchParams;

  const [profile, enrollments, completedRows] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { name: true, email: true, role: true } }),
    prisma.enrollment.findMany({
      where: { userId: user.id, course: { published: true } },
      orderBy: { createdAt: "desc" },
      include: {
        course: { select: { slug: true, title: true, modules: { select: { lessons: { select: { id: true } } } } } },
      },
    }),
    prisma.lessonProgress.findMany({ where: { userId: user.id, completed: true }, select: { lessonId: true } }),
  ]);
  const completedIds = new Set(completedRows.map((r) => r.lessonId));
  const bookmarks = await listBookmarks(user.id);

  return (
    <div className="space-y-6">
      {forbidden === "1" && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">You do not have permission to open that page.</p>
      )}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Welcome back{profile?.name ? `, ${profile.name}` : ""}</h1>
          <p className="mt-1 text-sm text-slate-500">Role: {profile?.role.replace("_", " ").toLowerCase()} · {profile?.email}</p>
        </div>
        <LogoutButton />
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Enrolled courses</p>
          <p className="mt-2 text-2xl font-bold">{enrollments.filter((e) => e.status === "APPROVED").length}</p>
          {enrollments.some((e) => e.status === "PENDING") && <p className="mt-1 text-xs text-amber-700">{enrollments.filter((e) => e.status === "PENDING").length} waiting for approval</p>}
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Lessons completed</p>
          <p className="mt-2 text-2xl font-bold">{completedIds.size}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Streak and XP</p>
          <p className="mt-2 text-sm text-slate-500">Planned for Phase 7.</p>
        </div>
      </div>

      <section aria-labelledby="my-courses" className="space-y-4">
        <h2 id="my-courses" className="text-lg font-bold">My courses</h2>
        {enrollments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            You have not applied to any course yet. <Link href="/learn" className="font-semibold text-[#176b54]">Browse hello courses</Link> and apply; a teacher or admin approves each request.
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {enrollments.map((e) => {
              const lessonIds = e.course.modules.flatMap((m) => m.lessons.map((l) => l.id));
              const done = lessonIds.filter((id) => completedIds.has(id)).length;
              const percent = lessonIds.length ? Math.round((done / lessonIds.length) * 100) : 0;
              return (
                <li key={e.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <Link href={`/learn/${e.course.slug}`} className="font-semibold hover:text-[#176b54]">{e.course.title}</Link>
                  {e.status === "APPROVED" ? (
                    <>
                      <p className="mt-1 text-xs text-slate-500">{done} of {lessonIds.length} lessons completed ({percent}%)</p>
                      <div className="mt-3"><ProgressBar value={percent} /></div>
                      <div className="mt-3 flex gap-4 text-xs font-semibold text-[#176b54]">
                        <Link href={`/learn/${e.course.slug}`}>Open course</Link>
                        <Link href="/materials">Syllabus and materials</Link>
                      </div>
                    </>
                  ) : e.status === "PENDING" ? (
                    <p className="mt-2 text-xs font-semibold text-amber-700">Waiting for approval. Open the course page to withdraw the request.</p>
                  ) : (
                    <p className="mt-2 text-xs font-semibold text-red-700">Not approved. You can apply again from the course page.</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="my-bookmarks" className="space-y-4">
        <h2 id="my-bookmarks" className="text-lg font-bold">Bookmarks</h2>
        {bookmarks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
            Nothing bookmarked yet. Use the bookmark button on a lesson or a <Link href="/reference" className="font-semibold text-[#176b54]">reference entry</Link>.
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {bookmarks.map((b) => (
              <li key={`${b.itemType}-${b.itemId}`} className="rounded-2xl border border-slate-200 bg-white p-4">
                <Link href={b.href} className="font-semibold hover:text-[#176b54]">{b.title}</Link>
                <p className="mt-1 text-xs text-slate-500">{b.subtitle}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
