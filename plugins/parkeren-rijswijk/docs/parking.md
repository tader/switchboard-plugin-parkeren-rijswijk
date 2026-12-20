---
title: Parkeren Rijswijk
services: [parkeren-rijswijk]
---

Connect with the pass number and password you use for the [visitor portal](https://parkeren.rijswijk.nl/DVSPortal/). Keep leading zeros. Only grant this connection to clients you trust to spend parking credit, end sessions and read personal data. Plate numbers and permit codes can appear in request logs.

## Check credit and active sessions

Call `getParkingOverview` with `{}`. Choose the right entry under `Permits[].PermitMedias[]`. Copy its numeric `TypeID` to `permitMediaTypeID` and its string `Code` to `permitMediaCode` for all other requests. Preserve leading zeros.

Read `Balance` using the parent permit's `UnitFormat`. For format 3, 150 means 2 hours and 30 minutes. Format 4 also counts minutes. Format 0 counts euro cents. The permit's `UnitPrice` is the price per unit.

## Start and stop parking

Check `ActiveReservations` first. Confirm the vehicle, zone, available credit and paid time window. For `startParking`, replace all sample values with your own and use the correct Amsterdam offset for each date.

```json
{
  "permitMediaTypeID": 1,
  "permitMediaCode": "EXAMPLE",
  "LicensePlate": { "Value": "AB12CD" },
  "DateFrom": "2030-07-01T10:00:00.000+02:00",
  "DateUntil": "2030-07-01T11:00:00.000+02:00"
}
```

For `stopParking`, send the two permit fields and the numeric `ReservationID` of the matching active session. Check the plate before stopping.

The portal can return an `ErrorMessage` with HTTP 200. After any change, refresh the overview and verify the result. If the response is unclear or times out, check the portal before retrying. Confirm parking is active before leaving the vehicle.

## Manage saved plates

Read `LicensePlates` on the selected pass. To add a bookmark with `savePlate`, send the two permit fields plus `"licensePlate": {"Value":"AB12CD","Name":"Guest"}`, `"name":"Guest"` and `"updateLicensePlate":null`. To edit, use the original plate string for `updateLicensePlate` and supply the new value and label. For `removePlate`, send both permit fields, the current plate string as `licensePlate` and its current `name`. Bookmark changes are separate from reservations.

## Review history

Use `parkingHistory` for sessions, `topUpHistory` for purchases or `transferHistory` for moved credit. Supply both permit fields and `page` starting at 1. Read `Items` and continue up to `TotalPages`. You cannot buy or transfer credit through this plugin.
