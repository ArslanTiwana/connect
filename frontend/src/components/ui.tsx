import { Pressable, Text, View, StyleSheet, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { tokens, useTheme } from '@/theme';
export const typography = StyleSheet.create({
  body: {fontFamily: 'DM Sans', fontSize: tokens.type.body, lineHeight: 24},
  caption: {fontFamily: 'DM Sans', fontSize: tokens.type.caption, lineHeight: 20},
  heading: {fontFamily: 'DM Sans SemiBold', fontSize: tokens.type.display, lineHeight: 43}
});
export function Card({children, style}: {children:ReactNode; style?:ViewStyle}) {
  const {colors}=useTheme();
  return <View style={[{backgroundColor:colors.surface,borderColor:colors.rule,borderWidth:1,borderRadius:tokens.radius.lg,padding:tokens.space.lg,gap:tokens.space.md},style]}>{children}</View>;
}
export function Action({label,onPress,disabled=false,secondary=false,selected=false}: {
  label:string; onPress?:()=>void; disabled?:boolean; secondary?:boolean; selected?:boolean
}) {
  const {colors}=useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{disabled,selected}} disabled={disabled} onPress={onPress}
    style={({pressed})=>({minHeight:48,alignItems:'center',justifyContent:'center',borderRadius:tokens.radius.md,
      paddingHorizontal:tokens.space.md,paddingVertical:tokens.space.sm,borderWidth:1,
      borderColor:secondary?colors.rule:colors.ink,backgroundColor:selected?colors.tint:secondary?colors.surface:colors.ink,
      opacity:disabled?0.5:pressed?0.82:1,flexShrink:1})}>
      <Text style={[typography.body,{fontFamily:'DM Sans SemiBold',color:selected?colors.coral:secondary?colors.ink:colors.onInk,textAlign:'center'}]}>{label}</Text>
    </Pressable>;
}
