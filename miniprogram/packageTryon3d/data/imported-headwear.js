// User-supplied models reuse the existing baseball cap component and mount.
// No changes to verified-eyewear, verified-headwear, tracking, depth or UI motion.
// Each profile is model-specific author-space calibration, not a phone-fit claim.
const ITEMS = [
  {
    "id": "lavender-visor",
    "name": "淡紫色空顶帽",
    "category": "headwear",
    "kind": "hat",
    "regions": [
      "forehead"
    ],
    "swatch": "#b0a0c5",
    "mode": "live",
    "assetPath": "/packageHeadwearA/assets/lavender-visor.glb",
    "assetPackage": "packageHeadwearA",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        0,
        0.16213,
        -0.16767
      ],
      "openingWidth": 0.73,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 2.95,
      "rotation": [
        15,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        -0.08,
        -0.1
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.88,
        0.12
      ],
      "rotationOffset": [
        15,
        0,
        0
      ],
      "scale": [
        2.95,
        2.95,
        2.95
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "navy-baseball",
    "name": "藏蓝棒球帽",
    "category": "headwear",
    "kind": "hat",
    "regions": [
      "forehead"
    ],
    "swatch": "#26364c",
    "mode": "live",
    "assetPath": "/packageHeadwearA/assets/navy-baseball.glb",
    "assetPackage": "packageHeadwearA",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        0,
        0.075,
        -0.11
      ],
      "openingWidth": 0.7,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 3.10,
      "rotation": [
        0,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        -0.08,
        -0.1
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.88,
        0.12
      ],
      "rotationOffset": [
        0,
        0,
        0
      ],
      "scale": [
        2.9,
        2.9,
        2.9
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "straw-navy-bow",
    "name": "藏蓝蝴蝶结草帽",
    "category": "headwear",
    "kind": "hat",
    "regions": [
      "forehead"
    ],
    "swatch": "#d2c4a2",
    "mode": "live",
    "assetPath": "/packageHeadwearA/assets/straw-navy-bow.glb",
    "assetPackage": "packageHeadwearA",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        -0.02,
        0.2,
        -0.05
      ],
      "openingWidth": 0.57,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 3.8,
      "rotation": [
        0,
        90,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        0.04,
        0.08
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        1,
        0.3
      ],
      "rotationOffset": [
        0,
        90,
        0
      ],
      "scale": [
        3.8,
        3.8,
        3.8
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "olive-sunhat",
    "name": "米色宽檐遮阳帽",
    "category": "headwear",
    "kind": "hat",
    "regions": [
      "forehead"
    ],
    "swatch": "#777460",
    "mode": "live",
    "assetPath": "/packageHeadwearA/assets/olive-sunhat.glb",
    "assetPackage": "packageHeadwearA",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        0,
        0.43551,
        0.0523
      ],
      "openingWidth": 0.68,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 2.85,
      "rotation": [
        40,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        -0.08,
        -0.1
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.88,
        0.12
      ],
      "rotationOffset": [
        40,
        0,
        0
      ],
      "scale": [
        2.9853,
        2.9853,
        2.9853
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "gray-pillbox",
    "name": "藕粉色筒帽",
    "category": "headwear",
    "kind": "hat",
    "regions": [
      "forehead"
    ],
    "swatch": "#928c91",
    "mode": "live",
    "assetPath": "/packageHeadwearA/assets/gray-pillbox.glb",
    "assetPackage": "packageHeadwearA",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        -0.04,
        0.19056,
        -0.14348
      ],
      "openingWidth": 0.78,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 2.35,
      "rotation": [
        -20,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        -0.08,
        -0.1
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.88,
        0.12
      ],
      "rotationOffset": [
        -20,
        0,
        0
      ],
      "scale": [
        2.6026,
        2.6026,
        2.6026
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "black-newsboy",
    "name": "黑色报童帽",
    "category": "headwear",
    "kind": "hat",
    "regions": [
      "forehead"
    ],
    "swatch": "#252525",
    "mode": "live",
    "assetPath": "/packageHeadwearB/assets/black-newsboy.glb",
    "assetPackage": "packageHeadwearB",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        0,
        0.0645,
        -0.06587
      ],
      "openingWidth": 0.74,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 2.95,
      "rotation": [
        5,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        -0.08,
        -0.1
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.88,
        0.12
      ],
      "rotationOffset": [
        5,
        0,
        0
      ],
      "scale": [
        2.7432,
        2.7432,
        2.7432
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "khaki-headband",
    "name": "卡其色发带",
    "category": "headwear",
    "kind": "headband",
    "regions": [
      "forehead",
      "side"
    ],
    "swatch": "#b5a58f",
    "mode": "live",
    "assetPath": "/packageHeadwearB/assets/khaki-headband.glb",
    "assetPackage": "packageHeadwearB",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        0,
        0.2,
        -0.03
      ],
      "openingWidth": 0.9,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 2.2556,
      "rotation": [
        0,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        0,
        -0.04
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.96,
        0.18
      ],
      "rotationOffset": [
        0,
        0,
        0
      ],
      "scale": [
        2.2556,
        2.2556,
        2.2556
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "blue-headband",
    "name": "蓝色发带",
    "category": "headwear",
    "kind": "headband",
    "regions": [
      "forehead",
      "side"
    ],
    "swatch": "#70879b",
    "mode": "live",
    "assetPath": "/packageHeadwearB/assets/blue-headband.glb",
    "assetPackage": "packageHeadwearB",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        0,
        0.55,
        0
      ],
      "openingWidth": 0.9,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 2.2556,
      "rotation": [
        90,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        0,
        -0.04
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.96,
        0.18
      ],
      "rotationOffset": [
        90,
        0,
        0
      ],
      "scale": [
        2.2556,
        2.2556,
        2.2556
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "khaki-bucket",
    "name": "卡其色渔夫帽",
    "category": "headwear",
    "kind": "hat",
    "regions": [
      "forehead"
    ],
    "swatch": "#b6ad95",
    "mode": "live",
    "assetPath": "/packageHeadwearB/assets/khaki-bucket.glb",
    "assetPackage": "packageHeadwearB",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y after normalization",
      "front": "+Z after normalization",
      "pivot": [
        0.01,
        0.18,
        0.005
      ],
      "openingWidth": 0.73,
      "pivotEvidence": "Geometry-derived opening support after root rotation; see docs/imported-headwear/manifest.json. Initial fit checked against the same official face.glb; phone validation still required."
    },
    "normalizationProfile": {
      "scale": 2.80,
      "rotation": [
        0,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [0, 0.06, 0.1],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.98,
        0.32
      ],
      "rotationOffset": [
        0,
        0,
        0
      ],
      "scale": [
        3,
        3,
        3
      ],
      "lensMeshIndices": []
    }
  },
  {
    "id": "rose-earmuffs",
    "name": "粉色耳包",
    "category": "headwear",
    "kind": "earmuffs",
    "regions": [
      "side"
    ],
    "swatch": "#c79d9c",
    "mode": "live",
    "assetPath": "/packageHeadwearB/assets/rose-earmuffs.glb",
    "assetPackage": "packageHeadwearB",
    "thumbnail": null,
    "provider": "local-xr",
    "templateId": null,
    "assetRevision": "user-headwear-20261011",
    "source": "user-provided optimized-models.zip",
    "license": "user-provided; no separate third-party license supplied",
    "availability": "integrated-awaiting-phone-fit",
    "verifiedPath": "verified-headwear",
    "anchorType": "headwear-cranium",
    "assetCoordinateProfile": {
      "unit": "author units after original GLB root +90 degree X rotation",
      "up": "+Y",
      "front": "+Z",
      "pivot": [
        -0.01,
        0.24,
        0.005
      ],
      "openingWidth": 0.83,
      "pivotEvidence": "Ear cup centers and crown band support measured from this model. Reuses the unchanged headwear renderer; the catalog residual places support beside the ears, rather than at the cap opening."
    },
    "normalizationProfile": {
      "scale": 2.55,
      "rotation": [
        0,
        0,
        0
      ]
    },
    "fitProfile": {
      "relativeScale": 1,
      "positionResidual": [
        0,
        -0.76,
        -0.07
      ],
      "rotationResidual": [
        0,
        0,
        0
      ],
        "pitchCompensation": 0.8
    },
    "occlusionProfile": {
      "strategy": "upper-cranium",
      "lensMeshIndices": []
    },
    "calibrationProfile": {
      "anchorType": "headwear-cranium",
      "positionOffset": [
        0,
        0.2,
        0.15
      ],
      "rotationOffset": [
        0,
        0,
        0
      ],
      "scale": [
        2.55,
        2.55,
        2.55
      ],
      "lensMeshIndices": []
    }
  }
];
module.exports = { ITEMS };
