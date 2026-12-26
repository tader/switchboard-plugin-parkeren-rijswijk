---
title: Parkeren Rijswijk
services: [parkeren-rijswijk]
---

Switchboard runs the sign-in code in an isolated process. The plugin reads your pass number, password and session cookies so it can renew the session. Switchboard stores these credentials encrypted. The required permissions cover sign-in, overview and history. Starting and stopping parking and managing saved plates are two separate options. An administrator must approve each option before you can enable it on a connection.

Before upgrading, back up the Switchboard database and encryption key. A reviewed offline migration preserves the pass and session. The migrated connection initially permits only the overview and history. Reconnect and enable the desired options to spend credit, end sessions or manage saved plates.

Connect with the pass number and password you use for the [visitor portal](https://parkeren.rijswijk.nl/DVSPortal/). Keep leading zeros. Only grant this connection to clients you trust to spend parking credit, end sessions and read personal data. Plate numbers and permit codes can appear in request logs.

## Find an operation

In **API reference**, search by the visible label or the operation ID. All eight operations use POST. The overview and history requests only read data.

| API reference label | Operation ID | What it does |
|---|---|---|
| Active sessions, balance & saved plates | `getParkingOverview` | Read all passes and their current state with `{}` |
| Start visitor parking | `startParking` | Book a plate for a specific time window |
| Stop parking | `stopParking` | End one session immediately |
| Add or edit a saved plate | `savePlate` | Create or change a bookmark |
| Remove a saved plate | `removePlate` | Delete a bookmark |
| Past parking sessions | `parkingHistory` | Review previous sessions and units used |
| Top-ups and purchases | `topUpHistory` | Review purchase dates, units and amounts |
| Balance transfers | `transferHistory` | Review credit moved between passes |

## Find active parking sessions

Select **Active sessions, balance & saved plates** (`POST /DVSPortal/api/login/getbase`), send `{}` and open `Permits[] → PermitMedias[] → ActiveReservations[]` in the response. An empty array means that pass has no active sessions. Check each pass if you have several.

Each entry includes `LicensePlate.Value`, `ValidFrom`, `ValidUntil`, `Units` and `ReservationID`. The plate name may be empty. Use the reservation ID from this list to stop the matching vehicle.

## Check credit and select a pass

In the overview, choose the right entry under `Permits[].PermitMedias[]`. Copy its numeric `TypeID` to `permitMediaTypeID` and its string `Code` to `permitMediaCode` for all other requests. Preserve leading zeros.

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
