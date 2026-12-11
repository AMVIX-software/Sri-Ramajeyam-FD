"use client";

import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, Skeleton } from "@/components/ui/primitives";
import { formatPaiseToINR } from "@/lib/format";
import type {
  CashFlowTrendPoint,
  CollectionTrendPoint,
  IncomeExpenseTrendPoint,
} from "@/types/backend";

const PIE_COLORS = ["#166534", "#C9A227", "#2563EB", "#DC2626", "#64748B"];

function ChartEmptyState({ message }: { message: string }) {
  return (
    <div className="h-64 flex items-center justify-center rounded-xl border border-dashed border-[var(--border-soft)] text-xs text-[var(--text-secondary)] px-4 text-center">
      {message}
    </div>
  );
}

export function CollectionTrendsChart({
  data,
  loading = false,
}: {
  data: CollectionTrendPoint[];
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Collection Trends (Expected vs Actual vs Outstanding)</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <ChartEmptyState message="No collection trend records for the selected period." />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis
                  fontSize={11}
                  tickFormatter={(v: number) => `₹${Math.round(v / 100).toLocaleString("en-IN")}`}
                />
                <Tooltip formatter={(val: number) => formatPaiseToINR(val)} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  dataKey="expectedCollectionsPaise"
                  name="Expected"
                  fill="#94A3B8"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="actualCollectionsPaise"
                  name="Actual Collected"
                  fill="#166534"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="outstandingCollectionsPaise"
                  name="Outstanding"
                  fill="#D97706"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CashFlowTrendsChart({
  data,
  loading = false,
}: {
  data: CashFlowTrendPoint[];
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cash Flow Trends (Inflows, Outflows & Closing Cash)</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <ChartEmptyState message="No cash movement entries in the selected period." />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis
                  fontSize={11}
                  tickFormatter={(v: number) => `₹${Math.round(v / 100).toLocaleString("en-IN")}`}
                />
                <Tooltip formatter={(val: number) => formatPaiseToINR(val)} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area
                  type="monotone"
                  dataKey="cashInflowsPaise"
                  name="Cash Inflows"
                  stroke="#166534"
                  fill="#DCFCE7"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="cashOutflowsPaise"
                  name="Cash Outflows"
                  stroke="#DC2626"
                  fill="#FEE2E2"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="closingCashPaise"
                  name="Closing Cash"
                  stroke="#C9A227"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function IncomeExpenseTrendsChart({
  data,
  loading = false,
}: {
  data: IncomeExpenseTrendPoint[];
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recognized Income, Expenses & Management P&L</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <ChartEmptyState message="No recognized income or expense data for this period." />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis
                  fontSize={11}
                  tickFormatter={(v: number) => `₹${Math.round(v / 100).toLocaleString("en-IN")}`}
                />
                <Tooltip formatter={(val: number) => formatPaiseToINR(val)} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="recognizedInterestIncomePaise"
                  name="Interest Income"
                  stroke="#166534"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="borrowingInterestExpensePaise"
                  name="Borrowing Interest"
                  stroke="#D97706"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="netProfitOrLossPaise"
                  name="Net Profit / Loss"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function InflowCompositionPieChart({
  items,
  loading = false,
}: {
  items: Array<{ name: string; valuePaise: number }>;
  loading?: boolean;
}) {
  const nonZero = items.filter((i) => i.valuePaise > 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cash Inflow Composition</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : nonZero.length === 0 ? (
          <ChartEmptyState message="No cash inflows recorded in selected period." />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZero}
                  dataKey="valuePaise"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {nonZero.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => formatPaiseToINR(val)} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
