import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CommentsSheet } from '../components/comments/CommentsSheet';

/** Opens comments from a link, search or the activity page. Posts, Shorts and Vision use openComments(). */
export default function CommentsScreen() {
  const router = useRouter();
  const { postId, commentId } = useLocalSearchParams<{ postId?: string; commentId?: string }>();
  return (
    <CommentsSheet
      target={postId ? { postId, commentId } : null}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/explore-screen' as never))}
    />
  );
}
