# Personal calibration layered on verified tracking

The two-person pilot contains repeatable group differences, but depth and distance effects are still too large for automatic metric sizing. Implement bounded manual personal proportions first. Do not use the landmark diagnostic to set rendering values.

Keep XR-Frame Face/pose3d, official face.glb and its full depth shell, original author orientation, asset pivots, hat-opening support and existing offsets/overall scale. Add width/height/depth factors of 0.75..1.25 to the accessory mount only, before author normalization. Identity 1/1/1 reproduces the current dimensions. The reference support point stays fixed; an author yaw of 90 degrees still gets head-facing width/depth adjustment rather than swapped author-axis adjustment.

Maintain one current local user's settings, split into eyewear and headwear. Existing per-item position/overall-size calibration remains separate. A family-wide proportion is a starting correction, not a guarantee that every cloth/hat/earmuff geometry will fit. Saved looks render under the current personal profile; they do not represent separate people.

Use the existing style classes and a visible “个人校准” button above the live camera. Users adjust sliders in preview, explicitly Save to persist, discard unsaved changes, reset one family, or clear both when changing person. Combination sliders follow the currently selected eye/hat family and leave the other unchanged. No raw biometric landmarks or images are stored by the personal calibration store.

Validate pure identity/clamping/storage behavior, draft/confirm/discard/reset and family isolation, combination forwarding, unchanged cap support/author rotation and renderer identity. Keep exact historical byte checks outside the approved additions; protect tracker/head/material code and model binaries. Run the existing full GitHub Actions test and project-check workflow.

Device acceptance: adjust the black baseball cap first from the front, then turn left/right to check crown/temple fit and back clipping. Repeat with glasses, then check multiple imported models and a pair. Save, leave/reopen, and confirm persistence. Phone visual fit and head-shell mismatch must be assessed on-device; passing CI does not prove natural wearing.
