export const origin = 'https://parkeren.rijswijk.nl';
export const prefix = '/DVSPortal/api/';

const text = { type: 'string', minLength: 1 };
const integer = { type: 'integer', minimum: 1 };
const date = { type: 'string', format: 'date-time', description: 'ISO 8601 with explicit offset for the parking date in Europe/Amsterdam.' };
const media = { permitMediaTypeID: integer, permitMediaCode: text };
const plate = {
  type: 'object', required: ['Value'], additionalProperties: false,
  properties: { Value: text, Name: { type: 'string', nullable: true } },
};
const page = { ...media, page: { ...integer, default: 1 } };
const name = { type: 'string', nullable: true, description: 'Bookmark label. Match licensePlate.Name when saving.' };

const samplePass = { permitMediaTypeID: 1, permitMediaCode: 'EXAMPLE' };
const samplePlate = { Value: 'AB12CD', Name: 'Guest' };
const passHelp = 'Replace the sample pass fields with TypeID and Code from the same Permits[].PermitMedias[] entry in getParkingOverview. Keep leading zeros in Code.';
const verify = 'Check getParkingOverview after the change. If the result is unclear, verify it in the portal before retrying.';

function operation(
  operationId: string, tag: string, summary: string, details: string,
  properties: Record<string, object>, example: Record<string, unknown>, result: string,
) {
  const required = Object.keys(properties);
  const description = [
    operationId + ' — ' + details,
    ...(required.length ? [passHelp] : []),
    'Check ErrorMessage even on HTTP 200.',
  ].join('\n');
  return { post: {
    operationId, tags: [tag], summary, description,
    requestBody: { required: true, content: { 'application/json': {
      example, schema: { type: 'object', additionalProperties: false, properties, ...(required.length ? { required } : {}) },
    } } },
    responses: { '200': { description: result } },
  } };
}

function history(id: string, summary: string, details: string) {
  return operation(id, 'Parking & transaction history', summary,
    details + ' Start with page 1. Read Items and advance Page up to TotalPages. TotalItems counts all results.',
    page, { ...samplePass, page: 1 }, 'Items, Page, TotalPages and TotalItems. ' + details);
}

export const routes = {
  'login/getbase': operation('getParkingOverview', 'Parking', 'Active sessions, balance & saved plates',
    'Send {} to list active parking sessions. Open Permits[] → PermitMedias[] → ActiveReservations[]. An empty list means no active sessions on that pass.\n' +
    'Read LicensePlate.Value, ValidFrom, ValidUntil and Units. Use ReservationID to stop a session.\n' +
    'Each pass also includes LicensePlates (saved bookmarks), Balance (remaining credit), TypeID and Code. For UnitFormat 3, divide Balance by 60 for hours.',
    {}, {}, 'Permits with pass balances, saved license plates and active reservations.'),
  'reservation/create': operation('startParking', 'Parking', 'Start visitor parking',
    'This spends parking credit. Confirm the zone and LicensePlate.Value, check for an existing session and replace both dates using Amsterdam time with the correct UTC offset. ' + verify,
    { ...media, LicensePlate: plate, DateFrom: date, DateUntil: date },
    { ...samplePass, LicensePlate: samplePlate, DateFrom: '2030-07-01T10:00:00.000+02:00', DateUntil: '2030-07-01T11:00:00.000+02:00' },
    'Check ActiveReservations for the new session.'),
  'reservation/end': operation('stopParking', 'Parking', 'Stop parking',
    'End parking immediately. Match the plate in ActiveReservations and copy its numeric ReservationID. ' + verify,
    { ...media, ReservationID: integer }, { ...samplePass, ReservationID: 123 },
    'Check that the session has left ActiveReservations.'),
  'permitmedialicenseplate/upsert': operation('savePlate', 'Saved license plates', 'Add or edit a saved plate',
    'Save a bookmark without booking parking. For a new plate set updateLicensePlate to null. To edit, use the original LicensePlates entry’s Value there. Supply the new licensePlate.Value and repeat licensePlate.Name in name. ' + verify,
    { ...media, licensePlate: plate, updateLicensePlate: { type: 'string', nullable: true, description: 'Original plate value for edits, null for a new bookmark.' }, name },
    { ...samplePass, licensePlate: samplePlate, updateLicensePlate: null, name: samplePlate.Name },
    'Check LicensePlates for the saved value and name.'),
  'permitmedialicenseplate/remove': operation('removePlate', 'Saved license plates', 'Remove a saved plate',
    'Delete a bookmark without ending parking. Copy Value and Name from LicensePlates into licensePlate and name. Send the plate as a string. ' + verify,
    { ...media, licensePlate: text, name }, { ...samplePass, licensePlate: samplePlate.Value, name: samplePlate.Name },
    'Check that the bookmark has left LicensePlates.'),
  'history/reservations': history('parkingHistory', 'Past parking sessions',
    'Review previous sessions by LicensePlate, ValidFrom, ValidUntil and Units used.'),
  'history/upgrades': history('topUpHistory', 'Top-ups and purchases',
    'Review credit purchases by UpgradeDate, Units added and Amount paid.'),
  'history/movebalances': history('transferHistory', 'Balance transfers',
    'Review credit moved between passes. An empty Items list on page 1 means no transfers were returned.'),
};

export const openapi = {
  openapi: '3.0.3', info: { title: 'Parkeren Rijswijk', version: '1' },
  servers: [{ url: origin }],
  paths: Object.fromEntries(Object.entries(routes).map(([path, value]) => [prefix + path, value])),
};
