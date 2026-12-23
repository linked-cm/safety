---
"@linked.cm/safety": major
---

Support Linked Core 3. Requires `@_linked/core` ^3.0.0 and `@_linked/xsd` ^2.0.0. 1.x remains for core 2.

The ontology is registered by `ontologies/index`, and the package no longer registers the `safety` prefix: an app lists it in its own prefix map (`linked prefixes`). Removed: `ontologies/safety.data`, `ontologies/safety.register` and `linkedOntology` (now `registerOntologies`). Term and shape IRIs, stored records and every other export are unchanged.

Fixed: `createReport`, `updateReportStatus`, `createBlock`, `muteSubject`, `muteContentLabel`, `createRestriction`, `liftRestriction` and `migrateLegacySafetySnapshot` passed dates as strings, which core refuses, so nothing was stored. Dates read back from the store are now returned as the ISO strings the types promise, and `listSafetyReports` sorts them newest first.
