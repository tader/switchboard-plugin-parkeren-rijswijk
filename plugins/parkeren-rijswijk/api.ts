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
const name = { type: 'string', nullable: true, description: 'Bookmark label. Match LicensePlate.Name when saving.' };

function operation(operationId: string, summary: string, properties: Record<string, object>, required = Object.keys(properties)) {
  return { post: {
    operationId, summary,
    description: 'Check ErrorMessage even on HTTP 200. Use getParkingOverview for the permit media TypeID and Code. History pages start at 1.',
    requestBody: { required: true, content: { 'application/json': {
      schema: { type: 'object', additionalProperties: false, properties, ...(required.length ? { required } : {}) },
    } } },
    responses: { '200': { description: 'Portal result. Verify changes with getParkingOverview.' } },
  } };
}

export const routes = {
  'login/getbase': operation('getParkingOverview', 'Read Permits[].PermitMedias[] for Balance, ActiveReservations and LicensePlates. UnitFormat 3 means minutes of credit.', {}),
  'reservation/create': operation('startParking', 'Start paid visitor parking. Confirm the plate and time range before booking.',
    { ...media, LicensePlate: plate, DateFrom: date, DateUntil: date }),
  'reservation/end': operation('stopParking', 'End the selected active parking session immediately.',
    { ...media, ReservationID: integer }),
  'permitmedialicenseplate/upsert': operation('savePlate', 'Save or edit a bookmark without booking parking.',
    { ...media, licensePlate: plate, updateLicensePlate: { type: 'string', nullable: true, description: 'Original plate value for edits, null for a new bookmark.' }, name }),
  'permitmedialicenseplate/remove': operation('removePlate', 'Remove a bookmark by current plate value and label.',
    { ...media, licensePlate: text, name }),
  'history/reservations': operation('parkingHistory', 'List past parking sessions and units used.', page),
  'history/upgrades': operation('topUpHistory', 'List credit purchases with amounts and units.', page),
  'history/movebalances': operation('transferHistory', 'List balance transfers.', page),
};

export const openapi = {
  openapi: '3.0.3', info: { title: 'Parkeren Rijswijk', version: '1' },
  servers: [{ url: origin }],
  paths: Object.fromEntries(Object.entries(routes).map(([path, value]) => [prefix + path, value])),
};
