import { useSyncExternalStore } from 'react';
import { useWindowDimensions } from 'react-native';

const subscribe = () => () => {};

// Retorna 0 na renderização do servidor/hidratação e a largura real depois dela
export function useHydratedWidth() {
  const { width } = useWindowDimensions();
  const isClient = useSyncExternalStore(subscribe, () => true, () => false);

  return isClient ? width : 0;
}
