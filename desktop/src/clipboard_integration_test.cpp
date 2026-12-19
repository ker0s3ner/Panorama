#include "panorama_page.h"

#include <QApplication>
#include <QClipboard>
#include <QTest>
#include <QTcpServer>
#include <QTcpSocket>
#include <QTimer>
#include <QUuid>
#include <QWebEngineView>

int main(int argc, char **argv) {
  QApplication app(argc, argv);
  QTcpServer server;
  if (!server.listen(QHostAddress::LocalHost)) return 1;
  const QByteArray token = QUuid::createUuid().toByteArray(QUuid::WithoutBraces);
  QByteArray html = R"html(
    <!doctype html><button style="position:absolute;left:0;top:0;width:180px;height:80px"
      onclick="navigator.clipboard.writeText('panorama-copy-test')">Copy</button>
  )html";
  html.replace("panorama-copy-test", token);
  QObject::connect(&server, &QTcpServer::newConnection, &app, [&] {
    while (auto *socket = server.nextPendingConnection()) {
      QObject::connect(socket, &QTcpSocket::readyRead, socket, [socket, &html] {
        socket->readAll();
        socket->write("HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nConnection: close\r\nContent-Length: " +
                      QByteArray::number(html.size()) + "\r\n\r\n" + html);
        socket->disconnectFromHost();
      });
      QObject::connect(socket, &QTcpSocket::disconnected, socket, &QObject::deleteLater);
    }
  });

  QWebEngineProfile profile;
  PanoramaPage page(&profile);
  const QUrl url(QStringLiteral("http://127.0.0.1:%1/").arg(server.serverPort()));
  page.setServer(url);
  QWebEngineView view;
  view.setPage(&page);
  view.resize(400, 250);
  view.show();
  bool copied = false;
  QObject::connect(&page, &QWebEnginePage::loadFinished, &app, [&](bool ok) {
    if (!ok) { app.quit(); return; }
    QTimer::singleShot(700, &view, [&] {
      QWidget *target = view.focusProxy() ? view.focusProxy() : &view;
      QTest::mouseClick(target, Qt::LeftButton, Qt::NoModifier, QPoint(40, 40));
    });
  });
  QTimer poll;
  QObject::connect(&poll, &QTimer::timeout, &app, [&] {
    if (QApplication::clipboard()->text() == QString::fromLatin1(token)) {
      copied = true;
      app.quit();
    }
  });
  poll.start(100);
  QTimer::singleShot(20000, &app, &QApplication::quit);
  page.load(url);
  app.exec();
  return copied ? 0 : 1;
}
