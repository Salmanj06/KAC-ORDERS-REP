import React, { useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, Alert, Linking,
  TextInput, Platform, ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColors } from "@/hooks/useColors";
import { useGetOrders, getGetOrdersQueryKey } from "@workspace/api-client-react";

const BASE = process.env["EXPO_PUBLIC_DOMAIN"]
  ? `https://${process.env["EXPO_PUBLIC_DOMAIN"]}`
  : "";

function formatDate(d: Date) {
  return d.toISOString().split("T")[0]!;
}

export default function ReportsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const today = new Date();
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

  const [startDate, setStartDate] = useState(formatDate(firstOfMonth));
  const [endDate, setEndDate] = useState(formatDate(today));
  const [downloading, setDownloading] = useState<"pdf" | "excel" | null>(null);

  const { data: orders = [] } = useGetOrders(
    { startDate, endDate },
    { query: { queryKey: getGetOrdersQueryKey({ startDate, endDate }) } }
  );

  const totalRevenue = orders.reduce((s, o) => s + (o.totalAmount ?? 0), 0);
  const totalProfit = orders.reduce((s, o) => s + (o.profit ?? 0), 0);

  const download = async (format: "pdf" | "excel") => {
    const token = await AsyncStorage.getItem("auth_token");
    if (!token) {
      Alert.alert("Error", "Not authenticated");
      return;
    }

    setDownloading(format);
    try {
      const url = `${BASE}/api/reports/download?format=${format}&startDate=${startDate}&endDate=${endDate}&token=${token}`;
      await Linking.openURL(url);
    } catch {
      Alert.alert("Error", "Could not open the report. Make sure the server is running.");
    } finally {
      setDownloading(null);
    }
  };

  const s = styles(colors, insets);

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      {/* Date range */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Date Range</Text>
        <View style={s.dateRow}>
          <View style={s.dateField}>
            <Text style={s.label}>From</Text>
            <TextInput
              style={s.dateInput}
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.mutedForeground}
              keyboardType={Platform.OS === "ios" ? "default" : "default"}
            />
          </View>
          <View style={{ width: 12 }} />
          <View style={s.dateField}>
            <Text style={s.label}>To</Text>
            <TextInput
              style={s.dateInput}
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>
        </View>
      </View>

      {/* Summary */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Summary</Text>
        <View style={s.summaryCard}>
          <View style={s.summaryRow}>
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Orders</Text>
              <Text style={s.summaryValue}>{orders.length}</Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Revenue</Text>
              <Text style={[s.summaryValue, { color: colors.primary }]}>₹{totalRevenue.toFixed(2)}</Text>
            </View>
            <View style={s.summaryDivider} />
            <View style={s.summaryItem}>
              <Text style={s.summaryLabel}>Profit</Text>
              <Text style={[s.summaryValue, { color: totalProfit >= 0 ? colors.success : colors.destructive }]}>
                ₹{totalProfit.toFixed(2)}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Orders list preview */}
      {orders.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Orders in Range ({orders.length})</Text>
          {orders.slice(0, 5).map((o) => (
            <View key={o.id} style={s.orderRow}>
              <View>
                <Text style={s.orderNum}>{o.orderNumber}</Text>
                <Text style={s.orderCustomer}>{o.customerName}</Text>
              </View>
              <Text style={s.orderAmount}>₹{Number(o.totalAmount).toFixed(2)}</Text>
            </View>
          ))}
          {orders.length > 5 && (
            <Text style={s.moreText}>+ {orders.length - 5} more orders</Text>
          )}
        </View>
      )}

      {/* Download buttons */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Download Report</Text>

        <TouchableOpacity
          style={[s.downloadBtn, { backgroundColor: colors.primary }]}
          onPress={() => download("excel")}
          disabled={downloading !== null}
        >
          <Feather
            name={downloading === "excel" ? "loader" : "file-text"}
            size={20}
            color={colors.primaryForeground}
          />
          <View>
            <Text style={s.downloadBtnTitle}>Download Excel</Text>
            <Text style={s.downloadBtnSub}>Detailed spreadsheet with all data</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[s.downloadBtn, { backgroundColor: "#DC2626", marginTop: 12 }]}
          onPress={() => download("pdf")}
          disabled={downloading !== null}
        >
          <Feather
            name={downloading === "pdf" ? "loader" : "file"}
            size={20}
            color="#fff"
          />
          <View>
            <Text style={[s.downloadBtnTitle, { color: "#fff" }]}>Download PDF</Text>
            <Text style={[s.downloadBtnSub, { color: "#fecaca" }]}>Printable report format</Text>
          </View>
        </TouchableOpacity>

        <Text style={s.hint}>
          Reports will open in your browser. The file will download automatically.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingBottom: insets.bottom + 100 },
    section: { marginBottom: 20 },
    sectionTitle: {
      fontSize: 14, fontFamily: "Inter_600SemiBold",
      color: colors.mutedForeground, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5,
    },
    label: { fontSize: 12, fontFamily: "Inter_500Medium", color: colors.foreground, marginBottom: 4 },
    dateRow: { flexDirection: "row" },
    dateField: { flex: 1 },
    dateInput: {
      borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius,
      paddingHorizontal: 12, height: 44, fontSize: 14,
      fontFamily: "Inter_400Regular", color: colors.foreground, backgroundColor: colors.card,
    },
    summaryCard: {
      backgroundColor: colors.card, borderRadius: colors.radius + 2,
      borderWidth: 1, borderColor: colors.border, overflow: "hidden",
    },
    summaryRow: { flexDirection: "row" },
    summaryItem: { flex: 1, alignItems: "center", paddingVertical: 16 },
    summaryDivider: { width: 1, backgroundColor: colors.border },
    summaryLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 4 },
    summaryValue: { fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground },
    orderRow: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      backgroundColor: colors.card, borderRadius: colors.radius, padding: 12,
      marginBottom: 8, borderWidth: 1, borderColor: colors.border,
    },
    orderNum: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.primary },
    orderCustomer: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground, marginTop: 2 },
    orderAmount: { fontSize: 15, fontFamily: "Inter_700Bold", color: colors.foreground },
    moreText: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center", marginTop: 4 },
    downloadBtn: {
      flexDirection: "row", alignItems: "center", gap: 14,
      padding: 16, borderRadius: colors.radius + 2,
    },
    downloadBtnTitle: {
      fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.primaryForeground,
    },
    downloadBtnSub: {
      fontSize: 12, fontFamily: "Inter_400Regular", color: colors.primaryForeground + "cc",
      marginTop: 2,
    },
    hint: {
      fontSize: 12, fontFamily: "Inter_400Regular",
      color: colors.mutedForeground, textAlign: "center", marginTop: 14,
    },
  });
