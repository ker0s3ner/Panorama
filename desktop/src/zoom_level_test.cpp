#include "zoom_level.h"

int main() {
  if (boundedZoom(-1) != minimumZoom || boundedZoom(300) != maximumZoom ||
      boundedZoom(defaultZoom) != 100 ||
      boundedZoom(minimumZoom - zoomStep) != minimumZoom ||
      boundedZoom(maximumZoom + zoomStep) != maximumZoom ||
      boundedZoom(defaultZoom + zoomStep) != 110) return 1;
  return 0;
}
