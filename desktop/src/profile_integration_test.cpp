#include "desktop_profile.h"

#include <QApplication>
#include <QEventLoop>
#include <QTcpServer>
#include <QTcpSocket>
#include <QTemporaryDir>
#include <QTimer>
#include <QWebEnginePage>
#include <QPointer>
#include <memory>

static bool loadPage(QWebEnginePage &page, const QUrl &url) {
  QEventLoop loop;
  bool loaded = false;
  QObject::connect(&page, &QWebEnginePage::loadFinished, &loop, [&](bool ok) {
    loaded = ok;
    loop.quit();
  });
  QTimer::singleShot(10000, &loop, &QEventLoop::quit);
  page.load(url);
  loop.exec();
  return loaded;
}

static QVariant evaluate(QWebEnginePage &page, const QString &script) {
  QEventLoop loop;
  auto result = std::make_shared<QVariant>();
  const QPointer<QEventLoop> activeLoop(&loop);
  page.runJavaScript(script, [result, activeLoop](const QVariant &value) {
    *result = value;
    if (activeLoop) activeLoop->quit();
  });
  QTimer::singleShot(10000, &loop, &QEventLoop::quit);
  loop.exec();
  return *result;
}

int main(int argc, char **argv) {
  QApplication app(argc, argv);
  QTemporaryDir directory;
  QTcpServer server;
  if (!directory.isValid() || !server.listen(QHostAddress::LocalHost)) return 1;
  QObject::connect(&server, &QTcpServer::newConnection, &app, [&] {
    while (auto *socket = server.nextPendingConnection()) {
      QObject::connect(socket, &QTcpSocket::readyRead, socket, [socket] {
        socket->readAll();
        socket->write("HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: 15\r\nConnection: close\r\n\r\n<html></html>  ");
        socket->disconnectFromHost();
      });
      QObject::connect(socket, &QTcpSocket::disconnected, socket, &QObject::deleteLater);
    }
  });
  const QUrl url(QStringLiteral("http://127.0.0.1:%1/").arg(server.serverPort()));
  const auto storage = directory.filePath("storage");
  const auto cache = directory.filePath("cache");
  {
    auto *profile = createDesktopProfile(storage, cache);
    if (profile->isOffTheRecord()) return 1;
    {
      QWebEnginePage page(profile);
      page.setZoomFactor(1.3);
      if (!loadPage(page, url) || qAbs(page.zoomFactor() - 1.3) > 0.001) return 1;
      if (evaluate(page, "localStorage.setItem('test', 'persisted'); 'saved'").toString() != "saved") return 1;
    }
    delete profile;
  }
  {
    auto *profile = createDesktopProfile(storage, cache);
    bool persisted;
    {
      QWebEnginePage page(profile);
      persisted = loadPage(page, url) && evaluate(page, "localStorage.getItem('test')").toString() == "persisted";
    }
    delete profile;
    if (!persisted) return 1;
  }
  return 0;
}
