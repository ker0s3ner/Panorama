#include "server_url.h"

#include <QCoreApplication>
#include <QDebug>

int main(int argc, char **argv) {
  QCoreApplication app(argc, argv);
  const QStringList valid = {
    "http://127.0.0.1:4173", "https://example.org", "https://example.org/panorama",
    "http://[::1]:4173"
  };
  const QStringList invalid = {
    "", "example.org", "file:///tmp/index.html", "https://user:password@example.org",
    "https://example.org/?token=value", "https://example.org/#token",
    "https://example.org/?", "https://example.org/#", "https://"
  };
  for (const auto &value : valid) {
    if (!validServerUrl(value)) {
      qCritical() << "Valid server address rejected";
      return 1;
    }
  }
  for (const auto &value : invalid) {
    if (validServerUrl(value)) {
      qCritical() << "Invalid server address accepted";
      return 1;
    }
  }
  if (cleanServerUrl("  https://example.org///  ") != "https://example.org") return 1;
  if (isInsecureRemoteServer(QUrl("https://example.org")) ||
      isInsecureRemoteServer(QUrl("http://localhost:4173")) ||
      isInsecureRemoteServer(QUrl("http://127.0.0.2")) ||
      isInsecureRemoteServer(QUrl("http://[::1]:4173")) ||
      !isInsecureRemoteServer(QUrl("http://example.org")) ||
      !isInsecureRemoteServer(QUrl("http://192.168.1.10"))) return 1;
  const QUrl server("https://example.org/panorama");
  if (!isSameWebOrigin(server, QUrl("https://EXAMPLE.org:443/docs?q=1#section")) ||
      !isSameWebOrigin(QUrl("http://localhost:80"), QUrl("http://localhost/")) ||
      isSameWebOrigin(server, QUrl("http://example.org")) ||
      isSameWebOrigin(server, QUrl("https://example.org:8443")) ||
      isSameWebOrigin(server, QUrl("https://example.org.evil.test")) ||
      isSameWebOrigin(server, QUrl("https://user@example.org")) ||
      isSafeWebUrl(QUrl("file:///tmp/index.html")) ||
      isSafeWebUrl(QUrl("javascript:alert(1)")) ||
      !isSafeWebUrl(QUrl("https://example.org/docs?q=1#section"))) {
    qCritical() << "Web navigation origin validation failed";
    return 1;
  }
  return 0;
}
