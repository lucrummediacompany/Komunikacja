/* Windows 10/11 x64. No wallet access or locally stored credentials.
   All requests go through the verified HTTPS panel in the user's browser. */
#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#include <wchar.h>

static HWND input, go;
static HFONT heading, normal;
static HBRUSH bg, surface;
static const WCHAR title[] = L"Pobierz analizę dowolnego tokena";
static const WCHAR endpoint[] = L"https://api.tradingzones.app/token";

static HWND control(HWND parent, LPCWSTR cls, LPCWSTR text, DWORD style,
                    int x, int y, int width, int height, int id, HFONT font) {
    HWND h = CreateWindowExW(0, cls, text, WS_CHILD | WS_VISIBLE | style, x,y,width,height,
                             parent,(HMENU)(INT_PTR)id,GetModuleHandleW(NULL),NULL);
    SendMessage(h,WM_SETFONT,(WPARAM)font,TRUE);
    return h;
}

static void launch(HWND window) {
    WCHAR url[440] = {0}, symbol[34] = {0};
    GetWindowTextW(input,symbol,34);
    lstrcpyW(url,endpoint);
    if (*symbol) {
        lstrcatW(url,L"?symbol=");
        for (int i=0; symbol[i]; i++) {
            WCHAR c=symbol[i];
            if (c>=L'a' && c<=L'z') symbol[i]=c-32;
            else if (!((c>=L'A' && c<=L'Z') || (c>=L'0' && c<=L'9') ||
                       (c>=0x4e00 && c<=0x9fff))) {
                MessageBoxW(window,L"Wpisz sam symbol, np. SOL, bez spacji i pary walutowej.",title,MB_ICONINFORMATION);
                return;
            }
        }
        int len=lstrlenW(symbol);
        if (len>4 && (!lstrcmpW(symbol+len-4,L"USDT") || !lstrcmpW(symbol+len-4,L"USDC"))) {
            MessageBoxW(window,L"Wpisz sam symbol tokena, np. BTC, XRP lub SOL.",title,MB_ICONINFORMATION);
            return;
        }
        lstrcatW(url,symbol);
    }
    if ((INT_PTR)ShellExecuteW(window,L"open",url,NULL,NULL,SW_SHOWNORMAL)<=32)
        MessageBoxW(window,L"Otwórz https://api.tradingzones.app/token w przeglądarce z portfelem Base.",title,MB_ICONWARNING);
}

static LRESULT CALLBACK proc(HWND window,UINT msg,WPARAM wp,LPARAM lp) {
    switch(msg) {
    case WM_CREATE:
        heading=CreateFontW(-26,0,0,0,FW_BOLD,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Segoe UI");
        normal=CreateFontW(-17,0,0,0,FW_NORMAL,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"Segoe UI");
        control(window,L"STATIC",L"TRADING ZONES     /     4H     /     BASE MAINNET",0,28,21,480,26,10,normal);
        control(window,L"STATIC",title,0,28,58,514,42,11,heading);
        control(window,L"STATIC",L"Wpisz sam symbol tokena, np. BTC, XRP lub SOL.",0,28,112,516,28,12,normal);
        input=control(window,L"EDIT",L"",WS_TABSTOP|WS_BORDER|ES_UPPERCASE|ES_AUTOHSCROLL,28,151,154,38,13,heading);
        SendMessage(input,EM_SETLIMITTEXT,32,0);
        go=control(window,L"BUTTON",L"Sprawdź w przeglądarce  →",WS_TABSTOP|BS_DEFPUSHBUTTON,198,150,328,40,IDOK,normal);
        control(window,L"STATIC",L"Analiza na żądanie  1,00 USDC     •     BTC, ETH, ONDO  0,10 USDC",0,28,218,516,32,14,normal);
        control(window,L"STATIC",L"Sprawdzenie jest bezpłatne. Portfel połączysz i podpiszesz płatność na api.tradingzones.app. Wynik NO_TRADE również jest płatny. Pełne dane zapiszesz jako JSON.",0,28,258,500,82,15,normal);
        SetFocus(input);
        return 0;
    case WM_COMMAND:
        if (LOWORD(wp)==IDOK) launch(window);
        return 0;
    case WM_CTLCOLOREDIT:
        SetTextColor((HDC)wp,RGB(242,248,255));SetBkColor((HDC)wp,RGB(24,46,66));
        return (LRESULT)surface;
    case WM_CTLCOLORSTATIC:
        SetTextColor((HDC)wp,GetDlgCtrlID((HWND)lp)==10||GetDlgCtrlID((HWND)lp)==14?
                      RGB(88,230,212):RGB(231,241,253));
        SetBkMode((HDC)wp,TRANSPARENT);
        return (LRESULT)bg;
    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(window,msg,wp,lp);
}

int WINAPI WinMain(HINSTANCE instance,HINSTANCE previous,LPSTR args,int show) {
    (void)previous;(void)args;
    bg=CreateSolidBrush(RGB(11,22,34));
    surface=CreateSolidBrush(RGB(24,46,66));
    WNDCLASSW cls={0};
    cls.hInstance=instance;cls.lpfnWndProc=proc;cls.hbrBackground=bg;
    cls.lpszClassName=L"TradingZonesToken4H";cls.hCursor=LoadCursor(NULL,IDC_ARROW);
    cls.hIcon=LoadIcon(NULL,IDI_APPLICATION);
    if(!RegisterClassW(&cls))return 1;
    HWND w=CreateWindowW(cls.lpszClassName,title,WS_OVERLAPPED|WS_CAPTION|WS_SYSMENU|WS_MINIMIZEBOX,
                         CW_USEDEFAULT,CW_USEDEFAULT,574,401,NULL,NULL,instance,NULL);
    if(!w)return 1;
    ShowWindow(w,show);UpdateWindow(w);
    MSG msg;
    while(GetMessageW(&msg,NULL,0,0)>0) {
        if(msg.message==WM_KEYDOWN && msg.wParam==VK_RETURN) {launch(w);continue;}
        if(msg.message==WM_KEYDOWN && msg.wParam==VK_ESCAPE) {DestroyWindow(w);continue;}
        if(!IsDialogMessageW(w,&msg)) {TranslateMessage(&msg);DispatchMessageW(&msg);}
    }
    DeleteObject(bg);DeleteObject(surface);DeleteObject(normal);DeleteObject(heading);
    return 0;
}
