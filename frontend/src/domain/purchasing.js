/** More than 10% above the ordered quantity needs a manager. */
export function overDelivered(ordered, received) {
  // Written as whole numbers (received / ordered > 1.1) to avoid rounding surprises.
  return received * 10 > ordered * 11
}
