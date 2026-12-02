/**
 * @fileoverview Root React Native Expo application entry point for Wayfinder Social Map.
 * Pure JavaScript mobile implementation (no HTML/CSS) integrating Firebase Auth,
 * Firestore real-time profiles & locations, expo-location GPS, expo-image-picker, and react-native-maps.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import MapScreen from './src/screens/MapScreen.js';
import PeopleScreen from './src/screens/PeopleScreen.js';
import ProfileScreen from './src/screens/ProfileScreen.js';
import SignInScreen from './src/screens/SignInScreen.js';
import { signOutAccount, subscribeToAuthChanges } from './src/services/authService.js';
import { createMapCheckIn, subscribeToPublicCheckIns } from './src/services/checkInService.js';
import {
  publishUserLocation,
  setLocationSharingEnabled,
  startExpoLocationWatch,
  subscribeToActiveLocations,
  subscribeToMyLocation,
} from './src/services/locationService.js';
import {
  saveUserProfile,
  subscribeToDiscoverableProfiles,
  subscribeToMyProfile,
  updateUserAvatar,
} from './src/services/profileService.js';

function MainMobileApp() {
  const [authUser, setAuthUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [myProfile, setMyProfile] = useState(null);
  const [myLocationDoc, setMyLocationDoc] = useState(null);
  const [activeLocations, setActiveLocations] = useState([]);
  const [discoverableProfiles, setDiscoverableProfiles] = useState([]);
  const [checkIns, setCheckIns] = useState([]);

  const [deviceCoords, setDeviceCoords] = useState({
    lat: 37.7955,
    lng: -122.3937,
    heading: 0,
    speed: 0,
    accuracy: 15,
  });
  const [isSharing, setIsSharing] = useState(true);
  const [activeTab, setActiveTab] = useState('map'); // 'map' | 'people' | 'profile'
  const [selectedTarget, setSelectedTarget] = useState(null);

  // Check-In Composer Modal State
  const [composerOpen, setComposerOpen] = useState(false);
  const [placeLabel, setPlaceLabel] = useState('');
  const [caption, setCaption] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');

  const lastPublishRef = useRef(0);

  // 1. Observe Firebase Authentication
  useEffect(() => {
    return subscribeToAuthChanges((user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
  }, []);

  // 2. Attach real-time Firestore listeners once signed in
  useEffect(() => {
    if (!authUser) return undefined;

    const uid = authUser.uid;
    const u1 = subscribeToMyProfile(uid, setMyProfile);
    const u2 = subscribeToMyLocation(uid, (docData) => {
      setMyLocationDoc(docData);
      if (docData && typeof docData.isSharing === 'boolean') {
        setIsSharing(docData.isSharing);
      }
    });
    const u3 = subscribeToActiveLocations(setActiveLocations);
    const u4 = subscribeToDiscoverableProfiles(setDiscoverableProfiles);
    const u5 = subscribeToPublicCheckIns(setCheckIns);

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [authUser]);

  // 3. Start native Expo GPS location watch
  useEffect(() => {
    if (!authUser) return undefined;
    let cleanup = () => {};
    startExpoLocationWatch(setDeviceCoords, (msg) => Alert.alert('GPS Notice', msg)).then((fn) => {
      cleanup = fn;
    });
    return () => cleanup();
  }, [authUser]);

  // 4. Sync device GPS coordinates to Firestore
  useEffect(() => {
    if (!authUser || !myProfile) return;
    const now = Date.now();
    if (now - lastPublishRef.current < 2500 && myLocationDoc) return;
    lastPublishRef.current = now;

    publishUserLocation({
      uid: authUser.uid,
      displayName: myProfile.displayName || authUser.displayName || 'Explorer',
      avatarDataUrl: myProfile.avatarDataUrl || '',
      ...deviceCoords,
      isSharing,
    });
  }, [authUser, myProfile, deviceCoords, isSharing, myLocationDoc]);

  async function handleToggleSharing(nextValue) {
    setIsSharing(nextValue);
    if (!authUser) return;
    if (myLocationDoc) {
      await setLocationSharingEnabled(authUser.uid, nextValue);
    }
  }

  async function handleAttachCheckInPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.45,
      base64: true,
    });
    if (!result.canceled && result.assets?.[0]?.base64) {
      setPhotoDataUrl(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  }

  async function handleSubmitCheckIn() {
    if (!placeLabel.trim() || !caption.trim()) {
      Alert.alert('Missing Details', 'Please enter both a place name and caption.');
      return;
    }
    await createMapCheckIn({
      uid: authUser.uid,
      authorName: myProfile?.displayName || authUser.displayName || 'Explorer',
      authorAvatar: myProfile?.avatarDataUrl || '',
      draft: {
        placeLabel,
        caption,
        photoDataUrl,
        lat: deviceCoords.lat,
        lng: deviceCoords.lng,
        visibility: 'public',
      },
    });
    setPlaceLabel('');
    setCaption('');
    setPhotoDataUrl('');
    setComposerOpen(false);
  }

  if (!authReady) {
    return (
      <View style={styles.loadingScreen}>
        <Text style={styles.loadingText}>Loading Wayfinder...</Text>
      </View>
    );
  }

  if (!authUser) {
    return <SignInScreen />;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <View style={styles.brandGroup}>
          <Ionicons name="compass" size={20} color="#2563EB" />
          <Text style={styles.brandName}>Wayfinder</Text>
        </View>
        <TouchableOpacity
          onPress={() => handleToggleSharing(!isSharing)}
          style={[styles.sharingPill, isSharing ? styles.sharingOn : styles.sharingOff]}
        >
          <Text style={[styles.sharingText, isSharing ? styles.sharingTextOn : styles.sharingTextOff]}>
            {isSharing ? 'Sharing Live' : 'Sharing Paused'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Active Screen */}
      <View style={styles.body}>
        {activeTab === 'map' ? (
          <MapScreen
            myUid={authUser.uid}
            myLocation={deviceCoords}
            activeUsers={activeLocations}
            checkIns={checkIns}
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
            onOpenCheckInComposer={() => setComposerOpen(true)}
          />
        ) : activeTab === 'people' ? (
          <PeopleScreen
            myUid={authUser.uid}
            myLocation={deviceCoords}
            activeLocations={activeLocations}
            discoverableProfiles={discoverableProfiles}
            checkIns={checkIns}
            onSelectTarget={(target) => {
              setSelectedTarget(target);
              setActiveTab('map');
            }}
          />
        ) : (
          <ProfileScreen
            authUser={authUser}
            profile={myProfile}
            hasLiveLocation={Boolean(myLocationDoc)}
            isSharingLocation={isSharing}
            onSaveProfile={(draft, hasLoc) => saveUserProfile(authUser.uid, draft, hasLoc)}
            onUpdateAvatar={(dataUrl, hasLoc) => updateUserAvatar(authUser.uid, dataUrl, hasLoc)}
            onToggleSharing={handleToggleSharing}
            onSignOut={signOutAccount}
          />
        )}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity onPress={() => setActiveTab('map')} style={styles.tabItem}>
          <Ionicons name="map" size={22} color={activeTab === 'map' ? '#2563EB' : '#64748B'} />
          <Text style={[styles.tabLabel, activeTab === 'map' && styles.tabLabelActive]}>
            Live Map
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setActiveTab('people')} style={styles.tabItem}>
          <Ionicons name="people" size={22} color={activeTab === 'people' ? '#2563EB' : '#64748B'} />
          <Text style={[styles.tabLabel, activeTab === 'people' && styles.tabLabelActive]}>
            People ({activeLocations.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setActiveTab('profile')} style={styles.tabItem}>
          <Ionicons name="person" size={22} color={activeTab === 'profile' ? '#2563EB' : '#64748B'} />
          <Text style={[styles.tabLabel, activeTab === 'profile' && styles.tabLabelActive]}>
            Profile
          </Text>
        </TouchableOpacity>
      </View>

      {/* Geo-Tagged Check-In Modal */}
      <Modal visible={composerOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Drop Map Check-In</Text>
            <TextInput
              value={placeLabel}
              onChangeText={setPlaceLabel}
              placeholder="Place Name"
              style={styles.modalInput}
            />
            <TextInput
              value={caption}
              onChangeText={setCaption}
              placeholder="Caption"
              multiline
              style={[styles.modalInput, { minHeight: 72 }]}
            />
            <TouchableOpacity onPress={handleAttachCheckInPhoto} style={styles.attachBtn}>
              <Ionicons name="camera" size={18} color="#2563EB" />
              <Text style={styles.attachBtnText}>
                {photoDataUrl ? 'Photo Attached (Tap to Replace)' : 'Attach Photo from Media'}
              </Text>
            </TouchableOpacity>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setComposerOpen(false)} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleSubmitCheckIn} style={styles.submitBtn}>
                <Text style={styles.submitText}>Publish Pin</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainMobileApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  loadingText: {
    fontSize: 15,
    color: '#475569',
  },
  topBar: {
    height: 54,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  sharingPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  sharingOn: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  sharingOff: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  sharingText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sharingTextOn: {
    color: '#065F46',
  },
  sharingTextOff: {
    color: '#475569',
  },
  body: {
    flex: 1,
  },
  tabBar: {
    height: 62,
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  tabLabelActive: {
    color: '#2563EB',
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  attachBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  attachBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  submitBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
