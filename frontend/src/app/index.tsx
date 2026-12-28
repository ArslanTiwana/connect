import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Action, Card, typography } from '@/components/ui';
import { tokens, useTheme } from '@/theme';
import { useLanguage } from '@/i18n';
import { checkConnection, type ConnectionState } from '@/lib/health';

export default function Home() {
  const router=useRouter();
  const {colors}=useTheme();
  const {t}=useLanguage();
  const [connection,setConnection]=useState<ConnectionState>('idle');
  async function check() {setConnection('checking');setConnection(await checkConnection());}
  const label=connection==='idle'?null:t[connection];
  return <SafeAreaView style={{flex:1,backgroundColor:colors.canvas}}>
    <ScrollView contentContainerStyle={{padding:tokens.space.lg,gap:tokens.space.lg,maxWidth:540,width:'100%',alignSelf:'center'}}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:tokens.space.sm}}>
        <Text style={[typography.body,{fontFamily:'DM Sans SemiBold',color:colors.heading}]}>TiwanaConnect</Text>
        <Action secondary label={t.settings} onPress={()=>router.push('/settings')}/>
      </View>
      <View style={{marginTop:tokens.space.xl,gap:tokens.space.sm}}>
        <Text style={[typography.caption,{color:colors.coral}]}>{t.preview}</Text>
        <Text accessibilityRole="header" style={[typography.heading,{color:colors.heading}]}>{t.welcome}</Text>
        <Text style={[typography.body,{color:colors.muted}]}>{t.subtitle}</Text>
      </View>
      <Card>
        <Text accessibilityRole="header" style={[typography.body,{fontFamily:'DM Sans SemiBold',color:colors.heading}]}>{t.login}</Text>
        <Text style={[typography.caption,{color:colors.muted}]}>{t.loginPending}</Text>
        <Action label={t.login} disabled/>
      </Card>
      <Card>
        <Text accessibilityRole="header" style={[typography.body,{fontFamily:'DM Sans SemiBold',color:colors.heading}]}>{t.connection}</Text>
        <Action secondary label={connection==='checking'?t.checking:t.check} disabled={connection==='checking'} onPress={check}/>
        {!!label && <Text accessibilityLiveRegion="polite" style={[typography.caption,{color:connection==='connected'?colors.success:connection==='unavailable'?colors.danger:colors.muted}]}>{label}</Text>}
      </Card>
    </ScrollView>
  </SafeAreaView>;
}
