/**
 * @fileoverview Pure React Native MapScreen using react-native-maps (MapView, Marker, Polyline)
 * to display real-time user locations, geo-tagged check-ins, and live navigation paths.
 */

import React, { useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../components/Avatar.js';
import NavigationCard from '../components/NavigationCard.js';

/**
 * Interactive map screen rendering live Firestore user locations and navigation routes.
 */
export default function MapScreen({
  myUid,
  myLocation,
  activeUsers = [],
  checkIns = [],
  selectedTarget,
  onSelectTarget,
  onOpenCheckInComposer,
}) {
  const mapRef = useRef(null);

  const initialRegion = {
    latitude: myLocation?.lat ?? 37.7955,
    longitude: myLocation?.lng ?? -122.3937,
    latitudeDelta: 0.03,
    longitudeDelta: 0.03,
  };

  function handleRecenter() {
    if (!mapRef.current || !myLocation) return;
    mapRef.current.animateToRegion(
      {
        latitude: myLocation.lat,
        longitude: myLocation.lng,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      400
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        initialRegion={initialRegion}
        showsUserLocation={true}
        showsMyLocationButton={false}
      >
        {/* Active Navigation Line */}
        {myLocation && selectedTarget ? (
          <Polyline
            coordinates={[
              { latitude: myLocation.lat, longitude: myLocation.lng },
              { latitude: selectedTarget.lat, longitude: selectedTarget.lng },
            ]}
            strokeColor="#2563EB"
            strokeWidth={4}
            lineDashPattern={[8, 6]}
          />
        ) : null}

        {/* Live Sharing User Markers */}
        {activeUsers.map((userLoc) => {
          const isMe = userLoc.uid === myUid;
          return (
            <Marker
              key={userLoc.uid}
              coordinate={{ latitude: userLoc.lat, longitude: userLoc.lng }}
              onPress={() =>
                onSelectTarget({
                  ...userLoc,
                  targetType: 'user',
                  title: isMe ? `${userLoc.displayName} (You)` : userLoc.displayName,
                })
              }
            >
              <View style={styles.userMarkerWrap}>
                <Avatar
                  uri={userLoc.avatarDataUrl}
                  name={userLoc.displayName}
                  size={40}
                  isLive={Boolean(userLoc.isSharing)}
                />
                <View style={[styles.nameBadge, isMe && styles.nameBadgeMe]}>
                  <Text style={[styles.nameBadgeText, isMe && styles.nameBadgeTextMe]} numberOfLines={1}>
                    {isMe ? 'You' : userLoc.displayName}
                  </Text>
                </View>
              </View>
            </Marker>
          );
        })}

        {/* Geo-Tagged Check-In Markers */}
        {checkIns.map((pin) => (
          <Marker
            key={pin.id}
            coordinate={{ latitude: pin.lat, longitude: pin.lng }}
            pinColor="#2563EB"
            onPress={() =>
              onSelectTarget({
                ...pin,
                targetType: 'checkin',
                title: pin.placeLabel,
              })
            }
          />
        ))}
      </MapView>

      {/* Floating Map Controls */}
      <View style={styles.floatingControls}>
        <TouchableOpacity
          onPress={handleRecenter}
          accessibilityLabel="Recenter map"
          style={styles.controlBtn}
        >
          <Ionicons name="locate" size={22} color="#2563EB" />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onOpenCheckInComposer}
          accessibilityLabel="Add photo check-in"
          style={[styles.controlBtn, styles.checkInBtn]}
        >
          <Ionicons name="camera" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Selected Target Navigation Overlay */}
      {selectedTarget ? (
        <View style={styles.navOverlay}>
          <NavigationCard
            myLocation={myLocation}
            target={selectedTarget}
            onClose={() => onSelectTarget(null)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  userMarkerWrap: {
    alignItems: 'center',
  },
  nameBadge: {
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    maxWidth: 110,
  },
  nameBadgeMe: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  nameBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0F172A',
  },
  nameBadgeTextMe: {
    color: '#FFFFFF',
  },
  floatingControls: {
    position: 'absolute',
    top: 16,
    right: 16,
    gap: 10,
  },
  controlBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 4,
  },
  checkInBtn: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  navOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
  },
});
