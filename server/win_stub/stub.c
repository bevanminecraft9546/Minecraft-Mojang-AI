#include <stdint.h>

typedef void* HANDLE;
typedef uint32_t DWORD;
typedef int32_t BOOL;
typedef const uint16_t* LPCWSTR;
typedef uint16_t* LPWSTR;

typedef struct {
  DWORD cb;
  LPWSTR lpReserved;
  LPWSTR lpDesktop;
  LPWSTR lpTitle;
  DWORD dwX, dwY, dwXSize, dwYSize;
  DWORD dwXCountChars, dwYCountChars;
  DWORD dwFillAttribute;
  DWORD dwFlags;
  uint16_t wShowWindow;
  uint16_t cbReserved2;
  uint8_t* lpReserved2;
  HANDLE hStdInput, hStdOutput, hStdError;
} STARTUPINFOW;

typedef struct {
  HANDLE hProcess;
  HANDLE hThread;
  DWORD dwProcessId;
  DWORD dwThreadId;
} PROCESS_INFORMATION;

typedef struct {
  uint32_t payloadOffsetFromMeta;
  uint32_t payloadLength;
} PAYLOAD_META;

_Static_assert(sizeof(STARTUPINFOW) == 104, "STARTUPINFOW x64 size mismatch");
_Static_assert(sizeof(PROCESS_INFORMATION) == 24, "PROCESS_INFORMATION x64 size mismatch");

__attribute__((visibility("hidden"), ms_abi)) extern DWORD (* const volatile __imp_GetTempPathW)(DWORD, LPWSTR);
__attribute__((visibility("hidden"), ms_abi)) extern DWORD (* const volatile __imp_GetTickCount)(void);
__attribute__((visibility("hidden"), ms_abi)) extern DWORD (* const volatile __imp_GetSystemDirectoryW)(LPWSTR, DWORD);
__attribute__((visibility("hidden"), ms_abi)) extern HANDLE (* const volatile __imp_CreateFileW)(LPCWSTR, DWORD, DWORD, void*, DWORD, DWORD, HANDLE);
__attribute__((visibility("hidden"), ms_abi)) extern BOOL (* const volatile __imp_WriteFile)(HANDLE, const void*, DWORD, DWORD*, void*);
__attribute__((visibility("hidden"), ms_abi)) extern BOOL (* const volatile __imp_CloseHandle)(HANDLE);
__attribute__((visibility("hidden"), ms_abi)) extern BOOL (* const volatile __imp_DeleteFileW)(LPCWSTR);
__attribute__((visibility("hidden"), ms_abi)) extern BOOL (* const volatile __imp_CreateProcessW)(LPCWSTR, LPWSTR, void*, void*, BOOL, DWORD, void*, LPCWSTR, STARTUPINFOW*, PROCESS_INFORMATION*);
__attribute__((visibility("hidden"), ms_abi)) extern void (* const volatile __imp_ExitProcess)(DWORD);
__attribute__((visibility("hidden"))) extern const PAYLOAD_META mma_payload_meta;

static void zero_mem(void* ptr, uint32_t size) {
  volatile uint8_t* p = (volatile uint8_t*)ptr;
  for (uint32_t i = 0; i < size; i++) p[i] = 0;
}

static int append_wstr(uint16_t* dst, int pos, int maxLen, const uint16_t* src) {
  while (*src && pos < maxLen - 1) {
    dst[pos++] = *src++;
  }
  dst[pos] = 0;
  return pos;
}

