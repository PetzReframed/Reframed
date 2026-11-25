# Wild West pump pushes passing pets down to its base

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Wild West floor map puts a much lower floor under the pump, so a pet walking past it is pulled down to the pump's base. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original Wild West surface map puts a much lower floor beneath the pump:
`SRF/WILDWEST` columns 12–39 (x96–319, eight pixels per column) have horizons
624–688, while both adjoining columns are 344. The original floor query
`4afd20..4afd97` uses the foot's x coordinate alone. Frame constraints
`485e20..486180` move the entire pet down by the largest positive foot-to-floor
difference. A controlled native walking goal reproduces a 174-pixel jump when
one foot reaches x318/y450 (floor624) while another remains at x328/y450
(floor344). This behavior comes from the original map and executable logic.

Reframed continues the adjoining floor at 344 through those 28 columns when
Wild West loads, then invalidates the cached average horizon. All other
columns, surface materials, artwork and the separate original ledge remain
unchanged. Unloaded maps and maps with different dimensions are left alone.
The installed environment file is never rewritten.

The pump also uses scene depth instead of its original fixed background depth
of −50000. Its handle, trough and water retain their native relationships and
share the assembly's depth, so passing pets can appear behind it. All four
parts request depth sorting after each normal update; this lets overlapping
pets cross between foreground and background instead of retaining an earlier
order. Pets using the exact Wild West ledge in states 47, 48 or 49 are placed after the pump
assembly in the final draw order. This changes rendering only: physical
references and state transitions remain native. A promoted pet is marked for
sorting again so leaving the ledge restores ordinary depth ordering.

The focused component suite passes 51 tests without skips, including the
original-resource map comparison, query boundaries, cache invalidation,
assembly sorting and ledge transitions. MAIN and WORKER browser checks pass
walking behind the pump and mouse drops, with zero downward constraint
correction and correct supported-pet ordering. Both finish native Close with
zero owners and unchanged source pins. See [pump passage tests](../../../testing/rooms-circus-and-wild-west.md#wild-west-pump-passage)
for the bounded evidence and controlled walking setup.
