import '@fontsource/commit-mono/400.css';
import { hangKeyring, showPlate, type Look, type Placement } from '../src/scene/keys';
export function mock(look: Look, place: (w: number, h: number) => Placement, tilt: [number, number], plateShadow = look.shadow) {
  hangKeyring(document.querySelector('#keys')!, look, place);
  void showPlate(document.querySelector('#plate')!, { ...look, shadow: plateShadow }, 'ab3a3375cf035302e1d88243d06ce56dbc7e110e160b45d4e837fe88e172d715', '"Commit Mono"', tilt);
}
