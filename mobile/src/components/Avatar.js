/**
 * @fileoverview Pure React Native Avatar component with monogram initials fallback and live GPS ring.
 */

import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

function getInitials(name) {
  const parts = String(name || 'W')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Renders a circular profile avatar with automatic initials fallback.
 */
export default function Avatar({ uri = '', name = 'Explorer', size = 44, isLive = false }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(uri) && !failed;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: isLive ? '#059669' : '#E2E8F0',
          borderWidth: isLive ? 2.5 : 1,
        },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          onError={() => setFailed(true)}
          style={{ width: size - 4, height: size - 4, borderRadius: (size - 4) / 2 }}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: Math.round(size * 0.36) }]}>
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    color: '#334155',
    fontWeight: '700',
  },
});
