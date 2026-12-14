# d35a Realtime comparison implementation plan

Goal: continuous camera comparison of two original 3D sample hats, explicit user choice and local config-only persistence. Preserve trial/presentation and existing photo/2D features.

Architecture: retain VK native TRS -> per-model calibration -> per-style user adjustment; load both GLBs into one XR scene, show only selected model. Original depth-only proxy remains independent. Do not retune filtering without device evidence.

1. Add model registry and original bucket GLB with common mouth-origin/Y-up/Z-front convention. Test independent calibration and legacy migration before implementation.
2. Extend current XR component to load/select both models without restarting session, report missing-pose state accurately and wait after normal face loss. Add bounded opt-in diagnostics in memory; no photos, matrices or biometric records in persistent storage.
3. Add live A/B switching and optional three-step guide in existing 3D page. Save an explicitly selected primary and optional different backup as one atomic local plan. Test failed writes, restoration and config allowlists.
4. Verify original tests plus regression tests, static resources, actual native simulator rendering and package extraction. Deliver complete ZIP and fresh phone preview QR. Simulator/inspection tests are not physical-device evidence.

Review focus: async model load after detach; missing 3D transform despite valid face bbox; switching models keeps session and preserves independent adjustments; persisted comparison rejects invalid/duplicate choices; presentation/trial and old plans still work. No clinical efficacy or ten-minute completion claim.
