#include "download_name.h"

#include <QCoreApplication>

int main(int argc, char **argv) {
  QCoreApplication app(argc, argv);
  const struct { QString input; QString expected; } cases[] = {
    {"report.csv", "report.csv"},
    {"../../report.csv", "report.csv"},
    {"C:\\folder\\report.csv", "report.csv"},
    {"..", "download"},
    {"", "download"},
    {QStringLiteral("bad\nname.txt"), "badname.txt"},
  };
  for (const auto &entry : cases) {
    if (safeDownloadName(entry.input) != entry.expected) return 1;
  }
  return 0;
}
