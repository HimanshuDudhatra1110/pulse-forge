import { TableIcon, TrendingUpIcon } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import type { Range } from "@/api/server-queries";
import type { MetricPoint } from "@/api/server-types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatNumber } from "@/lib/format";

export type MetricKey = Exclude<keyof MetricPoint, "t">;

const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });

// A missing stretch (server off) must show as a gap, not a straight line.
const withGaps = (points: MetricPoint[], bucketSeconds: number) =>
  points.flatMap((point, index) => {
    const next = points[index + 1];
    if (!next || next.t - point.t <= bucketSeconds * 2.5) return [point];
    return [point, { t: point.t + bucketSeconds } as MetricPoint];
  });

export function MetricChart({
  title,
  series,
  points,
  bucketSeconds,
  range,
  format = formatNumber,
  max,
}: {
  title: string;
  series: { key: MetricKey; label: string }[];
  points: MetricPoint[];
  bucketSeconds: number;
  range: Range;
  format?: (value: number) => string;
  max?: number;
}) {
  const [table, setTable] = useState(false);
  const gradient = useId().replaceAll(":", "");
  const data = useMemo(() => withGaps(points, bucketSeconds), [points, bucketSeconds]);
  const config: ChartConfig = Object.fromEntries(
    series.map((s, i) => [s.key, { label: s.label, color: `var(--chart-${i + 1})` }]),
  );

  const from = Date.parse(range.from) / 1000;
  const to = Math.min(Date.parse(range.to) / 1000, Math.ceil(Date.now() / 1000));
  const short = to - from <= 2 * 86_400;
  const tick = (t: number) => (short ? time : day).format(t * 1000);
  const empty = !points.some((p) => series.some((s) => p[s.key] !== null));

  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey="t"
        type="number"
        domain={[from, to]}
        tickFormatter={tick}
        tickLine={false}
        axisLine={false}
        tickCount={6}
        minTickGap={32}
      />
      <YAxis
        width={72}
        domain={[0, max ?? "auto"]}
        tickFormatter={(value: number) => format(value)}
        tickLine={false}
        axisLine={false}
      />
      <ChartTooltip
        itemSorter={(item) => series.findIndex((s) => s.key === item.dataKey)}
        content={
          <ChartTooltipContent
            labelFormatter={(_, payload) =>
              formatDateTime(Number(payload[0]?.payload.t) * 1000)
            }
            formatter={(value, name) => (
              <>
                <span
                  className="size-2.5 shrink-0 rounded-[2px]"
                  style={{ background: `var(--color-${name})` }}
                />
                <span className="text-muted-foreground">
                  {config[String(name)]?.label}
                </span>
                <span className="ml-auto pl-3 font-mono font-medium tabular-nums">
                  {format(Number(value))}
                </span>
              </>
            )}
          />
        }
      />
      {series.length > 1 && (
        <ChartLegend itemSorter={null} content={<ChartLegendContent />} />
      )}
    </>
  );

  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {!empty && (
          <Button
            variant="ghost"
            size="icon"
            className="-my-2 size-8 text-muted-foreground"
            aria-pressed={table}
            aria-label={table ? `Show ${title} as a chart` : `Show ${title} as a table`}
            onClick={() => setTable(!table)}
          >
            {table ? <TrendingUpIcon /> : <TableIcon />}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {empty ? (
          <p className="flex h-52 items-center justify-center text-sm text-muted-foreground">
            No data in this range
          </p>
        ) : table ? (
          <div className="h-52 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  {series.map((s) => (
                    <TableHead key={s.key} className="text-right">
                      {s.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {points.toReversed().map((point) => (
                  <TableRow key={point.t}>
                    <TableCell>{formatDateTime(point.t * 1000)}</TableCell>
                    {series.map((s) => (
                      <TableCell key={s.key} className="text-right tabular-nums">
                        {point[s.key] === null ? "–" : format(point[s.key] as number)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <ChartContainer config={config} className="aspect-auto h-52 w-full">
            {series.length === 1 ? (
              <AreaChart data={data} margin={{ top: 4, right: 8 }}>
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                {axes}
                {series.map((s) => (
                  <Area
                    key={s.key}
                    dataKey={s.key}
                    stroke={`var(--color-${s.key})`}
                    strokeWidth={2}
                    fill={`url(#${gradient})`}
                    dot={data.length < 3}
                    isAnimationActive={false}
                  />
                ))}
              </AreaChart>
            ) : (
              <LineChart data={data} margin={{ top: 4, right: 8 }}>
                {axes}
                {series.map((s) => (
                  <Line
                    key={s.key}
                    dataKey={s.key}
                    stroke={`var(--color-${s.key})`}
                    strokeWidth={2}
                    dot={data.length < 3}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            )}
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
