/* Trading Zones Desktop. The listener serves built-in UI only. No account data,
   upstream proxy, executable downloads or wallet RPC are handled by this process. */
#define WIN32_LEAN_AND_MEAN
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>
#include <shellapi.h>
#include <bcrypt.h>
#include <stdio.h>
#include <string.h>
#include "assets.h"

static const wchar_t title[] = L"Trading Zones | Analiza 4H";
static void error_box(const wchar_t *message) {
    MessageBoxW(NULL, message, title, MB_ICONERROR | MB_OK);
}

static int launch(unsigned port, const char *key) {
    static const wchar_t path[] = L"Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe";
    HKEY roots[] = {HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
    wchar_t file[1024], args[256], wide_key[33];
    for (unsigned i = 0; i < 33; ++i) wide_key[i] = (wchar_t)key[i];
    swprintf(args, 256, L"--app=http://127.0.0.1:%u/%ls/ --window-size=1020,840", port, wide_key);
    for (unsigned i = 0; i < 2; ++i) {
        DWORD n = sizeof file;
        if (RegGetValueW(roots[i], path, NULL, RRF_RT_REG_SZ | RRF_RT_REG_EXPAND_SZ,
                         NULL, file, &n) != ERROR_SUCCESS) continue;
        wchar_t *exe = file;
        size_t len = wcslen(file);
        if (len > 2 && file[0] == L'"' && file[len-1] == L'"') {
            file[len-1] = 0;
            exe++;
        }
        if (GetFileAttributesW(exe) != INVALID_FILE_ATTRIBUTES &&
            (INT_PTR)ShellExecuteW(NULL, L"open", exe, args, NULL, SW_SHOWNORMAL) > 32) return 1;
    }
    const wchar_t *locations[] = {
        L"%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe",
        L"%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe",
        L"%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"
    };
    for (unsigned i = 0; i < 3; ++i) {
        DWORD n = ExpandEnvironmentStringsW(locations[i], file, 1024);
        if (n && n <= 1024 && GetFileAttributesW(file) != INVALID_FILE_ATTRIBUTES &&
            (INT_PTR)ShellExecuteW(NULL, L"open", file, args, NULL, SW_SHOWNORMAL) > 32) return 1;
    }
    return 0;
}

static int write_all(SOCKET fd, const void *buf, int n) {
    const char *p = buf;
    while (n > 0) {
        int sent = send(fd, p, n, 0);
        if (sent <= 0) return 0;
        p += sent;
        n -= sent;
    }
    return 1;
}

static int serve(SOCKET fd, const char *host, const char *key) {
    char request[16384], target[128], header[1024];
    DWORD timeout = 1200;
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, (const char *)&timeout, sizeof timeout);
    setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, (const char *)&timeout, sizeof timeout);
    size_t used = 0;
    ULONGLONG deadline = GetTickCount64() + 2000;
    while (used < sizeof request - 1) {
        if (GetTickCount64() >= deadline) return 0;
        int n = recv(fd, request + used, (int)(sizeof request - 1 - used), 0);
        if (n <= 0 || memchr(request + used, 0, (size_t)n)) return 0;
        used += (size_t)n;
        request[used] = 0;
        if (strstr(request, "\r\n\r\n")) break;
    }
    char *end = strstr(request, "\r\n\r\n");
    if (!end) return 0;
    *end = 0;
    int valid_host = 0;
    char *line = strstr(request, "\r\n");
    if (!line) return 0;
    *line = 0;
    line += 2;
    while (line) {
        char *next = strstr(line, "\r\n");
        if (next) { *next = 0; next += 2; }
        if (!_strnicmp(line, "Host:", 5)) {
            if (valid_host || strcmp(line + 5 + strspn(line + 5, " \t"), host)) return 0;
            valid_host = 1;
        }
        line = next;
    }
    if (!valid_host) return 0;
    const unsigned char *body = NULL;
    const char *type = "text/plain", *status = "200 OK";
    int size = 0;
    snprintf(target, sizeof target, "GET /%s/ HTTP/1.1", key);
    if (!strcmp(request, target)) {
        body = panel; size = sizeof panel; type = "text/html";
    } else {
        snprintf(target, sizeof target, "GET /%s/token.js HTTP/1.1", key);
        if (!strcmp(request, target)) {
            body = script; size = sizeof script; type = "text/javascript";
        } else {
            snprintf(target, sizeof target, "GET /%s/alive HTTP/1.1", key);
            if (strcmp(request, target)) {
                static const char absent[] = "HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n";
                write_all(fd, absent, sizeof absent - 1);
                return 0;
            }
            status = "204 No Content";
        }
    }
    int length = snprintf(header, sizeof header,
        "HTTP/1.1 %s\r\nContent-Type: %s; charset=utf-8\r\nContent-Length: %d\r\n"
        "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\n"
        "X-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\n"
        "Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; "
        "connect-src 'self' https://api.tradingzones.app; img-src data:; frame-ancestors 'none'; "
        "base-uri 'none'; form-action 'none'\r\nConnection: close\r\n\r\n", status, type, size);
    return length > 0 && length < (int)sizeof header && write_all(fd, header, length)
        && (!size || write_all(fd, body, size));
}

int WINAPI WinMain(HINSTANCE app, HINSTANCE prev, LPSTR cmd, int show) {
    (void)app; (void)prev; (void)cmd; (void)show;
    WSADATA data;
    unsigned char bytes[16];
    char key[33], host[48];
    if (BCryptGenRandom(NULL, bytes, sizeof bytes, BCRYPT_USE_SYSTEM_PREFERRED_RNG) != 0 ||
        WSAStartup(MAKEWORD(2, 2), &data) != 0) {
        error_box(L"Nie udało się uruchomić programu. Spróbuj ponownie.");
        return 1;
    }
    for (unsigned i = 0; i < sizeof bytes; ++i) snprintf(key + i*2, 3, "%02x", bytes[i]);
    SOCKET fd = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    struct sockaddr_in addr = {0};
    addr.sin_family = AF_INET;
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    int size = sizeof addr, result = 1;
    BOOL exclusive = TRUE;
    if (fd == INVALID_SOCKET ||
        setsockopt(fd, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, (const char *)&exclusive, sizeof exclusive) ||
        bind(fd, (struct sockaddr *)&addr, size) || listen(fd, 8) ||
        getsockname(fd, (struct sockaddr *)&addr, &size)) {
        error_box(L"Nie udało się otworzyć lokalnego panelu na 127.0.0.1.");
        goto done;
    }
    unsigned port = ntohs(addr.sin_port);
    snprintf(host, sizeof host, "127.0.0.1:%u", port);
    if (!launch(port, key)) {
        error_box(L"Nie udało się otworzyć Google Chrome. Zainstaluj Chrome i uruchom program ponownie.");
        goto done;
    }
    ULONGLONG last = GetTickCount64();
    while (GetTickCount64() - last < 120000) {
        fd_set read_set;
        FD_ZERO(&read_set);
        FD_SET(fd, &read_set);
        struct timeval wait = {2, 0};
        int count = select(0, &read_set, NULL, NULL, &wait);
        if (count < 0) break;
        if (!count) continue;
        SOCKET client = accept(fd, NULL, NULL);
        if (client == INVALID_SOCKET) continue;
        if (serve(client, host, key)) {
            last = GetTickCount64();
            result = 0;
        }
        shutdown(client, SD_SEND);
        closesocket(client);
    }
    if (result) error_box(L"Chrome nie otworzył okna aplikacji. Uruchom program ponownie.");
done:
    if (fd != INVALID_SOCKET) closesocket(fd);
    WSACleanup();
    return result;
}
