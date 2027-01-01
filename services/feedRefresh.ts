/** Lets other screens ask Home to reload, for example after publishing a post. */
let stale = false;

export function markHomeFeedStale(): void {
  stale = true;
}

export function takeHomeFeedStale(): boolean {
  const was = stale;
  stale = false;
  return was;
}
