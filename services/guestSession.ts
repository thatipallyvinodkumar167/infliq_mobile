import { withDeadline } from './http';
import * as SecureStore from 'expo-secure-store';
import { apiRoot } from './api';

export type GuestAuthor = {
  id: string;
  name: string;
  username: string;
  avatar: string;
  isVerified: boolean;
};

const TOKEN_KEY = 'guestAccessToken';
const USER_KEY = 'guestUser';
const EXPIRY_KEY = 'guestExpiresAt';

function unreachable(error: unknown): Error {
  const detail = error instanceof Error ? error.message : 'The upload server did not respond';
  return new Error(`Cannot reach the API at ${apiRoot()}. Start the upload server on this computer and keep the phone on the same Wi-Fi. ${detail}`);
}

/** Server-issued guest identity. A signed-in access token is left untouched. */
export async function ensureGuestSession(): Promise<GuestAuthor> {
  const existingToken = await SecureStore.getItemAsync(TOKEN_KEY);
  const existingUser = await SecureStore.getItemAsync(USER_KEY);
  const expiry = Number(await SecureStore.getItemAsync(EXPIRY_KEY) || 0);
  if (existingToken && existingUser && expiry > Date.now() + 60_000) {
    return JSON.parse(existingUser) as GuestAuthor;
  }

  let response: Response;
  let payload: any;
  try {
    [response, payload] = await withDeadline(async (signal) => {
      const res = await fetch(`${apiRoot()}/guest/session`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: '{}',
        signal,
      });
      return [res, await res.json().catch(() => ({}))] as const;
    }, 'POST');
  } catch (error) {
    throw unreachable(error);
  }

  if (!response.ok || !payload?.accessToken || !payload?.user?.id) {
    throw new Error(payload?.error || 'The server did not create a guest session.');
  }

  const author: GuestAuthor = {
    id: String(payload.user.id),
    name: payload.user.name || 'Guest',
    username: payload.user.username || 'guest',
    avatar: payload.user.avatar || '',
    isVerified: false,
  };
  await SecureStore.setItemAsync(TOKEN_KEY, payload.accessToken);
  await SecureStore.setItemAsync(USER_KEY, JSON.stringify(author));
  await SecureStore.setItemAsync(EXPIRY_KEY, String(new Date(payload.expiresAt).getTime() || Date.now() + 60 * 60 * 1000));
  return author;
}
