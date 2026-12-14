# Existing Face/pose3d landmark feasibility check

A visible “个人适配测试” button on the welcome page opens the live camera test directly. The live try-on page also has this button above its camera. Neither requires debug=1. These additions preserve the ordinary UI and animations outside the explicit test controls.

Scope: retain the current XR-Frame Face tracker, pose3d, official face.glb, depth occlusion, catalog calibration, accessory mounts and normal UI. This change adds an opt-in read-only test. It does not enable personal automatic sizing.

## Confirmed from interface and source

The current scenes already expose ARTracker.getPosition for indices 0..105 while arActive is true. The published typings only document relativeToTracker as effective for pose3d:false. They do not guarantee that pose3d landmarks preserve individual anatomy or yield physical millimetres. ARTracker.score is documented for Body/Hand, so this probe does not use it as face confidence.

Source: https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.xr-frame.d.ts (ARTracker, Transform, Matrix4).
The file contains an old pose3d availability comment; that alone does not establish support status for the project's current phone/runtime.

Matrix4.toArray, createFromArray, inverse and transformPoint are public methods. The probe copies the read-only head world matrix before inversion. It never calls setData on tracking, head, materials or accessory transforms.

## Measurements and interpretation

Each accepted window needs 20 consecutive complete 106-point reads at up to 10 Hz, with a 6-second timeout. Missing points or tracking loss resets the window. Scene stop, page hide/unload and closing diagnostics cancel sampling. Developer bench/simulated pose is excluded.

For each frame, all 5565 indexed pair distances are divided by their RMS. The difference between these normalized signatures ignores translation, rigid rotation and uniform scale. This can distinguish some proportion changes from a person merely moving closer. It deliberately discards absolute size: it cannot decide that one person has a larger head if only overall scale differs.

Height/width and depth/width use the full point-cloud bounds after applying the inverse official-head world transform. These are exploratory facial-cloud ratios, not named anatomical measurements. The calculation assumes pose3d getPosition yields world coordinates; public documentation does not settle this assumption. A strongly pose-dependent ratio can indicate a coordinate mismatch, perspective effects or unstable landmarks. Do not feed these values into fitting before checking that assumption on-device. Nonuniform head transforms can also affect ratios.

Within-window shapeNoise measures fluctuation of normalized distance signatures. Comparison shapeDifference is the RMS difference between window means. No pass/fail threshold or claim of individual reconstruction is generated. Stable points may still be a fixed canonical face.

## Device protocol

1. Open normal real-device preview. On the welcome page tap **个人适配测试** (under 进入外观管理). Alternatively tap **个人适配测试** above the live try-on camera. No debug query flag is needed. Keep the existing head scale and accessory unchanged.
2. The current group and short instruction appear below the camera. Tap **记录一次（约 2 秒）** once and hold a frontal neutral expression until it finishes. The group advances automatically after a successful window: A closer → A farther → A repeat closer → B closer → B farther → B repeat closer.
3. A/B are two anonymous participants using the same phone, lighting and neutral expression. Only change distance for the farther groups, keeping the full face visible.
4. The list shows which groups are recorded. The group selector lets you replace one group; rerecording replaces its previous window without inflating the six-group total. Tracking failures retain attempt statistics for troubleshooting.
5. Tap **生成总体结果**, then **复制总体结果** and send the copied text. It includes group counts, missing groups, aggregate per-window metrics, comparisons and up to 30 sampling attempts. Partial or entirely failed captures can still generate an explicitly incomplete result. New captures invalidate the previous generated result.
6. Compare samePersonDistance/personBDistance and samePersonRepeat/personBRepeat with differentPeople and differentPeopleRepeat. A useful signal must recur between people and exceed both same-person variation and within-window noise. Near-zero differences for everyone are consistent with a canonical face; large far/near differences undermine automatic fitting. The screen shows normalized differences as percentages; they are not anatomical error percentages or a validated pass/fail score.
7. Two people are a pilot. Broader phone/person/lighting and side-view wearing checks are needed before enabling automatic proportion adjustment. Small controlled head turns can subsequently check the exploratory head-relative ratios.

Raw points and distance signatures are kept only in page memory. Page unload or Clear removes them; no file, storage or network upload is used. Explicit Copy exports aggregate statistics and bounded attempt metadata only. The generated report is kept in page memory; copy it before leaving the page. Fitting behavior and existing animation code remain unchanged.

## What remains unverified

No actual phone/person sample was available during the source/math verification. CI tests establish invariance of the diagnostic computation, read-only access, lifecycle cleanup and preservation of the previous implementation. They cannot prove the SDK retains individual shape.

Even if facial proportions prove useful, these points alone do not measure crown, occiput, ear anatomy or hair volume. The next compatible improvement would be bounded optional per-person accessory proportions/offsets on top of existing mounts, with per-asset defaults and manual confirmation. A small manually saved personal calibration is a viable fallback if landmark data contain too little usable individuality.
