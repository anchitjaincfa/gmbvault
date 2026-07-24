"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const chartConfig = {
  reviewCount: { label: "Reviews", color: "var(--chart-2)" },
} satisfies ChartConfig;

export interface ReviewsPoint {
  sequence: number;
  rating: number;
  reviewCount: number;
  takenAt: string;
}

export function ReviewsChart({ data }: { data: ReviewsPoint[] }) {
  return (
    <ChartContainer config={chartConfig} className="min-h-64 w-full">
      <BarChart data={data} margin={{ left: 4, right: 12, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis
          dataKey="sequence"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          tickFormatter={(v) => `#${v}`}
        />
        <YAxis tickLine={false} axisLine={false} tickMargin={8} width={32} allowDecimals={false} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar dataKey="reviewCount" fill="var(--color-reviewCount)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
}
