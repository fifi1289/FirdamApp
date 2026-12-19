import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';

/** How long the splash may wait for a newer version before carrying on. */
const WAIT_MS = 4000;

/**
 * On launch, while the logo shows, get the newest version of the app and restart into it.
 * Without this, someone who just installed Firdam from the store sees the version that
 * was in the store build (weeks old) until they open the app a second time.
 * Gives up after a few seconds on a slow connection; the update then applies next time.
 * Returns true while it is still checking.
 */
export function useNewestUpdate(): boolean {
  const [checking, setChecking] = useState(() => !__DEV__ && Updates.isEnabled);
  useEffect(() => {
    if (!checking) return;
    let timedOut = false;
    const giveUp = setTimeout(() => {
      timedOut = true;
      setChecking(false);
    }, WAIT_MS);
    (async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (check.isAvailable) {
          await Updates.fetchUpdateAsync();
          if (!timedOut) {
            await Updates.reloadAsync();
            return;
          }
        }
      } catch {
        // Offline or the update server is unreachable: carry on with this version.
      }
      clearTimeout(giveUp);
      setChecking(false);
    })();
    return () => clearTimeout(giveUp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return checking;
}
