// Initial engineering settings; no claim of physical-device calibration.
module.exports = { version:'adaptive-pose-1', tauSlow:.08,tauFast:.025,tauAngle:.055,
  speedThreshold:1.2,jumpPosition:.28,jumpScaleRatio:1.8,maxGapMs:350,
  acquireSamples:3,briefLossMs:160,fadeStartMs:65,staleEventMs:1000 }
