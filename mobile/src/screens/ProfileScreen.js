/**
 * @fileoverview Pure React Native ProfileScreen using expo-image-picker to capture photos from
 * the device camera or photo library and store them in Firestore.
 */

import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../components/Avatar.js';

/**
 * Manages user profile info, device media avatar upload, and live location sharing toggles.
 */
export default function ProfileScreen({
  authUser,
  profile,
  hasLiveLocation,
  isSharingLocation,
  onSaveProfile,
  onUpdateAvatar,
  onToggleSharing,
  onSignOut,
}) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [statusText, setStatusText] = useState(profile?.statusText || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [isDiscoverable, setIsDiscoverable] = useState(profile?.isDiscoverable ?? true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setUsername(profile.username || '');
      setStatusText(profile.statusText || '');
      setBio(profile.bio || '');
      setIsDiscoverable(profile.isDiscoverable ?? true);
    }
  }, [profile]);

  /**
   * Opens device camera or photo library via expo-image-picker and saves compressed base64 JPEG to Firestore.
   */
  async function pickProfileMedia(useCamera) {
    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (perm.status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant camera/photo access to update your profile photo.');
        return;
      }

      const pickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
      };

      const result = useCamera
        ? await ImagePicker.launchCameraAsync(pickerOptions)
        : await ImagePicker.launchImageLibraryAsync(pickerOptions);

      if (!result.canceled && result.assets?.[0]?.base64) {
        const dataUrl = `data:image/jpeg;base64,${result.assets[0].base64}`;
        await onUpdateAvatar(dataUrl, hasLiveLocation);
        Alert.alert('Updated', 'Your profile picture has been saved to Firestore.');
      }
    } catch (err) {
      Alert.alert('Media Error', err?.message || 'Unable to process selected photo.');
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSaveProfile(
        {
          displayName,
          username,
          statusText,
          bio,
          avatarDataUrl: profile?.avatarDataUrl || '',
          isDiscoverable,
        },
        hasLiveLocation
      );
      Alert.alert('Saved', 'Profile details synced to Firestore.');
    } catch (err) {
      Alert.alert('Save Error', err?.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Profile Picture Card */}
      <View style={styles.card}>
        <View style={styles.avatarCenter}>
          <Avatar
            uri={profile?.avatarDataUrl}
            name={profile?.displayName || authUser?.displayName}
            size={84}
            isLive={isSharingLocation}
          />
          <Text style={styles.nameTitle}>{profile?.displayName || authUser?.displayName}</Text>
          <Text style={styles.emailSub}>
            @{profile?.username || 'explorer'} · {authUser?.email}
          </Text>

          <View style={styles.mediaActions}>
            <TouchableOpacity onPress={() => pickProfileMedia(true)} style={styles.mediaBtn}>
              <Ionicons name="camera" size={16} color="#2563EB" />
              <Text style={styles.mediaBtnText}>Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => pickProfileMedia(false)} style={styles.mediaBtn}>
              <Ionicons name="images" size={16} color="#2563EB" />
              <Text style={styles.mediaBtnText}>Photo Library</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Privacy & Live GPS Toggles */}
      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Real-Time Location Sharing</Text>
            <Text style={styles.switchSub}>Broadcast live GPS coordinates on the map</Text>
          </View>
          <Switch value={isSharingLocation} onValueChange={onToggleSharing} />
        </View>

        <View style={[styles.switchRow, styles.switchDivider]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Discoverable Profile</Text>
            <Text style={styles.switchSub}>Let other users view your status & avatar</Text>
          </View>
          <Switch value={isDiscoverable} onValueChange={setIsDiscoverable} />
        </View>
      </View>

      {/* Profile Info Form */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Profile Information</Text>

        <Text style={styles.label}>Display Name</Text>
        <TextInput value={displayName} onChangeText={setDisplayName} style={styles.input} />

        <Text style={styles.label}>Username</Text>
        <TextInput
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          style={styles.input}
        />

        <Text style={styles.label}>Live Status</Text>
        <TextInput value={statusText} onChangeText={setStatusText} style={styles.input} />

        <Text style={styles.label}>Bio</Text>
        <TextInput
          value={bio}
          onChangeText={setBio}
          multiline
          style={[styles.input, styles.textArea]}
        />

        <TouchableOpacity disabled={saving} onPress={handleSave} style={styles.saveBtn}>
          <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Profile'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={onSignOut} style={styles.signOutBtn}>
        <Ionicons name="log-out-outline" size={18} color="#B91C1C" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  avatarCenter: {
    alignItems: 'center',
  },
  nameTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  emailSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  mediaActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  mediaBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mediaBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchDivider: {
    borderTopWidth: 1,
    borderColor: '#F1F5F9',
    paddingTop: 12,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  switchSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    minHeight: 72,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  saveBtn: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  signOutBtn: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    color: '#B91C1C',
    fontSize: 14,
    fontWeight: '600',
  },
});
