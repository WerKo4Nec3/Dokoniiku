import { stopLiveShare } from "@/lib/live";
import { storeActiveTrip } from "@/lib/storage/activeTrip";
import { clearRecentJourneys } from "@/lib/storage/recentJourneys";

// What this device keeps on behalf of the signed-in account (all of it also
// lives in the cloud). Dropped on sign-out, or the next account to sign in
// here would take over the previous one's open trip and history.
export function clearAccountDataOnDevice() {
  stopLiveShare();
  storeActiveTrip(null);
  clearRecentJourneys();
}
