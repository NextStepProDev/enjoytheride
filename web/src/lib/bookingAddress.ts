/**
 * The street line of a booking: street, house number and, when there is one,
 * the flat — "Mickiewicza 12/3". A booking from before the split (and one
 * Agata types in the panel) holds the number inside `street`; it shows as it is.
 * One place for the contract, the email to Agata and the export.
 */
export function streetLine(parts: {
  street?: string | null
  houseNumber?: string | null
  apartmentNumber?: string | null
}): string {
  const house = parts.houseNumber?.trim()
  const flat = parts.apartmentNumber?.trim()
  const number = house ? (flat ? `${house}/${flat}` : house) : ''
  return [parts.street?.trim(), number].filter(Boolean).join(' ')
}
