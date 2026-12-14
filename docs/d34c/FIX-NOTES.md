# d34c Canonical head fit

Physical device evidence supplied by user: HONOR MEP-AN00 / Android16, SDK3.17.3, d34b. 51 FPS, 100% valid tracking, ID changes 845/847 events, 42ms event interval. The ID-rollover regression fix is supported by this real-device observation. Model appears at the nose and approximately 6% of face width despite successful 3D tracking.

Root cause: metre-scale assumptions were applied beneath a canonical VK head transform. Official face-detect-3d-glasses example attaches the canonical face GLB at unit scale. Inspected official face bounds are X +-1.004372, Y-.848122..1.890516, Z-1.016646..1.483029. Nose is near Y0/Z1.483. Y-up and Z-front match the cap, but old cap scale .093 and mouth offset .058 do not match these units. With the user's 65% size setting, old cap width/face width is about 6.0%, consistent with the screenshot.

Fix: hat-calibration-2 default mouth [0,1.20,.05], cap scale [1.10,.93,1.05]. Mouth width2.2 versus canonical face width2.0087, crown top2.153 versus head top1.8905. Cap local geometry and cloth meshes are unchanged. Canonical head-unit ellipsoid depth proxy replaces the obsolete metre proxy. Standard 3D pose rotation is retained. No head-attached 2D sticker is substituted for the GLB.

Legacy calibration-1 is obsolete and resets to new default calibration. A reset marker causes the 3D page to reset the old user scale/offset/rotation once, then clears the marker before subsequent save. The screenshot's 65% scale therefore does not carry into the new fit. Names/style selections/personal plans are retained; old hat positioning is intentionally recalibrated.

Official face GLB was inspected locally only; it is not included in this deliverable or used by the runtime. Source URL/hash/numeric bounds are recorded in canonical-reference.json. Runtime occluder is our own approximate ellipsoid, not a patient mesh.

Verification: local unit tests, referenced assets, package budgets, native GLB/canonical proxy front and yaw40 inspection, camera-free synthetic tracking. Native screenshots explicitly use synthetic pose and a visible grey diagnostic proxy; these are not physical-device images. User physical-device fitting of d34c remains PENDING RETEST. Generic cap, ellipsoid proxy and absence of hair segmentation limit photorealism; natural fit at large yaw/pitch and bulky hairstyles requires device evaluation.

No new uploads or publication. QR generation is preview only. Prior d34a/d34b reports remain historical; latest evidence is here.
