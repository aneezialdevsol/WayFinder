/**
 * @fileoverview Pure React Native Google Sign-In screen using expo-auth-session.
 */

import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { Ionicons } from '@expo/vector-icons';
import { googleOAuthClientId } from '../config/firebase.js';
import { signInWithGoogleIdToken } from '../services/authService.js';

WebBrowser.maybeCompleteAuthSession();

/**
 * Renders the mobile sign-in screen backed by Firebase Google Auth.
 */
export default function SignInScreen() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: googleOAuthClientId,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const { id_token: idToken } = response.params;
      if (idToken) {
        setLoading(true);
        signInWithGoogleIdToken(idToken)
          .catch((err) => setErrorMsg(err?.message || 'Firebase authentication failed.'))
          .finally(() => setLoading(false));
      }
    } else if (response?.type === 'error') {
      setErrorMsg('Google sign-in failed. Please try again.');
    }
  }, [response]);

  return (
    <View style={styles.container}>
      <View style={styles.brandRow}>
        <Ionicons name="compass" size={24} color="#2563EB" />
        <Text style={styles.brandText}>Wayfinder</Text>
      </View>

      <Text style={styles.headline}>
        Real-time social mapping and navigation for explorers.
      </Text>
      <Text style={styles.subtitle}>
        Share live GPS pins, upload profile photos from your device camera or gallery, and launch turn-by-turn navigation.
      </Text>

      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        disabled={!request || loading}
        onPress={() => {
          setErrorMsg('');
          promptAsync();
        }}
        style={[styles.signInBtn, (!request || loading) && styles.signInBtnDisabled]}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="logo-google" size={18} color="#FFFFFF" />
            <Text style={styles.signInBtnText}>Continue with Google</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    padding: 24,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  brandText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  headline: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0F172A',
    lineHeight: 34,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    marginBottom: 28,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
  },
  signInBtn: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  signInBtnDisabled: {
    opacity: 0.6,
  },
  signInBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
