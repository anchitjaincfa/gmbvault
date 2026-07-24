"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const chartConfig = {
  rating: { label: "Rating", color: "var(--chart-1)" },
} satisfies ChartConfig;

export interface RatingPoint {
  sequence: number;
  rating: number;
  reviewCount: number;
  takenAt: string;
}

export function RatingChart({ data }: { data: RatingPoint[] }) {
  return (
    <ChartContainer config={chartConfig} className="min-h-64 w-full">
      <AreaChart data={data} margin={{ left: 4, right: 12, top: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="ratingFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-rating)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--color-rating)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="sequence"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(v) => `#${v}`}
        />
        <YAxis domain={[0, 5]} tickLine={false} axisLine={false} tickMargin={8} width={28} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Area
          dataKey="rating"
          type="monotone"
          stroke="var(--color-rating)"
          fill="url(#ratingFill)"
          strokeWidth={2}
          dot={false}
        />
      </AreaChart>
    </ChartContainer>
  );
}
