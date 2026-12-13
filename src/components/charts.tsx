"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const axisStyle = {
  fontSize: 10,
  fill: "var(--muted-2)",
  fontFamily: "var(--font-sans)",
};

function TooltipBox({
  active,
  payload,
  label,
  unit,
}: {
  active?: boolean;
  payload?: { value?: number | string; name?: string; color?: string }[];
  label?: string;
  unit?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line-strong bg-surface px-2.5 py-2 shadow-lg">
      <p className="mb-1 text-[11px] text-muted">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} className="text-xs font-medium text-foreground">
          {entry.name ? <span className="text-muted">{entry.name}: </span> : null}
          {entry.value}
          {unit ? ` ${unit}` : ""}
        </p>
      ))}
    </div>
  );
}

export function TrendChart({
  data,
  unit,
  height = 220,
  color = "var(--accent)",
  name = "Value",
  domain,
}: {
  data: { label: string; value: number }[];
  unit?: string;
  height?: number;
  color?: string;
  name?: string;
  domain?: [number | "auto", number | "auto"];
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis
            tick={axisStyle}
            tickLine={false}
            axisLine={false}
            width={46}
            domain={domain ?? ["auto", "auto"]}
            tickFormatter={(value) => `${value}`}
          />
          <Tooltip content={<TooltipBox unit={unit} />} cursor={{ stroke: "var(--line-strong)" }} />
          <Line
            type="monotone"
            dataKey="value"
            name={name}
            stroke={color}
            strokeWidth={2}
            dot={{ r: 2.5, fill: color, strokeWidth: 0 }}
            activeDot={{ r: 4 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AreaTrendChart({
  data,
  unit,
  height = 200,
  name = "Value",
}: {
  data: { label: string; value: number }[];
  unit?: string;
  height?: number;
  name?: string;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={46} domain={["auto", "auto"]} />
          <Tooltip content={<TooltipBox unit={unit} />} cursor={{ stroke: "var(--line-strong)" }} />
          <Area
            type="monotone"
            dataKey="value"
            name={name}
            stroke="var(--accent)"
            strokeWidth={2}
            fill="url(#areaFill)"
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CompletionBars({
  data,
  height = 180,
}: {
  data: { label: string; value: number; target?: number }[];
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -28, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} />
          <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={40} allowDecimals={false} />
          <Tooltip content={<TooltipBox unit="sessions" />} cursor={{ fill: "var(--surface-2)" }} />
          <Bar dataKey="value" name="Completed" fill="var(--accent)" radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MultiTrendChart({
  data,
  series,
  unit,
  height = 240,
}: {
  data: Record<string, string | number | null>[];
  series: { key: string; label: string; color: string }[];
  unit?: string;
  height?: number;
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={axisStyle} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tick={axisStyle} tickLine={false} axisLine={false} width={46} domain={["auto", "auto"]} />
          <Tooltip content={<TooltipBox unit={unit} />} cursor={{ stroke: "var(--line-strong)" }} />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Sparkline({
  data,
  height = 44,
  color = "var(--accent)",
}: {
  data: { value: number }[];
  height?: number;
  color?: string;
}) {
  if (data.length < 2) return null;
  return (
    <div style={{ height }} className="w-full" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={1.75} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
