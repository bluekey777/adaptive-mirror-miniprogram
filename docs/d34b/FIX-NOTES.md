# d34b Face acquisition hotfix

User device evidence: HONOR MEP-AN00, Android16, SDK3.17.3. 2D FPS45, 3D FPS41; both ACQUIRING/reset and 0% tracking. It confirms camera rendering and acquisition stall, but does not directly expose raw anchor IDs or transforms.

Reproduced regression: three spatially stable single-face detections with changing native IDs never acquired. New test FAILED before the fix and PASSED after it. Initial confirmation now uses geometric continuity; native IDs must first be stable for three samples before being used as identity continuity hints. Rollover IDs do not reset the filter. A previously stable ID change, position jump, multiple faces and sustained loss still reset or hide. This is spatial association, not biometric identity verification.

New folded diagnostics: accepted/received events, acquisition samples, ID-change count, event interval, reason. 3D raw-pose availability is reported independently from successful acquisition. Only aggregate runtime data; no face images, coordinates or identifiers persisted.

Physical-device fix verification: PENDING USER RETEST. Simulator clock check measured 123ms wall-clock vs 124.03 performance-clock units. No physical clock unit difference has been verified; clock code remains unchanged. d34a reports/screen captures are historical baseline evidence, not proof that this hotfix passed on a phone.

Native hotfix tests inject synthetic anchors and do NOT enable a real camera. QR preview is authorized; no experience-version upload or publishing. See native-hotfix-checks.json, unit-test.log and static-check.log.
