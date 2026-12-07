"use client";

import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { STATUSES, STATUS_META, type SponsorshipStatus } from "@/lib/status";

/** Status distribution: one horizontal bar per status, named on the axis and value-labelled. */
export function StatusDistributionChart({ counts }: { counts: Record<SponsorshipStatus, number> }) {
  const total = STATUSES.reduce((a, s) => a + (counts[s] ?? 0), 0);
  const data = STATUSES.map((s) => ({
    key: s,
    name: STATUS_META[s].label,
    value: counts[s] ?? 0,
    pct: total ? Math.round(((counts[s] ?? 0) / total) * 100) : 0,
    // "No colour" status is drawn in neutral slate so it stays visible on white.
    fill: s === "not_contacted" ? "#94A3B8" : STATUS_META[s].hex,
  }));
  return (
    <div className="h-64 w-full" role="img" aria-label={`Status distribution: ${data.map((d) => `${d.name} ${d.value}`).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, bottom: 4, left: 4 }} barCategoryGap={10}>
          <XAxis type="number" hide domain={[0, (max: number) => Math.max(1, max)]} />
          <YAxis
            type="category"
            dataKey="name"
            width={112}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#475569", fontSize: 12.5 }}
          />
          <Tooltip
            cursor={{ fill: "rgba(37,99,235,0.05)" }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0]!.payload as (typeof data)[number];
              return (
                <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-pop">
                  <div className="flex items-center gap-1.5 font-semibold text-navy">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.fill }} />
                    {d.name}
                  </div>
                  <div className="mt-0.5 text-slate-600 tabular-nums">
                    {d.value} contacts · {d.pct}%
                  </div>
                </div>
              );
            }}
          />
          <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22} minPointSize={3} isAnimationActive={false} background={{ fill: "#F1F5F9", radius: 4 }}>
            {data.map((d) => (
              <Cell key={d.key} fill={d.fill} />
            ))}
            <LabelList
              dataKey="value"
              position="right"
              formatter={(v) => String(v ?? 0)}
              style={{ fill: "#14213D", fontSize: 12, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Leaderboard bar: sponsorships + positive leads per member (admin analytics). */
export function MemberBarChart({ data }: { data: { name: string; positive: number; sponsored: number }[] }) {
  const rows = data.slice(0, 8);
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 16, right: 8, bottom: 4, left: -16 }} barGap={2} barCategoryGap="28%">
          <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: "#E5EAF3" }} tick={{ fill: "#64748B", fontSize: 12 }} interval={0} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#94A3B8", fontSize: 11 }} />
          <Tooltip
            cursor={{ fill: "rgba(37,99,235,0.05)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-pop">
                  <div className="mb-1 font-semibold text-navy">{label}</div>
                  {payload.map((p) => (
                    <div key={String(p.dataKey)} className="flex items-center gap-1.5 text-slate-600 tabular-nums">
                      <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
                      {p.name}: {String(p.value)}
                    </div>
                  ))}
                </div>
              ) : null
            }
          />
          <Bar dataKey="sponsored" name="Sponsored" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
            <LabelList dataKey="sponsored" position="top" style={{ fill: "#14213D", fontSize: 11, fontWeight: 600 }} />
          </Bar>
          <Bar dataKey="positive" name="Positive leads" fill="#10B981" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
