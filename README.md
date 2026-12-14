# Adaptive Mirror Mini Program (自适·造型镜)

An open-source WeChat Mini Program (`xr-frame` native 3D AR + local recommendation engine) designed to help people recovering from facial burns explore everyday eyewear, headwear, and appearance-management options with privacy-first local workflows.

面向颜面部烧伤康复人群的开源微信小程序工程，提供基于微信原生 `xr-frame` 的实时 3D 眼镜与头饰试戴、局部偏好推荐和本地隐私优先的形象管理流程。

## Highlights / 核心特性

- **Native `xr-frame` 3D AR Try-On**: Real-time front-camera face tracking with a full-head depth occluder, unified eyewear and headwear mounting math, soft-fabric `KHR_materials_sheen` support, and per-SKU fit calibration without external browser WebGL/Three.js runtimes.
- **Privacy-First Local Architecture**: Runs as native CommonJS with zero npm runtime bundle in the mini program, local plan storage that rejects raw images/landmarks/secrets, and an optional local Node.js (`Fastify`) mock backend (`AI_PROVIDER=mock` by default).
- **Automated Verification**: Includes 640+ Node unit tests covering recommendation scoring, AR geometry/calibration invariants, package budget checks, and static asset integrity checks, plus GitHub Actions CI.
- **Clean Open-Source Assets**: All 3D models and upstream code excerpts are tracked with explicit licenses (MIT, Apache-2.0, CC0-1.0, CC-BY-4.0) in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md). Historical unlicensed medical-journal trial photos from internal research builds have been removed; only fictional synthetic portrait fixtures are bundled.

## Repository Structure / 目录结构

- `miniprogram/`: WeChat Mini Program source (native CommonJS, pages, `packageTryon3d`, `packageTryonModels`, `packageTryonTextures`, `packageHeadwearA/B/C`, and `packageArDebug`).
- `server/`: Optional local Node.js (`Fastify`) mock and provider-adapter service (defaults to `127.0.0.1:8787`, `AI_PROVIDER=mock`).
- `tests/`: Automated unit and invariant test suite (`node --test`).
- `tools/`: Project static checker (`check_project.js`), recommendation validation reports, and offline 3D asset/thumbnail scripts.
- `docs/`: Technical architecture notes, calibration logs, asset manifests, and third-party license texts.

## Quick Start / 快速开始

### 1. Run Automated Tests and Static Checks

Requires Node.js `>= 20.19`.

```sh
npm test
npm run check
npm run recommendation:report
npm run recommendation:v2-report
```

### 2. Run the Optional Local Mock Server

```sh
cd server
npm ci
cp .env.example .env
npm test
npm start
```

The server listens on `127.0.0.1:8787` with `AI_PROVIDER=mock` by default. Never commit real `.env` files or API keys.

### 3. Open in WeChat DevTools

1. Open this repository root in WeChat DevTools (`project.config.json` uses the public `touristappid` placeholder so you can inspect and preview immediately; switch to your own AppID locally when testing on a physical device).
2. No mini program `npm` build step is required.

## Current Limitations / 当前边界与说明

- This repository is an open-source research and engineering implementation, **not** a certified medical device or production clinical release.
- Real-device AR fit verification across diverse phone models and head shapes is ongoing; simulator/bench checks do not substitute for physical-device testing.
- Optional third-party AI image providers are disabled by default and require explicit server-side configuration and governance approval before any non-mock use.

## License & Third-Party Notices / 开源协议

- Original source code in this repository is licensed under the [MIT License](./LICENSE).
- Third-party 3D assets, textures, UI design references, and code excerpts retain their respective upstream licenses. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md) and [docs/d37/ASSET-LICENSES.md](./docs/d37/ASSET-LICENSES.md) for full attribution.
