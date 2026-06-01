import React, { useState, useEffect } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "react-native-keyboard-controller";
import { useColors } from "@/hooks/useColors";
import {
  useGetOrder,
  useGetProducts,
  useUpdateOrder,
  useDeleteOrder,
  getGetOrdersQueryKey,
  getGetOrderQueryKey,
  getGetProductsQueryKey,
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

export default function EditOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const queryClient = useQueryClient();
  const orderId = parseInt(id ?? "0");

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderDate, setOrderDate] = useState("");
  const [status, setStatus] = useState<string>("pending");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<OrderItem[]>([]);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [initialized, setInitialized] = useState(false);

  const { data: order, isLoading } = useGetOrder(orderId, {
    query: { queryKey: getGetOrderQueryKey(orderId) },
  });

  const { data: products = [] } = useGetProducts({
    query: { queryKey: getGetProductsQueryKey() },
  });

  useEffect(() => {
    if (order && !initialized) {
      setCustomerName(order.customerName);
      setCustomerPhone(order.customerPhone ?? "");
      setOrderDate(order.orderDate);
      setStatus(order.status);
      setNotes(order.notes ?? "");
      setItems(
        order.items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          quantity: String(i.quantity),
          unitPrice: String(i.unitPrice),
          costPrice: i.costPrice,
        }))
      );
      setInitialized(true);
    }
  }, [order, initialized]);

  const { mutate: updateOrder, isPending: updating } = useUpdateOrder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetOrdersQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(orderId) });
        router.back();
      },
      onError: (err: unknown) => {
        Alert.alert("Error", (err as Error)?.message ?? "Failed to update order");
      },
    },
  });

  const { mutate: deleteOrder, isPending: deleting } = useDeleteOrder({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetOrdersQueryKey() });
        router.back();
      },
    },
  });

  const addProduct = (product: Product) => {
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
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

  const handleSave = () => {
    if (!customerName.trim()) {
      Alert.alert("Error", "Customer name is required");
      return;
    }
    if (items.length === 0) {
      Alert.alert("Error", "Add at least one product");
      return;
    }

    updateOrder({
      id: orderId,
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

  const handleDelete = () => {
    Alert.alert("Delete Order", "Are you sure you want to delete this order?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteOrder({ id: orderId }),
      },
    ]);
  };

  const filteredProducts = products.filter(
    (p) => !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase())
  );

  const s = styles(colors, insets);

  if (isLoading) {
    return (
      <View style={s.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={s.center}>
        <Text style={{ color: colors.foreground, fontFamily: "Inter_400Regular" }}>Order not found</Text>
      </View>
    );
  }

  return (
    <View style={s.container}>
      <KeyboardAwareScrollViewCompat style={s.scroll} bottomOffset={24} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Order header info */}
        <View style={s.orderInfoCard}>
          <Text style={s.orderNum}>{order.orderNumber}</Text>
          <Text style={s.orderDate}>Created: {order.createdAt?.split("T")[0]}</Text>
        </View>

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

        <Text style={s.label}>Order Date</Text>
        <TextInput
          style={s.input}
          value={orderDate}
          onChangeText={setOrderDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.mutedForeground}
        />

        <Text style={s.label}>Status</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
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
          placeholder="Any notes..."
          placeholderTextColor={colors.mutedForeground}
          multiline
        />

        <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={updating}>
          {updating ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={s.saveBtnText}>Save Changes</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={s.deleteBtn} onPress={handleDelete} disabled={deleting}>
          <Feather name="trash-2" size={16} color={colors.destructive} />
          <Text style={s.deleteBtnText}>Delete Order</Text>
        </TouchableOpacity>

        <View style={{ height: insets.bottom + 40 }} />
      </KeyboardAwareScrollViewCompat>

      {showProductPicker && (
        <View style={s.pickerOverlay}>
          <View style={s.pickerSheet}>
            <View style={s.pickerHeader}>
              <Text style={s.pickerTitle}>Add Product</Text>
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
                placeholder="Search..."
                placeholderTextColor={colors.mutedForeground}
                autoFocus
              />
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {filteredProducts.map((p) => (
                <TouchableOpacity key={p.id} style={s.pickerItem} onPress={() => addProduct(p)}>
                  <View>
                    <Text style={s.pickerItemName}>{p.name}</Text>
                    <Text style={s.pickerItemSub}>₹{p.sellingPrice} / {p.unit}</Text>
                  </View>
                  <Feather name="plus-circle" size={20} color={colors.primary} />
                </TouchableOpacity>
              ))}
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
    center: { flex: 1, alignItems: "center", justifyContent: "center" },
    orderInfoCard: {
      backgroundColor: colors.secondary, borderRadius: colors.radius + 2,
      padding: 12, marginBottom: 14, borderWidth: 1, borderColor: colors.border,
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    },
    orderNum: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.primary },
    orderDate: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    sectionLabel: {
      fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground,
      textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8,
    },
    label: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.foreground, marginBottom: 5, marginTop: 12 },
    input: {
      borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius,
      paddingHorizontal: 12, height: 46, fontSize: 15,
      fontFamily: "Inter_400Regular", color: colors.foreground, backgroundColor: colors.card,
    },
    textarea: { height: 80, paddingTop: 12, textAlignVertical: "top" },
    statusChip: {
      paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
      backgroundColor: colors.muted, marginRight: 6,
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
    itemTotal: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.primary, height: 38, lineHeight: 38 },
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
    saveBtn: {
      backgroundColor: colors.primary, borderRadius: colors.radius,
      height: 52, alignItems: "center", justifyContent: "center", marginTop: 8,
    },
    saveBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.primaryForeground },
    deleteBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
      borderWidth: 1, borderColor: colors.destructive + "40",
      borderRadius: colors.radius, padding: 14, marginTop: 10,
      backgroundColor: colors.destructive + "08",
    },
    deleteBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.destructive },
    pickerOverlay: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end",
    },
    pickerSheet: {
      backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20,
      maxHeight: "70%", paddingBottom: insets.bottom + 16,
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
    pickerSearchInput: { flex: 1, height: 42, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground },
    pickerItem: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 12,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    pickerItemName: { fontSize: 15, fontFamily: "Inter_500Medium", color: colors.foreground },
    pickerItemSub: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
  });
