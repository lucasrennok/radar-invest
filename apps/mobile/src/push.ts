import type { RadarApi } from '@radar/shared';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Mostra o alerta mesmo com o app aberto
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Pede permissão, pega o token do Expo e registra o aparelho na conta (as notificações chegam aqui e no desktop). */
export async function registrarPush(api: RadarApi): Promise<string | null> {
  if (!Device.isDevice) return null; // emulador não recebe push
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('alertas', {
      name: 'Alertas de preço',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#4f9dff',
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId || projectId.startsWith('COLOQUE')) return null;
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.registrarDispositivo({
      plataforma: Platform.OS === 'ios' ? 'ios' : 'android',
      pushToken: token,
      nome: Device.modelName ?? undefined,
    });
    return token;
  } catch {
    return null;
  }
}
