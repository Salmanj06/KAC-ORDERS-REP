import React, { useState } from "react";
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, TextInput, ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import {
  useGetOrders,
  useDeleteOrder,
  getGetOrdersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const STATUS_COLORS: Record<string, string> = {
  pending: "#D97706",
  in_progress: "#3182CE",
  completed: "#38A169",
  cancelled: "#E53E3E",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default function OrdersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);

  const { data: orders = [], isLoading, refetch } = useGetOrders(
    statusFilter ? { status: statusFilter } : {},
    { query: { queryKey: getGetOrdersQueryKey(statusFilter ? { status: statusFilter } : {}) } }
  );

  const { mutate: deleteOrder } = useDeleteOrder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetOrdersQueryKey() });
      },
    },
  });

  const filtered = orders.filter(
    (o) =>
      !search ||
      o.customerName.toLowerCase().includes(search.toLowerCase()) ||
      o.orderNumber.toLowerCase().includes(search.toLowerCase())
  );

  const s = styles(colors, insets);

  return (
    <View style={s.container}>
      {/* Search */}
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search orders..."
            placeholderTextColor={colors.mutedForeground}
          />
        </View>
        <TouchableOpacity style={s.addBtn} onPress={() => router.push("/order/new")}>
          <Feather name="plus" size={22} color={colors.primaryForeground} />
        </TouchableOpacity>
      </View>

      {/* Filter chips */}
      <View style={s.filterRow}>
        {[undefined, "pending", "in_progress", "completed", "cancelled"].map((st) => (
          <TouchableOpacity
            key={st ?? "all"}
            style={[s.chip, statusFilter === st && s.chipActive]}
            onPress={() => setStatusFilter(st)}
          >
            <Text style={[s.chipText, statusFilter === st && s.chipTextActive]}>
              {st ? STATUS_LABELS[st] : "All"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.center}>
          <Feather name="inbox" size={48} color={colors.mutedForeground} />
          <Text style={s.emptyText}>No orders found</Text>
          <Text style={s.emptySubtext}>Tap + to create your first order</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={refetch} tintColor={colors.primary} />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={s.card}
              onPress={() => router.push(`/order/${item.id}`)}
              activeOpacity={0.7}
            >
              <View style={s.cardHeader}>
                <View>
                  <Text style={s.orderNum}>{item.orderNumber}</Text>
                  <Text style={s.customer}>{item.customerName}</Text>
                </View>
                <View style={[s.badge, { backgroundColor: STATUS_COLORS[item.status] + "20" }]}>
                  <Text style={[s.badgeText, { color: STATUS_COLORS[item.status] }]}>
                    {STATUS_LABELS[item.status]}
                  </Text>
                </View>
              </View>

              <View style={s.cardFooter}>
                <View style={s.metaRow}>
                  <Feather name="calendar" size={12} color={colors.mutedForeground} />
                  <Text style={s.metaText}>{item.orderDate}</Text>
                </View>
                <View style={s.amountRow}>
                  <Text style={s.amount}>₹{Number(item.totalAmount).toFixed(2)}</Text>
                  <Text style={[s.profit, { color: item.profit >= 0 ? colors.success : colors.destructive }]}>
                    {item.profit >= 0 ? "+" : ""}₹{Number(item.profit).toFixed(2)} profit
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    searchRow: {
      flexDirection: "row",
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 8,
    },
    searchBox: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      paddingHorizontal: 12,
      gap: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: {
      flex: 1,
      height: 42,
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
    },
    addBtn: {
      backgroundColor: colors.primary,
      width: 42,
      height: 42,
      borderRadius: colors.radius,
      alignItems: "center",
      justifyContent: "center",
    },
    filterRow: {
      flexDirection: "row",
      paddingHorizontal: 16,
      paddingBottom: 8,
      gap: 6,
      flexWrap: "wrap",
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 20,
      backgroundColor: colors.muted,
    },
    chipActive: { backgroundColor: colors.primary },
    chipText: {
      fontSize: 12,
      fontFamily: "Inter_500Medium",
      color: colors.mutedForeground,
    },
    chipTextActive: { color: colors.primaryForeground },
    list: { paddingHorizontal: 16, paddingBottom: insets.bottom + 100 },
    card: {
      backgroundColor: colors.card,
      borderRadius: colors.radius + 2,
      padding: 16,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 10,
    },
    orderNum: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.primary,
    },
    customer: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginTop: 2,
    },
    badge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    badgeText: { fontSize: 11, fontFamily: "Inter_500Medium" },
    cardFooter: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    metaText: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
    amountRow: { alignItems: "flex-end" },
    amount: {
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    profit: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 1 },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
    emptyText: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    emptySubtext: {
      fontSize: 13,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
  });
