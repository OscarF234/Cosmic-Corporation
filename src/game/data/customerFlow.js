// Traffic targets are per minute; busy parking spaces naturally limit actual arrivals.
export const customerFlow = {
    basePerMinute: 12,
    firstArrivalSeconds: 2,
    advertisingBoost: 3,
    advertisingCost: 75,
    maxAdvertisingLevel: 6
};
