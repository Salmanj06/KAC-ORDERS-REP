import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAwareScrollViewCompat } from "react-native-keyboard-controller";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { useUpdateCredentials } from "@workspace/api-client-react";

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { username, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const { mutate: updateCredentials, isPending } = useUpdateCredentials({
    mutation: {
      onSuccess: () => {
        Alert.alert("Success", "Credentials updated. Please log in again.", [
          { text: "OK", onPress: logout },
        ]);
      },
      onError: (err: unknown) => {
        Alert.alert("Error", (err as Error)?.message ?? "Failed to update credentials");
      },
    },
  });

  const handleUpdate = () => {
    if (!currentPassword) {
      Alert.alert("Error", "Current password is required");
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      Alert.alert("Error", "New passwords do not match");
      return;
    }
    if (!newUsername && !newPassword) {
      Alert.alert("Error", "Enter a new username or new password to update");
      return;
    }

    updateCredentials({
      data: {
        currentPassword,
        newUsername: newUsername || undefined,
        newPassword: newPassword || undefined,
      },
    });
  };

  const handleLogout = () => {
    Alert.alert("Log Out", "Are you sure you want to log out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Log Out", style: "destructive", onPress: logout },
    ]);
  };

  const s = styles(colors, insets);

  return (
    <View style={s.container}>
      <KeyboardAwareScrollViewCompat style={s.scroll} bottomOffset={24} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Profile card */}
        <View style={s.profileCard}>
          <View style={s.avatar}>
            <Feather name="user" size={28} color={colors.primaryForeground} />
          </View>
          <Text style={s.profileName}>{username ?? "Admin"}</Text>
          <Text style={s.profileRole}>Business Owner</Text>
        </View>

        {/* Update credentials */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Update Credentials</Text>

          <Text style={s.label}>Current Password *</Text>
          <View style={s.inputRow}>
            <Feather name="lock" size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
            <TextInput
              style={s.inputFlex}
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Enter current password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry={!showCurrent}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowCurrent(!showCurrent)}>
              <Feather name={showCurrent ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <Text style={[s.label, { marginTop: 16 }]}>New Username (optional)</Text>
          <View style={s.inputRow}>
            <Feather name="user" size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
            <TextInput
              style={s.inputFlex}
              value={newUsername}
              onChangeText={setNewUsername}
              placeholder="Leave blank to keep current"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <Text style={[s.label, { marginTop: 16 }]}>New Password (optional)</Text>
          <View style={s.inputRow}>
            <Feather name="lock" size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
            <TextInput
              style={s.inputFlex}
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Leave blank to keep current"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry={!showNew}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowNew(!showNew)}>
              <Feather name={showNew ? "eye-off" : "eye"} size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          {newPassword ? (
            <>
              <Text style={[s.label, { marginTop: 16 }]}>Confirm New Password</Text>
              <View style={s.inputRow}>
                <Feather name="lock" size={16} color={colors.mutedForeground} style={{ marginRight: 8 }} />
                <TextInput
                  style={s.inputFlex}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Confirm new password"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry
                  autoCapitalize="none"
                />
              </View>
            </>
          ) : null}

          <TouchableOpacity style={s.saveBtn} onPress={handleUpdate} disabled={isPending}>
            {isPending ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <Text style={s.saveBtnText}>Update Credentials</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* App info */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>About</Text>
          <View style={s.infoCard}>
            <View style={s.infoRow}>
              <Text style={s.infoLabel}>App</Text>
              <Text style={s.infoValue}>Craft Order Manager</Text>
            </View>
            <View style={[s.infoRow, { borderBottomWidth: 0 }]}>
              <Text style={s.infoLabel}>Version</Text>
              <Text style={s.infoValue}>1.0.0</Text>
            </View>
          </View>
        </View>

        {/* Logout */}
        <TouchableOpacity style={s.logoutBtn} onPress={handleLogout}>
          <Feather name="log-out" size={18} color={colors.destructive} />
          <Text style={s.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <View style={{ height: insets.bottom + 40 }} />
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: ReturnType<typeof useSafeAreaInsets>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { flex: 1, padding: 16 },
    profileCard: {
      backgroundColor: colors.card, borderRadius: colors.radius + 4,
      padding: 24, alignItems: "center", marginBottom: 20,
      borderWidth: 1, borderColor: colors.border,
    },
    avatar: {
      width: 64, height: 64, borderRadius: 32,
      backgroundColor: colors.primary, alignItems: "center", justifyContent: "center",
      marginBottom: 12,
    },
    profileName: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground },
    profileRole: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 3 },
    section: { marginBottom: 20 },
    sectionTitle: {
      fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.mutedForeground,
      textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 12,
    },
    label: { fontSize: 13, fontFamily: "Inter_500Medium", color: colors.foreground, marginBottom: 6 },
    inputRow: {
      flexDirection: "row", alignItems: "center",
      borderWidth: 1, borderColor: colors.border, borderRadius: colors.radius,
      paddingHorizontal: 12, height: 46, backgroundColor: colors.card,
    },
    inputFlex: {
      flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground,
    },
    saveBtn: {
      backgroundColor: colors.primary, borderRadius: colors.radius,
      height: 50, alignItems: "center", justifyContent: "center", marginTop: 20,
    },
    saveBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.primaryForeground },
    infoCard: {
      backgroundColor: colors.card, borderRadius: colors.radius + 2,
      borderWidth: 1, borderColor: colors.border,
    },
    infoRow: {
      flexDirection: "row", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 12,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    infoLabel: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    infoValue: { fontSize: 14, fontFamily: "Inter_500Medium", color: colors.foreground },
    logoutBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
      borderWidth: 1, borderColor: colors.destructive + "40",
      borderRadius: colors.radius + 2, padding: 14,
      backgroundColor: colors.destructive + "08",
    },
    logoutText: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.destructive },
  });
