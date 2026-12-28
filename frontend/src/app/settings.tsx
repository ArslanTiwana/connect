import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTheme,tokens } from '@/theme';
import { useLanguage } from '@/i18n';
import { Action,Card,typography } from '@/components/ui';
export default function Settings(){
  const router=useRouter();const {colors,mode,setMode}=useTheme();const {language,setLanguage,t}=useLanguage();
  return <SafeAreaView style={{flex:1,backgroundColor:colors.canvas}}>
    <ScrollView contentContainerStyle={{padding:tokens.space.lg,gap:tokens.space.lg,maxWidth:540,width:'100%',alignSelf:'center'}}>
      <View style={{alignSelf:'flex-start'}}><Action secondary label={t.back} onPress={()=>router.canGoBack()?router.back():router.replace('/')}/></View>
      <Text accessibilityRole="header" style={[typography.heading,{color:colors.heading}]}>{t.settings}</Text>
      <Card><Text style={[typography.body,{color:colors.heading}]}>{t.appearance}</Text>
        <View style={{flexDirection:'row',gap:tokens.space.sm}}>
          <Action secondary selected={mode==='light'} label={t.light} onPress={()=>setMode('light')}/>
          <Action secondary selected={mode==='dark'} label={t.dark} onPress={()=>setMode('dark')}/>
        </View>
      </Card>
      <Card><Text style={[typography.body,{color:colors.heading}]}>{t.language}</Text>
        <View style={{flexDirection:'row',gap:tokens.space.sm,flexWrap:'wrap'}}>
          <Action secondary selected={language==='en'} label="English" onPress={()=>setLanguage('en')}/>
          <Action secondary selected={language==='romanUrdu'} label="Roman Urdu" onPress={()=>setLanguage('romanUrdu')}/>
        </View>
      </Card>
    </ScrollView>
  </SafeAreaView>
}
