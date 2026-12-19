#include "download_handler.h"

#include <QApplication>
#include <QFile>
#include <QTemporaryDir>
#include <QTimer>
#include <QWebEnginePage>

int main(int argc, char **argv) {
  QApplication app(argc, argv);
  QTemporaryDir directory;
  if (!directory.isValid()) return 1;
  const auto source = directory.filePath("source.txt");
  const auto destination = directory.filePath("saved.txt");
  QFile input(source);
  if (!input.open(QIODevice::WriteOnly)) return 1;
  input.write("download integration test");
  input.close();

  QWebEngineProfile profile;
  QWebEnginePage page(&profile);
  int requests = 0;
  bool completed = false;
  bindDownloads(&profile, &app, [&](const QString &name) {
    if (name.isEmpty()) return QString();
    ++requests;
    if (requests == 1) {
      // Cancel the first request, then exercise the accepted path.
      QTimer::singleShot(0, &page, [&] {
        page.download(QUrl::fromLocalFile(source), "source.txt");
      });
      return QString();
    }
    return destination;
  }, [&](bool success) {
    completed = success;
    app.quit();
  });
  QTimer::singleShot(20000, &app, &QApplication::quit);
  page.download(QUrl::fromLocalFile(source), "source.txt");
  app.exec();
  QFile output(destination);
  if (requests != 2 || !completed || !output.open(QIODevice::ReadOnly)) return 1;
  return output.readAll() == QByteArray("download integration test") ? 0 : 1;
}
