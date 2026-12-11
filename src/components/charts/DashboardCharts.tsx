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
import { useAppPreferences } from "@/i18n/I18nContext";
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
  const { t } = useAppPreferences();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("shared.charts.collectionTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <ChartEmptyState message={t("shared.charts.collectionEmpty")} />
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
                  name={t("shared.charts.expected")}
                  fill="#94A3B8"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="actualCollectionsPaise"
                  name={t("shared.charts.actualCollected")}
                  fill="#166534"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="outstandingCollectionsPaise"
                  name={t("shared.charts.outstanding")}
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
  const { t } = useAppPreferences();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("shared.charts.cashFlowTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <ChartEmptyState message={t("shared.charts.cashFlowEmpty")} />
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
                  name={t("shared.charts.cashInflows")}
                  stroke="#166534"
                  fill="#DCFCE7"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="cashOutflowsPaise"
                  name={t("shared.charts.cashOutflows")}
                  stroke="#DC2626"
                  fill="#FEE2E2"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="closingCashPaise"
                  name={t("shared.charts.closingCash")}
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
  const { t } = useAppPreferences();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("shared.charts.incomeTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : data.length === 0 ? (
          <ChartEmptyState message={t("shared.charts.incomeEmpty")} />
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
                  name={t("shared.charts.interestIncome")}
                  stroke="#166534"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="borrowingInterestExpensePaise"
                  name={t("shared.charts.borrowingInterest")}
                  stroke="#D97706"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="netProfitOrLossPaise"
                  name={t("shared.charts.netProfitLoss")}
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
  const { t } = useAppPreferences();
  const nonZero = items.filter((i) => i.valuePaise > 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("shared.charts.inflowTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : nonZero.length === 0 ? (
          <ChartEmptyState message={t("shared.charts.inflowEmpty")} />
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
