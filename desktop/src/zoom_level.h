#pragma once

#include <algorithm>

inline constexpr int minimumZoom = 50;
inline constexpr int maximumZoom = 200;
inline constexpr int defaultZoom = 100;
inline constexpr int zoomStep = 10;

inline int boundedZoom(int percent) {
  return std::clamp(percent, minimumZoom, maximumZoom);
}
