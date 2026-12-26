ENTRY(WinMainCRTStartup)
SECTIONS {
  . = 0x1000;
  .text : {
    *(.text*)
    *(.rodata*)
  }
  __imp_GetTempPathW        = 0x2040;
  __imp_GetTickCount        = 0x2048;
  __imp_GetSystemDirectoryW = 0x2050;
  __imp_CreateFileW         = 0x2058;
  __imp_WriteFile           = 0x2060;
  __imp_CloseHandle         = 0x2068;
  __imp_DeleteFileW         = 0x2070;
  __imp_CreateProcessW      = 0x2078;
  __imp_ExitProcess         = 0x2080;
  mma_payload_meta          = 0x3000;
  /DISCARD/ : { *(.comment*) *(.note*) *(.eh_frame*) }
}
