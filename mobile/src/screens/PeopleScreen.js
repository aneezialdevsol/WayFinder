/**
 * @fileoverview Pure React Native People & Check-Ins directory screen using FlatList.
 */

import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Avatar from '../components/Avatar.js';
import { calculateDistanceMeters, formatDistance } from '../utils/geoMath.js';

/**
 * Displays real-time sharing users and geo-tagged photo check-ins with quick navigation selection.
 */
export default function PeopleScreen({
  myUid,
  myLocation,
  activeLocations = [],
  discoverableProfiles = [],
  checkIns = [],
  onSelectTarget,
}) {
  const [tab, setTab] = useState('people');
  const [search, setSearch] = useState('');

  const peopleList = useMemo(() => {
    const profMap = new Map(discoverableProfiles.map((p) => [p.uid, p]));
    const locMap = new Map(activeLocations.map((l) => [l.uid, l]));
    const merged = [];

    for (const loc of activeLocations) {
      const prof = profMap.get(loc.uid) || {};
      merged.push({
        ...prof,
        ...loc,
        distanceMeters: myLocation ? calculateDistanceMeters(myLocation, loc) : null,
      });
    }

    for (const prof of discoverableProfiles) {
      if (!locMap.has(prof.uid)) {
        merged.push({ ...prof, isSharing: false, distanceMeters: null });
      }
    }

    const q = search.trim().toLowerCase();
    return merged.filter(
      (p) =>
        !q ||
        (p.displayName || '').toLowerCase().includes(q) ||
        (p.statusText || '').toLowerCase().includes(q)
    );
  }, [activeLocations, discoverableProfiles, myLocation, search]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search explorers or places..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />

        <View style={styles.segmentRow}>
          <TouchableOpacity
            onPress={() => setTab('people')}
            style={[styles.segmentBtn, tab === 'people' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, tab === 'people' && styles.segmentTextActive]}>
              People ({peopleList.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setTab('checkins')}
            style={[styles.segmentBtn, tab === 'checkins' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, tab === 'checkins' && styles.segmentTextActive]}>
              Check-Ins ({checkIns.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {tab === 'people' ? (
        <FlatList
          data={peopleList}
          keyExtractor={(item) => item.uid}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isMe = item.uid === myUid;
            return (
              <View style={styles.personRow}>
                <Avatar
                  uri={item.avatarDataUrl}
                  name={item.displayName}
                  size={48}
                  isLive={Boolean(item.isSharing)}
                />
                <View style={styles.personInfo}>
                  <Text style={styles.personName} numberOfLines={1}>
                    {item.displayName} {isMe ? '(You)' : ''}
                  </Text>
                  <Text style={styles.personStatus} numberOfLines={1}>
                    {item.statusText || `@${item.username || 'explorer'}`}
                  </Text>
                  <Text style={styles.personMeta}>
                    {item.isSharing ? 'Live GPS' : 'Offline'}
                    {item.distanceMeters !== null
                      ? ` · ${isMe ? 'Current' : formatDistance(item.distanceMeters)}`
                      : ''}
                  </Text>
                </View>

                {item.isSharing && Number.isFinite(item.lat) ? (
                  <TouchableOpacity
                    onPress={() =>
                      onSelectTarget({
                        ...item,
                        targetType: 'user',
                        title: isMe ? `${item.displayName} (You)` : item.displayName,
                      })
                    }
                    style={styles.trackBtn}
                  >
                    <Ionicons name="navigate" size={14} color="#2563EB" />
                    <Text style={styles.trackBtnText}>Track</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          }}
        />
      ) : (
        <FlatList
          data={checkIns}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.checkInCard}>
              <View style={styles.checkInTop}>
                <Avatar uri={item.authorAvatar} name={item.authorName} size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.personName}>{item.placeLabel}</Text>
                  <Text style={styles.personMeta}>{item.authorName}</Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    onSelectTarget({
                      ...item,
                      targetType: 'checkin',
                      title: item.placeLabel,
                    })
                  }
                  style={styles.trackBtn}
                >
                  <Ionicons name="navigate" size={14} color="#2563EB" />
                  <Text style={styles.trackBtnText}>Route</Text>
                </TouchableOpacity>
              </View>
              {item.photoDataUrl ? (
                <Image source={{ uri: item.photoDataUrl }} style={styles.checkInImg} />
              ) : null}
              <Text style={styles.checkInCaption}>{item.caption}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  searchInput: {
    minHeight: 44,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0F172A',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  segmentTextActive: {
    color: '#0F172A',
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  personRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
  },
  personStatus: {
    fontSize: 13,
    color: '#475569',
    marginTop: 2,
  },
  personMeta: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  trackBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
  },
  trackBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563EB',
  },
  checkInCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  checkInTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checkInImg: {
    width: '100%',
    height: 160,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  checkInCaption: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
  },
});
