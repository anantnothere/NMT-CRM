import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { isSupabaseConfigured } from "@/lib/env";

export default function SetupPage() {
  if (isSupabaseConfigured) redirect("/");
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <Logo />
      <h1 className="mt-10 text-2xl font-semibold text-navy">Finish setting up NMT</h1>
      <p className="mt-2 text-slate-600">
        The app is not connected to a Supabase project yet. NMT never falls back to a fake backend — follow these steps:
      </p>
      <ol className="mt-6 list-decimal space-y-3 pl-5 text-sm text-slate-700">
        <li>Create a Supabase project (or run <code className="rounded bg-slate-100 px-1">npx supabase start</code> locally).</li>
        <li>
          Apply the migration in <code className="rounded bg-slate-100 px-1">supabase/migrations/</code> (
          <code className="rounded bg-slate-100 px-1">npx supabase db push</code>).
        </li>
        <li>
          Copy <code className="rounded bg-slate-100 px-1">.env.example</code> to <code className="rounded bg-slate-100 px-1">.env.local</code>{" "}
          and fill in your Supabase URL and keys.
        </li>
        <li>
          Create the admin: <code className="rounded bg-slate-100 px-1">npm run create-admin</code>.
        </li>
        <li>Restart the server. See README.md for details.</li>
      </ol>
    </main>
  );
}
