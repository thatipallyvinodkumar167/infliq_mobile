import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { CommentsSheet, type CommentsTarget } from './CommentsSheet';

let show: ((target: CommentsTarget) => void) | null = null;

/** Opens a post's comments over the current screen, which stays open (and playing) behind them. */
export function openComments(target: CommentsTarget) {
  show?.(target);
}

/** Mounted once in the root layout. */
export function CommentsHost() {
  const { isAuthenticated } = useAuth();
  const [target, setTarget] = useState<CommentsTarget | null>(null);
  useEffect(() => {
    show = setTarget;
    return () => {
      show = null;
    };
  }, []);
  const onClose = useCallback(() => setTarget(null), []);
  return <CommentsSheet target={isAuthenticated ? target : null} onClose={onClose} />;
}
