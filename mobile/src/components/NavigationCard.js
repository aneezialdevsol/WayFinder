/**
 * @fileoverview Pure React Native floating bottom navigation card displaying live distance,
 * compass bearing, travel ETA, and native Google Maps turn-by-turn launch control.
 */

import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from './Avatar.js';
import {
  bearingToCardinal,
  calculateBearing,
  calculateDistanceMeters,
  estimateTravelTime,
  formatDistance,
  launchDeviceNavigation,
} from '../utils/geoMath.js';

/**
 * Displays navigation metrics and launch button for a selected map user or check-in pin.
 */
export default function NavigationCard({ myLocation, target, onClose }) {
  const [travelMode, setTravelMode] = useState('driving');

  if (!target) return null;

  const distance = myLocation ? calculateDistanceMeters(myLocation, target) : 0;
  const bearing = myLocation ? calculateBearing(myLocation, target) : 0;
  const cardinal = bearingToCardinal(bearing);
  const eta = estimateTravelTime(distance, travelMode);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          {target.targetType === 'user' ? (
            <Avatar
              uri={target.avatarDataUrl}
              name={target.displayName}
              size={44}
              isLive={Boolean(target.isSharing)}
            />
          ) : (
            <View style={styles.pinIconBox}>
              <Ionicons name="location" size={20} color="#2563EB" />
            </View>
          )}
          <View style={styles.titleTextWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {target.title}
            </Text>
            <Text style={styles.coords}>
              {Number(target.lat).toFixed(4)}, {Number(target.lng).toFixed(4)}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={onClose}
          accessibilityLabel="Close navigation card"
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={20} color="#64748B" />
        </TouchableOpacity>
      </View>

      {target.targetType === 'checkin' && target.photoDataUrl ? (
        <Image source={{ uri: target.photoDataUrl }} style={styles.checkInPhoto} />
      ) : null}

      {target.targetType === 'checkin' && target.caption ? (
        <Text style={styles.caption} numberOfLines={2}>
          {target.caption}
        </Text>
      ) : null}

      {/* Drive / Walk Mode Selector */}
      <View style={styles.modeSwitch}>
        <TouchableOpacity
          onPress={() => setTravelMode('driving')}
          style={[styles.modeBtn, travelMode === 'driving' && styles.modeBtnActive]}
        >
          <Ionicons
            name="car"
            size={15}
            color={travelMode === 'driving' ? '#0F172A' : '#64748B'}
          />
          <Text style={[styles.modeText, travelMode === 'driving' && styles.modeTextActive]}>
            Drive
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTravelMode('walking')}
          style={[styles.modeBtn, travelMode === 'walking' && styles.modeBtnActive]}
        >
          <Ionicons
            name="walk"
            size={15}
            color={travelMode === 'walking' ? '#0F172A' : '#64748B'}
          />
          <Text style={[styles.modeText, travelMode === 'walking' && styles.modeTextActive]}>
            Walk
          </Text>
        </TouchableOpacity>
      </View>

      {/* Metrics Row */}
      <View style={styles.metricsRow}>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>Distance</Text>
          <Text style={styles.metricValue}>{formatDistance(distance)}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>Est. Time</Text>
          <Text style={styles.metricValue}>{eta}</Text>
        </View>
        <View style={styles.metricCell}>
          <Text style={styles.metricLabel}>Bearing</Text>
          <Text style={styles.metricValue}>
            {bearing}° {cardinal}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        onPress={() => launchDeviceNavigation(target, travelMode)}
        style={styles.navButton}
      >
        <Ionicons name="navigate" size={18} color="#FFFFFF" />
        <Text style={styles.navButtonText}>Start Device Navigation</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  pinIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleTextWrap: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  coords: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInPhoto: {
    width: '100%',
    height: 120,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  caption: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  modeText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  modeTextActive: {
    color: '#0F172A',
    fontWeight: '600',
  },
  metricsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
    paddingVertical: 10,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
  },
  metricLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 2,
  },
  navButton: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  navButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
