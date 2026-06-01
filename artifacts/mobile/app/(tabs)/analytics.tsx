import React, { useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import {
  useGetRevenueAnalytics,
  getGetRevenueAnalyticsQueryKey,
} from "@workspace/api-client-react";

const PERIODS = [
  { key: "week", label: "7 Days" },
  { key: "month", label: "30 Days" },
  { key: "quarter", label: "Quarter" },
  { key: "year", label: "Year" },
  { key: "all", label: "All Time" },
] as const;

type Period = (typeof PERIODS)[number]["key"];

function StatCard({
  label,
  value,
  icon,
  color,
  colors,
}: {
  label: string;
  value: string;
  icon: string;
  color: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.card, borderRadius: colors.radius + 2, padding: 14, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: color + "20", alignItems: "center", justifyContent: "center" }}>
          <Feather name={icon as never} size={14} color={color} />
        </View>
        <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>{label}</Text>
      </View>
      <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground }}>{value}</Text>
    </View>
  );
}

function SimpleBar({
  value,
  max,
  color,
  label,
  height = 120,
}: {
  value: number;
  max: number;
  color: string;
  label: string;
  height?: number;
}) {
  const pct = max > 0 ? (value / max) * height : 0;
  return (
    <View style={{ alignItems: "center", flex: 1 }}>
      <View style={{ height, justifyContent: "flex-end" }}>
        <View style={{ width: 20, height: Math.max(pct, 2), backgroundColor: color, borderRadius: 4 }} />
      </View>
      <Text
        style={{ fontSize: 9, fontFamily: "Inter_400Regular", color: "#666", marginTop: 4, textAlign: "center" }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

export default function AnalyticsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [period, setPeriod] = useState<Period>("month");

  const { data, isLoading, refetch } = useGetRevenueAnalytics(
    { period },
    { query: { queryKey: getGetRevenueAnalyticsQueryKey({ period }) } }
  );

  const s = styles(colors, insets);

  const fmt = (n: number) => `₹${n?.toFixed(2) ?? "0.00"}`;

  return (
    <View style={s.container}>
      {/* Period filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.periodScroll}
        contentContainerStyle={s.periodContent}
      >
        {PERIODS.map((p) => (
          <TouchableOpacity
            key={p.key}
            style={[s.periodChip, period === p.key && s.periodChipActive]}
            onPress={() => setPeriod(p.key)}
          >
            <Text style={[s.periodText, period === p.key && s.periodTextActive]}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {isLoading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
        >
          {/* Stat cards */}
          <View style={s.statRow}>
            <StatCard label="Revenue" value={fmt(data?.totalRevenue ?? 0)} icon="trending-up" color={colors.primary} colors={colors} />
            <View style={{ width: 10 }} />
            <StatCard label="Profit" value={fmt(data?.totalProfit ?? 0)} icon="dollar-sign" color={colors.success} colors={colors} />
          </View>
          <View style={[s.statRow, { marginTop: 10 }]}>
            <StatCard label="Total Cost" value={fmt(data?.totalCost ?? 0)} icon="package" color={colors.warning} colors={colors} />
            <View style={{ width: 10 }} />
            <StatCard label="Margin" value={`${data?.profitMargin?.toFixed(1) ?? 0}%`} icon="percent" color={colors.info} colors={colors} />
          </View>

          {/* Orders summary */}
          <View style={[s.card, { flexDirection: "row", justifyContent: "space-around", marginTop: 14 }]}>
            <View style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: colors.foreground }}>
                {data?.totalOrders ?? 0}
              </Text>
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                Total Orders
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: colors.border }} />
            <View style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: colors.success }}>
                {data?.completedOrders ?? 0}
              </Text>
              <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
                Completed
              </Text>
            </View>
          </View>

          {/* Revenue chart */}
          {data?.periodData && data.periodData.length > 0 && (
            <View style={[s.card, { marginTop: 14 }]}>
              <Text style={s.sectionTitle}>Revenue Trend</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: "row", alignItems: "flex-end", paddingTop: 10, minWidth: data.periodData.length * 40 }}>
                  {data.periodData.map((p, i) => {
                    const maxRev = Math.max(...data.periodData.map((d) => d.revenue));
                    return (
                      <View key={i} style={{ flex: 1, minWidth: 36, alignItems: "center", gap: 2 }}>
                        <SimpleBar value={p.revenue} max={maxRev} color={colors.primary} label={p.label?.slice(-5) ?? ""} />
                        <Text style={{ fontSize: 9, color: colors.mutedForeground, marginTop: 2 }}>
                          {p.revenue > 0 ? `₹${Math.round(p.revenue)}` : ""}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          )}

          {/* Top products */}
          {data?.topProducts && data.topProducts.length > 0 && (
            <View style={[s.card, { marginTop: 14 }]}>
              <Text style={s.sectionTitle}>Top Products</Text>
              {data.topProducts.slice(0, 5).map((p, i) => {
                const maxRev = Math.max(...data.topProducts.map((pp) => pp.revenue));
                const barPct = maxRev > 0 ? (p.revenue / maxRev) * 100 : 0;
                return (
                  <View key={i} style={{ marginTop: 12 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 4 }}>
                      <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: colors.foreground }} numberOfLines={1}>
                        {i + 1}. {p.productName}
                      </Text>
                      <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.primary }}>
                        {fmt(p.revenue)}
                      </Text>
                    </View>
                    <View style={{ height: 6, backgroundColor: colors.muted, borderRadius: 3 }}>
                      <View
                        style={{ height: 6, width: `${barPct}%`, backgroundColor: colors.primary, borderRadius: 3 }}
                      />
                    </View>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 }}>
                      Profit: {fmt(p.profit)} · Qty: {p.quantitySold}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    periodScroll: { maxHeight: 52 },
    periodContent: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, flexDirection: "row" },
    periodChip: {
      paddingHorizontal: 16, paddingVertical: 6,
      borderRadius: 20, backgroundColor: colors.muted,
    },
    periodChipActive: { backgroundColor: colors.primary },
    periodText: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    periodTextActive: { color: colors.primaryForeground },
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    content: { padding: 16, paddingBottom: insets.bottom + 100 },
    statRow: { flexDirection: "row" },
    card: {
      backgroundColor: colors.card, borderRadius: colors.radius + 2,
      padding: 16, borderWidth: 1, borderColor: colors.border,
    },
    sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 4 },
  });
