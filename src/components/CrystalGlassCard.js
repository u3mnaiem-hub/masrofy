import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const GLASS_FRAME_HERO = require('../../assets/gemini-crystal-glass-v10.png');
const GLASS_BG_ANIM = require('../../assets/glass-bg-anim.gif');

/**
 * Clean LinearGradient transparent glass card (used for Insights 5 floating cards).
 * Keeps interior 100% transparent with beveled outer rim and zero text overflow.
 */
export const CrystalGlassCard = ({ children, style, contentStyle, innerTintColor }) => {
  return (
    <View style={[styles.outerShadowWrapper, style]}>
      <View style={styles.bevelBorder}>
        <LinearGradient
          colors={[
            'rgba(255, 255, 255, 0.95)',
            'rgba(176, 190, 197, 0.55)',
            'rgba(255, 255, 255, 0.85)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />

        <View
          style={[
            styles.innerGlassWrap,
            innerTintColor ? { borderColor: innerTintColor } : null,
          ]}
        >
          <View style={[styles.contentLayer, contentStyle]}>
            {children}
          </View>
        </View>
      </View>
    </View>
  );
};

/**
 * Thick 3D crystal-glass lens slab for the Home Screen balance spotlight.
 * Includes subtle darker optical lens tint (in gemini-crystal-glass-v5.png)
 * and dynamic colored internal light bounce from the percentage badge onto
 * the bottom & side crystal glass bezel so the badge feels embedded INSIDE the glass.
 */
export const HeroGlassCard = ({
  children,
  style,
  contentStyle,
  badgeGlowColor = 'rgba(220, 38, 38, 0.26)',
  badgeGlowEdgeColor = 'rgba(220, 38, 38, 0.14)',
  badgeSide = 'left',
  videoOpacity = 1,
  showGlassFrame = true,
}) => {
  const isLeft = badgeSide === 'left';
  const clampedVideoOpacity = Math.max(0, Math.min(1, Number.isFinite(videoOpacity) ? videoOpacity : 1));
  return (
    <View style={[styles.heroOuter, !showGlassFrame && styles.heroOuterNoGlass, style]}>
      {/* Looping muted animated background playing cleanly behind the glass card via built-in Fresco GIF */}
      {clampedVideoOpacity > 0 && (
        <View style={[styles.heroVideoClip, !showGlassFrame && styles.heroVideoClipNoGlass]} pointerEvents="none">
          <Image
            source={GLASS_BG_ANIM}
            style={[styles.heroVideo, { opacity: clampedVideoOpacity }]}
            resizeMode="cover"
          />
        </View>
      )}

      {/* Subtle dynamic colored reflection of the percentage badge onto the adjacent glass bezel */}
      {showGlassFrame && (
        <>
          <LinearGradient
            colors={[badgeGlowColor, badgeGlowEdgeColor, 'rgba(255, 255, 255, 0.0)']}
            start={{ x: 0.5, y: 1.0 }}
            end={{ x: 0.5, y: 0.0 }}
            style={[
              styles.badgeBezelBounceBottom,
              isLeft ? { left: 32 } : { right: 32 },
            ]}
            pointerEvents="none"
          />
          <LinearGradient
            colors={[badgeGlowEdgeColor, 'rgba(255, 255, 255, 0.0)']}
            start={{ x: isLeft ? 0.0 : 1.0, y: 0.5 }}
            end={{ x: isLeft ? 1.0 : 0.0, y: 0.5 }}
            style={[
              styles.badgeBezelBounceSide,
              isLeft ? { left: 10 } : { right: 10 },
            ]}
            pointerEvents="none"
          />
        </>
      )}

      <View style={[styles.heroContent, contentStyle]}>
        {children}
      </View>

      {showGlassFrame && (
        <Image
          source={GLASS_FRAME_HERO}
          style={styles.heroFrameImg}
          resizeMode="stretch"
          pointerEvents="none"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  outerShadowWrapper: {
    borderRadius: 22,
    backgroundColor: 'transparent',
    boxShadow: '0px 8px 16px rgba(0, 0, 0, 0.12)',
  },
  bevelBorder: {
    borderRadius: 22,
    padding: 4,
    overflow: 'hidden',
    position: 'relative',
  },
  innerGlassWrap: {
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.75)',
    padding: 4,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'transparent',
  },
  contentLayer: {
    backgroundColor: 'transparent',
  },
  heroOuter: {
    position: 'relative',
    alignSelf: 'stretch',
    padding: 0,
    backgroundColor: 'transparent',
  },
  heroOuterNoGlass: {
    borderRadius: 20,
    boxShadow: '0px 8px 18px rgba(6, 19, 41, 0.22)',
  },
  heroVideoClip: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    bottom: 6,
    borderRadius: 16,
    overflow: 'hidden',
  },
  heroVideoClipNoGlass: {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  heroVideo: {
    width: '100%',
    height: '100%',
    opacity: 0.58,
    transform: [{ scale: 1.12 }],
  },
  heroFrameImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  heroContent: {
    backgroundColor: 'transparent',
    paddingLeft: 28,
    paddingRight: 38,
    paddingTop: 20,
    paddingBottom: 28,
    width: '100%',
  },
  badgeBezelBounceBottom: {
    position: 'absolute',
    bottom: 9,
    width: 82,
    height: 22,
    borderRadius: 12,
  },
  badgeBezelBounceSide: {
    position: 'absolute',
    top: 32,
    bottom: 32,
    width: 16,
    borderRadius: 8,
  },
});
