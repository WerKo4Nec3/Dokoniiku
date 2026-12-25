import type { JourneyResult } from "@/types";

// Just the trip itself. A saved journey also carries the traveller's own
// record (status, date, review, check-ins), which must not travel along when
// the trip is saved again or handed to somebody else.
export function plainJourney(journey: JourneyResult): JourneyResult {
  return {
    id: journey.id,
    createdAt: journey.createdAt,
    direction: journey.direction,
    start: journey.start,
    prefecture: journey.prefecture,
    destination: journey.destination,
    weather: journey.weather,
    estimatedBudget: journey.estimatedBudget,
    estimatedTravelTime: journey.estimatedTravelTime,
    distanceKm: journey.distanceKm,
    people: journey.people,
    transport: journey.transport,
    transfer: journey.transfer,
    isMock: journey.isMock,
    ...(journey.nights ? { nights: journey.nights, lodging: journey.lodging } : {}),
  };
}

// About 1 km: enough for "from around here", not for "from my front door".
const blur = (degrees: number) => Math.round(degrees * 100) / 100;

// The copy a friend gets: no record, and no exact starting point (it may be
// the sender's home, picked with 現在地).
export function journeyForFriend(journey: JourneyResult): JourneyResult {
  const plain = plainJourney(journey);
  return {
    ...plain,
    start: {
      ...plain.start,
      latitude: blur(plain.start.latitude),
      longitude: blur(plain.start.longitude),
    },
  };
}
