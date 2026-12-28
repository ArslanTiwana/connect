import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, DMSans_400Regular, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '@/theme';
import { LanguageProvider } from '@/i18n';
function Routes() {
  const {colors,mode}=useTheme();
  return <>
    <StatusBar style={mode==='light'?'dark':'light'}/>
    <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:colors.canvas}}}/>
  </>;
}
export default function Layout() {
  const [loaded,error]=useFonts({'DM Sans':DMSans_400Regular,'DM Sans SemiBold':DMSans_600SemiBold});
  if (!loaded && !error) return null;
  return <SafeAreaProvider><ThemeProvider><LanguageProvider><Routes/></LanguageProvider></ThemeProvider></SafeAreaProvider>;
}
