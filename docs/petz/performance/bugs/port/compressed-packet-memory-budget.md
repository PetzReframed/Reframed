# Compressed packets were missing from the transfer memory budget

JPEG XL resource loading holds the compressed packet while allocating its reconstructed file.
The transfer queue counted only the reconstructed size against its 48 MiB admission budget.
Several transfers could therefore hold substantially more live input and output buffers than the budget represented.

The [application loader](../../../../../web/petz/native-application-loader.js) now charges both sizes
before starting a transfer and releases that charge when the transfer finishes. Small plain files retain
their four-connection limit. One oversized file can run alone so that it can still load. The budget
does not include resident resources or codec scratch space.

The [loader regression](../../../../../tests/petz/native-application-loader.test.mjs) advertises two
20 MiB reconstructed files with 16 MiB packets and leaves their requests pending. Only one compressed
request may start, while both plain requests fit. Cancellation releases the pending requests without
allocating the advertised buffers. The full loader test file passes in Node.

This corrects an undercount relevant to WebKit asset-buffer allocation failures. It does not establish
the total memory available to WebKit or prove that all native Linux startup allocation failures are resolved.
The installed application still needs its native-platform smoke check.
