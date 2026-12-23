// Gallery, camera and microphone access for the Create flow (Figma Access 4:20802 → system prompts →
// Post Granted Access 4:21321). Uses expo-image-picker for gallery + camera and expo-audio for the
// microphone; the audio module is loaded lazily so a build without it still works.
import * as ImagePicker from 'expo-image-picker';

type Perm = { granted: boolean; canAskAgain: boolean };
type Audio = { getRecordingPermissionsAsync: () => Promise<Perm>; requestRecordingPermissionsAsync: () => Promise<Perm> };

function audioModule(): Audio | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-audio') as Partial<Audio>;
    return mod.getRecordingPermissionsAsync && mod.requestRecordingPermissionsAsync ? (mod as Audio) : null;
  } catch {
    return null;
  }
}

async function safe(fn: () => Promise<Perm>): Promise<Perm> {
  try {
    return await fn();
  } catch {
    // A missing native module should not block creating a post.
    return { granted: true, canAskAgain: true };
  }
}

export type CreateAccess = 'granted' | 'denied' | 'blocked';

function summarize(list: Perm[]): CreateAccess {
  if (list.every((p) => p.granted)) return 'granted';
  return list.some((p) => !p.granted && !p.canAskAgain) ? 'blocked' : 'denied';
}

/** Current state, without prompting. */
export async function getCreateAccess(): Promise<CreateAccess> {
  const audio = audioModule();
  const list = await Promise.all([
    safe(() => ImagePicker.getMediaLibraryPermissionsAsync()),
    safe(() => ImagePicker.getCameraPermissionsAsync()),
    audio ? safe(() => audio.getRecordingPermissionsAsync()) : Promise.resolve({ granted: true, canAskAgain: true }),
  ]);
  return summarize(list);
}

/** Shows the system prompts one after another. */
export async function requestCreateAccess(): Promise<CreateAccess> {
  const audio = audioModule();
  const media = await safe(() => ImagePicker.requestMediaLibraryPermissionsAsync());
  const camera = await safe(() => ImagePicker.requestCameraPermissionsAsync());
  const mic = audio ? await safe(() => audio.requestRecordingPermissionsAsync()) : { granted: true, canAskAgain: true };
  return summarize([media, camera, mic]);
}
