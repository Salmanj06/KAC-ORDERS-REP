import React, { useState } from "react";
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  TextInput, Modal, Alert, ActivityIndicator, ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "react-native-keyboard-controller";
import { useColors } from "@/hooks/useColors";
import {
  useGetProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  getGetProductsQueryKey,
  type Product,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

const UNITS = ["piece", "kg", "gram", "meter", "yard", "set", "pair", "dozen", "box", "litre"];

interface FormState {
  name: string;
  description: string;
  costPrice: string;
  sellingPrice: string;
  unit: string;
}

const emptyForm: FormState = {
  name: "",
  description: "",
  costPrice: "",
  sellingPrice: "",
  unit: "piece",
};

export default function ProductsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [modalVisible, setModalVisible] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  const { data: products = [], isLoading } = useGetProducts({
    query: { queryKey: getGetProductsQueryKey() },
  });

  const { mutate: createProduct, isPending: creating } = useCreateProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProductsQueryKey() });
        closeModal();
      },
      onError: (err: unknown) => {
        Alert.alert("Error", (err as Error)?.message ?? "Failed to create product");
      },
    },
  });

  const { mutate: updateProduct, isPending: updating } = useUpdateProduct({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetProductsQueryKey() });
        closeModal();
      },
      onError: (err: unknown) => {
        Alert.alert("Error", (err as Error)?.message ?? "Failed to update product");
      },
    },
  });

  const { mutate: deleteProduct } = useDeleteProduct({
    mutation: {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetProductsQueryKey() }),
      onError: (err: unknown) => {
        Alert.alert("Error", (err as Error)?.message ?? "Cannot delete — product may be used in orders");
      },
    },
  });

  const openCreate = () => {
    setEditProduct(null);
    setForm(emptyForm);
    setModalVisible(true);
  };

  const openEdit = (p: Product) => {
    setEditProduct(p);
    setForm({
      name: p.name,
      description: p.description ?? "",
      costPrice: String(p.costPrice),
      sellingPrice: String(p.sellingPrice),
      unit: p.unit,
    });
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditProduct(null);
    setForm(emptyForm);
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      Alert.alert("Error", "Product name is required");
      return;
    }
    const costPrice = parseFloat(form.costPrice);
    const sellingPrice = parseFloat(form.sellingPrice);
    if (isNaN(costPrice) || isNaN(sellingPrice)) {
      Alert.alert("Error", "Enter valid prices");
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      costPrice,
      sellingPrice,
      unit: form.unit,
    };

    if (editProduct) {
      updateProduct({ id: editProduct.id, data: payload });
    } else {
      createProduct({ data: payload });
    }
  };

  const handleDelete = (p: Product) => {
    Alert.alert("Delete Product", `Delete "${p.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => deleteProduct({ id: p.id }),
      },
    ]);
  };

  const filtered = products.filter(
    (p) => !search || p.name.toLowerCase().includes(search.toLowerCase())
  );

  const margin = (p: Product) => {
    if (p.sellingPrice === 0) return 0;
    return Math.round(((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100);
  };

  const s = styles(colors, insets);

  return (
    <View style={s.container}>
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search products..."
            placeholderTextColor={colors.mutedForeground}
          />
        </View>
        <TouchableOpacity style={s.addBtn} onPress={openCreate}>
          <Feather name="plus" size={22} color={colors.primaryForeground} />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.center}>
          <Feather name="tag" size={48} color={colors.mutedForeground} />
          <Text style={s.emptyText}>No products yet</Text>
          <Text style={s.emptySubtext}>Add products to use in orders</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={s.cardTop}>
                <View style={s.cardInfo}>
                  <Text style={s.productName}>{item.name}</Text>
                  {item.description ? (
                    <Text style={s.description} numberOfLines={1}>{item.description}</Text>
                  ) : null}
                  <Text style={s.unit}>Unit: {item.unit}</Text>
                </View>
                <View style={s.actions}>
                  <TouchableOpacity onPress={() => openEdit(item)} style={s.actionBtn}>
                    <Feather name="edit-2" size={16} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(item)} style={s.actionBtn}>
                    <Feather name="trash-2" size={16} color={colors.destructive} />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={s.priceRow}>
                <View style={s.priceBox}>
                  <Text style={s.priceLabel}>Cost</Text>
                  <Text style={s.priceValue}>₹{item.costPrice.toFixed(2)}</Text>
                </View>
                <View style={s.priceDivider} />
                <View style={s.priceBox}>
                  <Text style={s.priceLabel}>Selling</Text>
                  <Text style={[s.priceValue, { color: colors.primary }]}>
                    ₹{item.sellingPrice.toFixed(2)}
                  </Text>
                </View>
                <View style={s.priceDivider} />
                <View style={s.priceBox}>
                  <Text style={s.priceLabel}>Margin</Text>
                  <Text
                    style={[
                      s.priceValue,
                      { color: margin(item) >= 0 ? colors.success : colors.destructive },
                    ]}
                  >
                    {margin(item)}%
                  </Text>
                </View>
              </View>
            </View>
          )}
        />
      )}

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={s.modal}>
          <View style={s.modalHeader}>
            <Text style={s.modalTitle}>{editProduct ? "Edit Product" : "Add Product"}</Text>
            <TouchableOpacity onPress={closeModal}>
              <Feather name="x" size={24} color={colors.foreground} />
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollViewCompat style={s.modalBody} bottomOffset={24} keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Product Name *</Text>
            <TextInput
              style={s.input}
              value={form.name}
              onChangeText={(v) => setForm({ ...form, name: v })}
              placeholder="e.g. Handmade Earrings"
              placeholderTextColor={colors.mutedForeground}
            />

            <Text style={s.label}>Description</Text>
            <TextInput
              style={[s.input, s.textarea]}
              value={form.description}
              onChangeText={(v) => setForm({ ...form, description: v })}
              placeholder="Optional description"
              placeholderTextColor={colors.mutedForeground}
              multiline
            />

            <View style={s.priceInputRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Cost Price (₹) *</Text>
                <TextInput
                  style={s.input}
                  value={form.costPrice}
                  onChangeText={(v) => setForm({ ...form, costPrice: v })}
                  placeholder="0.00"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ width: 12 }} />
              <View style={{ flex: 1 }}>
                <Text style={s.label}>Selling Price (₹) *</Text>
                <TextInput
                  style={s.input}
                  value={form.sellingPrice}
                  onChangeText={(v) => setForm({ ...form, sellingPrice: v })}
                  placeholder="0.00"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <Text style={s.label}>Unit</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.unitScroll}>
              {UNITS.map((u) => (
                <TouchableOpacity
                  key={u}
                  style={[s.unitChip, form.unit === u && s.unitChipActive]}
                  onPress={() => setForm({ ...form, unit: u })}
                >
                  <Text style={[s.unitChipText, form.unit === u && s.unitChipTextActive]}>{u}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={s.saveBtn}
              onPress={handleSave}
              disabled={creating || updating}
            >
              {creating || updating ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <Text style={s.saveBtnText}>{editProduct ? "Save Changes" : "Add Product"}</Text>
              )}
            </TouchableOpacity>
          </KeyboardAwareScrollViewCompat>
        </View>
      </Modal>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    searchRow: {
      flexDirection: "row", gap: 10,
      paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8,
    },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center",
      backgroundColor: colors.card, borderRadius: colors.radius,
      paddingHorizontal: 12, gap: 8, borderWidth: 1, borderColor: colors.border,
    },
    searchInput: {
      flex: 1, height: 42, fontSize: 14,
      fontFamily: "Inter_400Regular", color: colors.foreground,
    },
    addBtn: {
      backgroundColor: colors.primary, width: 42, height: 42,
      borderRadius: colors.radius, alignItems: "center", justifyContent: "center",
    },
    list: { paddingHorizontal: 16, paddingBottom: insets.bottom + 100 },
    card: {
      backgroundColor: colors.card, borderRadius: colors.radius + 2,
      padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border,
    },
    cardTop: { flexDirection: "row", justifyContent: "space-between", marginBottom: 12 },
    cardInfo: { flex: 1, marginRight: 8 },
    productName: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    description: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    unit: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    actions: { flexDirection: "row", gap: 8 },
    actionBtn: { padding: 6 },
    priceRow: {
      flexDirection: "row", backgroundColor: colors.background,
      borderRadius: colors.radius, padding: 10,
    },
    priceBox: { flex: 1, alignItems: "center" },
    priceDivider: { width: 1, backgroundColor: colors.border },
    priceLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 2 },
    priceValue: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
    emptyText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    emptySubtext: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    modal: { flex: 1, backgroundColor: colors.background, paddingTop: insets.top + 0 },
    modalHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 20, paddingVertical: 16,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    modalBody: { flex: 1, padding: 20 },
    label: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.foreground, marginBottom: 6, marginTop: 14 },
    input: {
      borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius,
      paddingHorizontal: 12, height: 46, fontSize: 15,
      fontFamily: "Inter_400Regular", color: colors.foreground, backgroundColor: colors.card,
    },
    textarea: { height: 80, paddingTop: 12, textAlignVertical: "top" },
    priceInputRow: { flexDirection: "row" },
    unitScroll: { marginBottom: 8 },
    unitChip: {
      paddingHorizontal: 14, paddingVertical: 7,
      borderRadius: 20, backgroundColor: colors.muted, marginRight: 8,
    },
    unitChipActive: { backgroundColor: colors.primary },
    unitChipText: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground },
    unitChipTextActive: { color: colors.primaryForeground },
    saveBtn: {
      backgroundColor: colors.primary, borderRadius: colors.radius,
      height: 50, alignItems: "center", justifyContent: "center", marginTop: 24, marginBottom: 40,
    },
    saveBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.primaryForeground },
  });

