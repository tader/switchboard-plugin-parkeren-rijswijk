# Parkeren Rijswijk

Switchboard plugin for visitor parking in Rijswijk. See the [connection and API guide](plugins/parkeren-rijswijk/docs/parking.md).

This independent integration uses the visitor portal's web API. It is not affiliated with the municipality.

## Isolated sign-in

Use a Switchboard release with isolated authentication adapters. See the [connection guide](plugins/parkeren-rijswijk/docs/parking.md) for permissions and upgrade requirements. Older servers cannot load this manifest safely.

With previous release tags available, run `SWITCHBOARD_CORE=/path/to/compatible/checkout node scripts/upgrade.mjs` from the repository root. This uses synthetic sign-ins and a temporary database. It checks the encrypted session, connection identity, access rules and renewal without calling the live API.
