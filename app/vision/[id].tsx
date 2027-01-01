import { Redirect, useLocalSearchParams } from 'expo-router';

/** Shared video links (/vision/:id) open the video on the Vision screen. */
export default function VisionLink() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <Redirect
      href={
        {
          pathname: '/(tabs)/shorts',
          params: { tab: 'vision', ...(id ? { visionId: String(id) } : {}), openedAt: String(Date.now()) },
        } as never
      }
    />
  );
}
