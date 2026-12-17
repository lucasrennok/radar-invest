import { Linking } from 'react-native';

// Os textos ficam no repositório (apps/desktop/src/legal) e são os mesmos do app desktop e da versão web.
const BASE = 'https://github.com/lucasrennok/radar-invest/blob/main/apps/desktop/src/legal';

export function abrirDocumentoLegal(tipo: 'termos' | 'privacidade', idioma: 'pt' | 'en') {
  void Linking.openURL(`${BASE}/${tipo}.${idioma}.md`);
}
