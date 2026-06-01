import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "react-native-keyboard-controller";
import { useColors } from "@/hooks/useColors";
import {
  useGetProducts,
  useCreateOrder,
  getGetProductsQueryKey,
  getGetOrdersQueryKey,
  type Product,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface OrderItem {
  productId: number;
  productName: string;
  quantity: string;
  unitPrice: string;
  costPrice: number;
}

const STATUSES = ["pending", "in_progress", "completed", "cancelled"] as const;
const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export default function NewOrderScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderDate, setOrderDate] = useState(new Date().toISOString().split("T")[0]!);
  const [status, setStatus] = useState<string>("pending");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<OrderItem[]>([]);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  const { data: products = [] } = useGetProducts({
    query: { queryKey: getGetProductsQueryKey() },
  });

  const { mutate: createOrder, isPending } = useCreateOrder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetOrdersQueryKey() });
        router.back();
      },
      onError: (err: unknown) => {
        Alert.alert("Error", (err as Error)?.message ?? "Failed to create order");
      },
    },
  });

  const addProduct = (product: Product) => {
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
      Alert.alert("Already Added", "This product is already in the order. Update the quantity instead.");
      setShowProductPicker(false);
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        productId: product.id,
        productName: product.name,
        quantity: "1",
        unitPrice: String(product.sellingPrice),
        costPrice: product.costPrice,
      },
    ]);
    setShowProductPicker(false);
    setProductSearch("");
  };

  const removeItem = (productId: number) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const updateItem = (productId: number, field: "quantity" | "unitPrice", value: string) => {
    setItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, [field]: value } : i))
    );
  };

  const totalAmount = items.reduce((s, i) => s + (parseFloat(i.quantity) || 0) * (parseFloat(i.unitPrice) || 0), 0);
  const totalCost = items.reduce((s, i) => s + (parseFloat(i.quantity) || 0) * i.costPrice, 0);
  const profit = totalAmount - totalCost;

  const handleSubmit = () => {
    if (!customerName.trim()) {
      Alert.alert("Error", "Customer name is required");
      return;
    }
    if (items.length === 0) {
      Alert.alert("Error", "Add at least one product");
      return;
    }
    for (const item of items) {
      if (!parseFloat(item.quantity) || !parseFloat(item.unitPrice)) {
        Alert.alert("Error", `Invalid quantity or price for ${item.productName}`);
        return;
      }
    }

    createOrder({
      data: {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        orderDate,
        status,
        notes: notes.trim(),
        items: items.map((i) => ({
          productId: i.productId,
          quantity: parseFloat(i.quantity),
          unitPrice: parseFloat(i.unitPrice),
        })),
      },
    });
  };

  const filteredProducts = products.filter(
    (p) => !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase())
  );

  const s = styles(colors, insets);

  return (
    <View style={s.container}>
      <KeyboardAwareScrollViewCompat style={s.scroll} bottomOffset={24} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Customer Info */}
        <Text style={s.sectionLabel}>Customer Details</Text>

        <Text style={s.label}>Customer Name *</Text>
        <TextInput
          style={s.input}
          value={customerName}
          onChangeText={setCustomerName}
          placeholder="Full name"
          placeholderTextColor={colors.mutedForeground}
        />

        <Text style={s.label}>Phone Number</Text>
        <TextInput
          style={s.input}
          value={customerPhone}
          onChangeText={setCustomerPhone}
          placeholder="Optional"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="phone-pad"
        />

        <View style={s.rowFields}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Order Date *</Text>
            <TextInput
              style={s.input}
              value={orderDate}
              onChangeText={setOrderDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>
          <View style={{ width: 12 }} />
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Status</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 0 }}>
              {STATUSES.map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[s.statusChip, status === st && s.statusChipActive]}
                  onPress={() => setStatus(st)}
                >
                  <Text style={[s.statusChipText, status === st && s.statusChipTextActive]}>
                    {STATUS_LABELS[st]}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        {/* Products */}
        <Text style={[s.sectionLabel, { marginTop: 16 }]}>Products</Text>

        {items.map((item) => (
          <View key={item.productId} style={s.itemCard}>
            <View style={s.itemHeader}>
              <Text style={s.itemName} numberOfLines={1}>{item.productName}</Text>
              <TouchableOpacity onPress={() => removeItem(item.productId)}>
                <Feather name="x" size={18} color={colors.destructive} />
              </TouchableOpacity>
            </View>
            <View style={s.itemFields}>
              <View style={{ flex: 1 }}>
                <Text style={s.miniLabel}>Qty</Text>
                <TextInput
                  style={s.miniInput}
                  value={item.quantity}
                  onChangeText={(v) => updateItem(item.productId, "quantity", v)}
                  keyboardType="decimal-pad"
                  placeholder="1"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
              <View style={{ width: 10 }} />
              <View style={{ flex: 1.5 }}>
                <Text style={s.miniLabel}>Unit Price (₹)</Text>
                <TextInput
                  style={s.miniInput}
                  value={item.unitPrice}
                  onChangeText={(v) => updateItem(item.productId, "unitPrice", v)}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>
              <View style={{ width: 10 }} />
              <View style={{ flex: 1.2 }}>
                <Text style={s.miniLabel}>Total</Text>
                <Text style={s.itemTotal}>
                  ₹{((parseFloat(item.quantity) || 0) * (parseFloat(item.unitPrice) || 0)).toFixed(2)}
                </Text>
              </View>
            </View>
          </View>
        ))}

        <TouchableOpacity style={s.addProductBtn} onPress={() => setShowProductPicker(true)}>
          <Feather name="plus" size={16} color={colors.primary} />
          <Text style={s.addProductText}>Add Product</Text>
        </TouchableOpacity>

        {/* Totals */}
        {items.length > 0 && (
          <View style={s.totalsCard}>
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Revenue</Text>
              <Text style={s.totalValue}>₹{totalAmount.toFixed(2)}</Text>
            </View>
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>Cost</Text>
              <Text style={s.totalValue}>₹{totalCost.toFixed(2)}</Text>
            </View>
            <View style={[s.totalRow, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }]}>
              <Text style={[s.totalLabel, { fontFamily: "Inter_600SemiBold", color: colors.foreground }]}>Profit</Text>
              <Text style={[s.totalValue, { color: profit >= 0 ? colors.success : colors.destructive, fontFamily: "Inter_700Bold" }]}>
                ₹{profit.toFixed(2)}
              </Text>
            </View>
          </View>
        )}

        <Text style={s.label}>Notes</Text>
        <TextInput
          style={[s.input, s.textarea]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Any additional notes..."
          placeholderTextColor={colors.mutedForeground}
          multiline
        />

        <TouchableOpacity style={s.submitBtn} onPress={handleSubmit} disabled={isPending}>
          {isPending ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={s.submitBtnText}>Create Order</Text>
          )}
        </TouchableOpacity>

        <View style={{ height: insets.bottom + 40 }} />
      </KeyboardAwareScrollViewCompat>

      {/* Product picker modal */}
      {showProductPicker && (
        <View style={s.pickerOverlay}>
          <View style={s.pickerSheet}>
            <View style={s.pickerHeader}>
              <Text style={s.pickerTitle}>Select Product</Text>
              <TouchableOpacity onPress={() => { setShowProductPicker(false); setProductSearch(""); }}>
                <Feather name="x" size={24} color={colors.foreground} />
              </TouchableOpacity>
            </View>
            <View style={s.pickerSearch}>
              <Feather name="search" size={16} color={colors.mutedForeground} />
              <TextInput
                style={s.pickerSearchInput}
                value={productSearch}
                onChangeText={setProductSearch}
                placeholder="Search products..."
                placeholderTextColor={colors.mutedForeground}
                autoFocus
              />
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {filteredProducts.length === 0 ? (
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_400Regular" }}>
                    No products found. Add products first.
                  </Text>
                </View>
              ) : (
                filteredProducts.map((p) => (
                  <TouchableOpacity key={p.id} style={s.pickerItem} onPress={() => addProduct(p)}>
                    <View>
                      <Text style={s.pickerItemName}>{p.name}</Text>
                      <Text style={s.pickerItemSub}>Cost: ₹{p.costPrice} · Selling: ₹{p.sellingPrice} · {p.unit}</Text>
                    </View>
                    <Feather name="plus-circle" size={20} color={colors.primary} />
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { flex: 1, padding: 16 },
    sectionLabel: {
      fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground,
      textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 10, marginTop: 4,
    },
    label: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.foreground, marginBottom: 5, marginTop: 12 },
    input: {
      borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius,
      paddingHorizontal: 12, height: 46, fontSize: 15,
      fontFamily: "Inter_400Regular", color: colors.foreground, backgroundColor: colors.card,
    },
    textarea: { height: 80, paddingTop: 12, textAlignVertical: "top" },
    rowFields: { flexDirection: "row", marginTop: 4 },
    statusChip: {
      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
      backgroundColor: colors.muted, marginRight: 6, marginTop: 8,
    },
    statusChipActive: { backgroundColor: colors.primary },
    statusChipText: { fontSize: 11, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    statusChipTextActive: { color: colors.primaryForeground },
    itemCard: {
      backgroundColor: colors.card, borderRadius: colors.radius + 2,
      padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border,
    },
    itemHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8,
    },
    itemName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, flex: 1, marginRight: 8 },
    itemFields: { flexDirection: "row", alignItems: "flex-end" },
    miniLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 4 },
    miniInput: {
      borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius,
      paddingHorizontal: 8, height: 38, fontSize: 14,
      fontFamily: "Inter_400Regular", color: colors.foreground, backgroundColor: colors.background,
    },
    itemTotal: {
      fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.primary,
      height: 38, lineHeight: 38,
    },
    addProductBtn: {
      flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center",
      borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.primary,
      borderRadius: colors.radius + 2, padding: 12, marginBottom: 12,
    },
    addProductText: { fontSize: 14, fontFamily: "Inter_500Medium", color: colors.primary },
    totalsCard: {
      backgroundColor: colors.secondary, borderRadius: colors.radius + 2,
      padding: 14, marginBottom: 12, borderWidth: 1, borderColor: colors.border,
    },
    totalRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
    totalLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    totalValue: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    submitBtn: {
      backgroundColor: colors.primary, borderRadius: colors.radius,
      height: 52, alignItems: "center", justifyContent: "center", marginTop: 8,
    },
    submitBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.primaryForeground },
    pickerOverlay: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end",
    },
    pickerSheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 20, borderTopRightRadius: 20,
      maxHeight: "75%",
      paddingBottom: insets.bottom + 16,
    },
    pickerHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    pickerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    pickerSearch: {
      flexDirection: "row", alignItems: "center", gap: 8,
      margin: 12, paddingHorizontal: 12, borderRadius: colors.radius,
      backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border,
    },
    pickerSearchInput: {
      flex: 1, height: 42, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground,
    },
    pickerItem: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 12,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    pickerItemName: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.foreground },
    pickerItemSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
  });
