# GLib 0.18.5 backport

The Linux desktop depends on GTK 0.18, which requires GLib 0.18. This directory contains the published `glib-0.18.5.crate` with SHA-256 `233daaf6e83ae6a12a52055f568f9d7cf4671dabb78ff9560ab6da230ce00ee5`. The original copyright notices and license are in `COPYRIGHT` and `LICENSE`. [Crate archive](https://static.crates.io/crates/glib/glib-0.18.5.crate)

The only source change is in `src/variant_iter.rs`. It passes a mutable output pointer to GLib when reading a string from a variant. This applies the upstream fix for RUSTSEC-2024-0429 to the 0.18 API, matching Debian's backport. Remove the Cargo override once the desktop dependency graph accepts a patched release. [RustSec advisory](https://rustsec.org/advisories/RUSTSEC-2024-0429.html) · [Upstream fix](https://github.com/gtk-rs/gtk-rs-core/pull/1343) · [Debian backport](https://sources.debian.org/patches/rust-glib-0.18/0.18.5-7/0007-glib-fix-UB-in-VariantStrIter-impl_get.patch/)
