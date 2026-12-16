/* Original offline driver. The FWGS brush loader and memory pools are upstream code. */
#include <stdio.h>
#include <stdlib.h>
#include <stdarg.h>
#include <time.h>
#include "common.h"
#include "mod_local.h"
#include "world.h"
#include "client.h"
#include "server.h"
#include "ref_common.h"
#include "pm_local.h"

host_parm_t host;
convar_t host_developer;

void Con_Reportf(const char *fmt, ...) { va_list va; va_start(va,fmt); vfprintf(stderr,fmt,va); va_end(va); }
void Con_DPrintf(const char *fmt, ...) { va_list va; va_start(va,fmt); vfprintf(stderr,fmt,va); va_end(va); }
void Con_Printf(const char *fmt, ...) { va_list va; va_start(va,fmt); vfprintf(stderr,fmt,va); va_end(va); }
void Host_Error(const char *fmt, ...) { va_list va; va_start(va,fmt); vfprintf(stderr,fmt,va); va_end(va); exit(2); }
void Sys_Error(const char *fmt, ...) { va_list va; va_start(va,fmt); vfprintf(stderr,fmt,va); va_end(va); exit(3); }
double Platform_DoubleTime(void) { return (double)clock() / CLOCKS_PER_SEC; }
extern int GetFSAPI(int version, fs_api_t *api, fs_globals_t **globals, fs_interface_t *interface);
static void local_fs(void) {
    char dir[4096];
    fs_interface_t io = {
        Con_Printf, Con_DPrintf, Con_Reportf, Sys_Error,
        _Mem_AllocPool, _Mem_FreePool, _Mem_Alloc, _Mem_Realloc, _Mem_Free, NULL
    };
    if (!getcwd(dir,sizeof(dir))) Sys_Error("Missing test directory");
    if (GetFSAPI(FS_API_VERSION, &g_fsapi, &FI, &io)!=FS_API_VERSION) Sys_Error("Filesystem interface mismatch");
    if (!g_fsapi.InitStdio(true,dir,"room","room","")) Sys_Error("No fixture game directory");
    g_fsapi.LoadGameInfo(0,"");
}
