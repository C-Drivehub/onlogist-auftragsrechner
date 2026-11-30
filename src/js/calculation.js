// Fee calculation: commission, insurance (per leg) and driving time.
import {
  COMMISSION_RATE, INSURANCE_BASE_FEE, INSURANCE_RATE_PER_KM, INSURANCE_MAX_PREMIUM, INSURANCE_TAX_RATE,
  TRANSPORTER_TIME_FACTOR, VEHICLE_TRANSPORTER,
} from "./config.js";
import { roundCents, toNumber } from "./format.js";

const LEG_COUNT_ABC_TOUR = 2;

// Each leg of an A-B-C tour becomes its own Onlogist order, so insurance is charged per leg.
export function legKms(order) {
  const total = toNumber(order.onlogistKm);
  if (!order.abcTour) return { kms: [toNumber(order.drivenKm) ?? total ?? 0], defaults: [total ?? 0], splitEstimated: false };
  const known = Array.isArray(order.legKm) && order.legKm.length === LEG_COUNT_ABC_TOUR ? order.legKm.map(toNumber) : [null, null];
  const half = total != null ? total / LEG_COUNT_ABC_TOUR : 0;
  const defaults = [known[0] ?? half, known[1] ?? half];
  const outKm = toNumber(order.drivenKmOut) ?? defaults[0];
  const backKm = toNumber(order.drivenKmBack) ?? defaults[1];
  const splitEstimated = known[0] == null && toNumber(order.drivenKmOut) == null && toNumber(order.drivenKmBack) == null;
  return { kms: [outKm, backKm], defaults, splitEstimated };
}

export function insuranceForLeg(km) {
  const premium = roundCents(Math.min(INSURANCE_BASE_FEE + km * INSURANCE_RATE_PER_KM, INSURANCE_MAX_PREMIUM));
  return roundCents(premium + roundCents(premium * INSURANCE_TAX_RATE));
}

export function deductions(price, kms) {
  const commission = roundCents(price * COMMISSION_RATE);
  const insuranceTotal = roundCents(kms.reduce((sum, km) => sum + insuranceForLeg(km), 0));
  return { price, commission, insuranceTotal, payout: roundCents(price - commission - insuranceTotal) };
}

function drivingMinutes(order) {
  const outMinutes = toNumber(order.routeMinutes) ?? toNumber(order.carMinutes);
  if (!outMinutes) return { minutes: null, fromRoute: false };
  const backMinutes = order.abcTour ? (toNumber(order.routeMinutesReturn) ?? toNumber(order.carMinutesReturn) ?? outMinutes) : 0;
  const timeFactor = order.vehicleType === VEHICLE_TRANSPORTER ? TRANSPORTER_TIME_FACTOR : 1;
  return { minutes: (outMinutes + backMinutes) * timeFactor, fromRoute: toNumber(order.routeMinutes) != null };
}

export function calculate(order) {
  const listPrice = toNumber(order.listPrice);
  const customPrice = toNumber(order.customPrice);
  const price = customPrice ?? listPrice ?? 0;
  const legs = legKms(order);
  const drivenKm = legs.kms.reduce((sum, km) => sum + km, 0);
  const { payout, commission, insuranceTotal } = deductions(price, legs.kms);
  const { minutes, fromRoute } = drivingMinutes(order);
  return { listPrice, customPrice, price, legs, drivenKm, payout, commission, insuranceTotal, minutes, minutesFromRoute: fromRoute,
    perKm: drivenKm ? payout / drivenKm : null };
}