__attribute__((ms_abi))
void WinMainCRTStartup(void) {
  uint16_t tempPath[304];
  uint16_t psExePath[320];
  uint16_t cmdLine[720];
  STARTUPINFOW si;
  PROCESS_INFORMATION pi;

  zero_mem(tempPath, sizeof(tempPath));
  zero_mem(psExePath, sizeof(psExePath));
  zero_mem(cmdLine, sizeof(cmdLine));
  zero_mem(&si, sizeof(si));
  zero_mem(&pi, sizeof(pi));

  DWORD len = __imp_GetTempPathW(250, tempPath);
  if (len == 0 || len > 250) {
    __imp_ExitProcess(1);
    return;
  }

  int basePos = (int)len;
  if (tempPath[basePos - 1] != (uint16_t)'\\') {
    tempPath[basePos++] = (uint16_t)'\\';
  }

  static const uint16_t prefix[] = {'m','m','a','_',0};
  basePos = append_wstr(tempPath, basePos, 290, prefix);

  // Use CREATE_NEW (1) across unique pseudo-random tick seeds to avoid clobbering existing files
  DWORD seed = __imp_GetTickCount();
  HANDLE hFile = (HANDLE)(intptr_t)-1;
  static const uint16_t suffix[] = {'.','p','s','1',0};

  for (int attempt = 0; attempt < 16; attempt++) {
    int p = basePos;
    DWORD val = seed;
    for (int i = 7; i >= 0; i--) {
      uint32_t nib = (val >> (i * 4)) & 0xF;
      tempPath[p++] = (uint16_t)(nib < 10 ? ('0' + nib) : ('a' + nib - 10));
    }
    append_wstr(tempPath, p, 303, suffix);

    // GENERIC_WRITE (0x40000000), share=0, CREATE_NEW (1), FILE_ATTRIBUTE_NORMAL (0x80)
    hFile = __imp_CreateFileW(tempPath, 0x40000000u, 0, (void*)0, 1, 0x80, (HANDLE)0);
    if (hFile != (HANDLE)(intptr_t)-1) {
      break;
    }
    seed = seed * 1664525u + 1013904223u;
  }

  if (hFile == (HANDLE)(intptr_t)-1) {
    __imp_ExitProcess(2);
    return;
  }

  const uint8_t* payload = ((const uint8_t*)&mma_payload_meta) + mma_payload_meta.payloadOffsetFromMeta;
  uint32_t remaining = mma_payload_meta.payloadLength;
  uint32_t offset = 0;
  BOOL writeOk = 1;
  while (remaining > 0) {
    DWORD written = 0;
    DWORD chunk = remaining > 65536u ? 65536u : remaining;
    if (!__imp_WriteFile(hFile, payload + offset, chunk, &written, (void*)0) || written == 0) {
      writeOk = 0;
      break;
    }
    offset += written;
    remaining -= written;
  }
  __imp_CloseHandle(hFile);

  if (!writeOk || remaining != 0) {
    __imp_DeleteFileW(tempPath);
    __imp_ExitProcess(3);
    return;
  }

  // Resolve exact System32\WindowsPowerShell\v1.0\powershell.exe to block binary planting
  DWORD sysLen = __imp_GetSystemDirectoryW(psExePath, 240);
  if (sysLen == 0 || sysLen > 240) {
    __imp_DeleteFileW(tempPath);
    __imp_ExitProcess(4);
    return;
  }
  int sPos = (int)sysLen;
  if (psExePath[sPos - 1] != (uint16_t)'\\') {
    psExePath[sPos++] = (uint16_t)'\\';
  }
  static const uint16_t psRelPath[] = {
    'W','i','n','d','o','w','s','P','o','w','e','r','S','h','e','l','l','\\',
    'v','1','.','0','\\','p','o','w','e','r','s','h','e','l','l','.','e','x','e',0
  };
  append_wstr(psExePath, sPos, 319, psRelPath);

  static const uint16_t qOpen[] = {'"',0};
  static const uint16_t psArgs[] = {
    '"',' ',
    '-','N','o','P','r','o','f','i','l','e',' ',
    '-','E','x','e','c','u','t','i','o','n','P','o','l','i','c','y',' ','B','y','p','a','s','s',' ',
    '-','S','T','A',' ',
    '-','W','i','n','d','o','w','S','t','y','l','e',' ','H','i','d','d','e','n',' ',
    '-','F','i','l','e',' ','"',0
  };
  int cpos = append_wstr(cmdLine, 0, 718, qOpen);
  cpos = append_wstr(cmdLine, cpos, 718, psExePath);
  cpos = append_wstr(cmdLine, cpos, 718, psArgs);
  cpos = append_wstr(cmdLine, cpos, 718, tempPath);
  append_wstr(cmdLine, cpos, 719, qOpen);

  si.cb = sizeof(STARTUPINFOW);
  si.dwFlags = 1;
  si.wShowWindow = 0;

  if (__imp_CreateProcessW(psExePath, cmdLine, (void*)0, (void*)0, 0, 0x08000000u, (void*)0, (LPCWSTR)0, &si, &pi)) {
    __imp_CloseHandle(pi.hThread);
    __imp_CloseHandle(pi.hProcess);
  } else {
    __imp_DeleteFileW(tempPath);
    __imp_ExitProcess(5);
    return;
  }

  __imp_ExitProcess(0);
}
