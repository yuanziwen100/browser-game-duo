/* Offline Xash3D driver for locally-authored BSP maps. */
#include "offline.h"
#include <math.h>

ref_globals_t refState;
static int total, blocked, teamA, teamB, bad_vis, no_floor, overlaps;
static vec3_t spawns[256];
#include "walkcheck.h"
static void spawn(model_t *mod, const char *classname, const char *origin) {
    vec3_t point, target;
    if (sscanf(origin,"%f %f %f",&point[0],&point[1],&point[2])!=3)
        Host_Error("Missing spawn coordinates");
    int type = !Q_stricmp(classname,"info_player_start") ? 1 : 2;
    if(type == 1) teamA++; else teamB++;
    if(total >= (int)ARRAYSIZE(spawns)) Host_Error("Unexpected spawn count");
    for(int i=0;i<total;i++) {
        qboolean disjoint = false;
        for(int j=0;j<3;j++) {
            if(fabsf(spawns[i][j]-point[j]) >= host.player_maxs[0][j]-host.player_mins[0][j]) disjoint=true;
        }
        if(!disjoint) overlaps++;
    }
    spawn_group[total]=type;
    VectorCopy(point,spawns[total]);
    total++;
    mleaf_t *leaf=Mod_PointInLeaf(point,mod->nodes,mod);
    byte *vis=Mod_GetPVSForPoint(point);
    qboolean visible=leaf && vis && leaf->cluster>=0 && leaf->cluster/8<world.visbytes && CHECKVISBIT(vis,leaf->cluster);
    if(!visible) bad_vis++;
    hull_t *human=&mod->hulls[1];
    int contents=PM_HullPointContents(human,human->firstclipnode,point);
    VectorCopy(point,target);
    target[2]-=192;
    pmtrace_t trace={0};
    trace.allsolid=true;
    trace.fraction=1;
    VectorCopy(target,trace.endpos);
    PM_RecursiveHullCheck(human,human->firstclipnode,0,1,point,target,&trace);
    int clear=contents==CONTENTS_EMPTY && !trace.startsolid && !trace.allsolid;
    if(!clear) blocked++;
    if(trace.fraction>=1 || trace.plane.normal[2]<0.7) no_floor++;
    printf("SPAWN %02d group=%d xyz=(%.1f %.1f %.1f) leaf=%d pvs=%d standing=%s ground_drop=%.2f\n",
        total,type,point[0],point[1],point[2],leaf?leaf->cluster:-1,!!visible,clear?"ok":"blocked",trace.fraction*192);
}
static void entities(model_t *mod) {
    char token[MAX_TOKEN], key[MAX_TOKEN], classname[MAX_TOKEN], origin[MAX_TOKEN];
    char brush[MAX_TOKEN], skyname[MAX_TOKEN]="", soundfile[MAX_TOKEN]="";
    int submodels=0,ladders=0,views=0,solid_views=0,other_inline=0;
    char *e=mod->entities;
    int count=0;
    while ((e=COM_ParseFile(e,token,sizeof(token)))) {
        if (strcmp(token,"{")) Host_Error("Expected entity");
        classname[0]=origin[0]=brush[0]=0;
        while((e=COM_ParseFile(e,key,sizeof(key))) && strcmp(key,"}")) {
            if(!(e=COM_ParseFile(e,token,sizeof(token)))) Host_Error("Entity value missing");
            if(!strcmp(key,"classname")) Q_strncpy(classname,token,sizeof(classname));
            if(!strcmp(key,"model")) Q_strncpy(brush,token,sizeof(brush));
            if(!strcmp(key,"skyname")) Q_strncpy(skyname,token,sizeof(skyname));
            if(!strcmp(key,"message") && !Q_stricmp(token,"monsoon/drizzle.wav")) Q_strncpy(soundfile,token,sizeof(soundfile));
            if(!strcmp(key,"origin")) Q_strncpy(origin,token,sizeof(origin));
        }
        if(!e) Host_Error("Unterminated entity");
        count++;
        if(brush[0]=='*') {
            int index=Q_atoi(brush+1);
            if(index<=0 || index>=mod->numsubmodels) Host_Error("Invalid inline model %s",brush);
            model_t *sub=Mod_ForName(brush,true,false);
            if(!sub || sub->type!=mod_brush) Host_Error("Unloaded inline model %s",brush);
            submodels++;
            if(!Q_stricmp(classname,"func_hostage_rescue")) {
                rescue_zones++;
                rescue=sub;
            }
            if(!Q_stricmp(classname,"func_ladder")) ladders++;
            if(Q_stricmp(classname,"func_ladder") && Q_stricmp(classname,"func_illusionary") &&
               Q_stricmp(classname,"func_buyzone") && Q_stricmp(classname,"func_hostage_rescue"))
                other_inline++;
        }
        if(!Q_stricmp(classname,"hostage_entity")) {
            if(actors>=(int)ARRAYSIZE(people)) Host_Error("Too many actors");
            if(sscanf(origin,"%f %f %f",&people[actors][0],&people[actors][1],&people[actors][2])!=3)
                Host_Error("Missing actor origin");
            actors++;
        }
        if(!Q_stricmp(classname,"info_intermission")) {
            vec3_t position;
            Q_atov(position,origin,3);
            mleaf_t *leaf=Mod_PointInLeaf(position,mod->nodes,mod);
            views++;
            if(!leaf || leaf->contents==CONTENTS_SOLID) {
                printf("CAMERA inside solid at %s\n",origin);
                solid_views++;
            }
        }
        if(!Q_stricmp(classname,"info_player_start")||!Q_stricmp(classname,"info_player_deathmatch"))
            spawn(mod,classname,origin);
    }
    if(other_inline && (actors || rescue_zones))
        Host_Error("Additional brush entities require explicit collision checks");
    printf("ENV skyname=%s ambience=%s inline_models=%d ladders=%d cameras=%d solid_cameras=%d\n",skyname,soundfile,submodels,ladders,views,solid_views);
    printf("HULLS overlapping_starts=%d missing_ground=%d\n",overlaps,no_floor);
    printf("ENTITIES count=%d starts=%d group1=%d group2=%d blocked=%d invalid_visibility=%d\n",count,total,teamA,teamB,blocked,bad_vis);
}
int main(int argc,char **argv) {
    if(argc!=2 || strstr(argv[1],"/") || !*argv[1]) return 1;
    host.mempool=Mem_AllocPool("Local offline tester");
    local_fs();
    com_studiocache=Mem_AllocPool("Studio Cache");
    Mod_InitStudioHull();
    Pmove_Init();
    // Only reproduce the map-loading phase. No sockets or server loop.
    sv.state=ss_loading;
    svs.maxclients=2;
    host_developer.value=1;
    char map[MAX_QPATH];
    Q_snprintf(map,sizeof(map),"maps/%s.bsp",argv[1]);
    unsigned flags=SV_MapIsValid(argv[1],NULL);
    printf("SV_MapIsValid flags=0x%X\n",flags);
    if(!FBitSet(flags,MAP_IS_EXIST)||FBitSet(flags,MAP_INVALID_VERSION)) Host_Error("SV_MapIsValid rejected map");
    model_t *mod=Mod_LoadWorld(map,true);
    if(!mod || !FBitSet(mod->flags,MODEL_WORLD) || mod->type!=mod_brush) Host_Error("No world model");
    sv.worldmodel=sv.models[WORLD_INDEX]=mod;
    int lit=0, sky=0, light_refs=0;
    for(int i=0;i<mod->numsurfaces;i++) {
        // An address alone can point at an empty style list. Only count active lightmaps.
        if(mod->surfaces[i].samples) {
            light_refs++;
            if(mod->surfaces[i].styles[0]!=255) lit++;
        }
        if(FBitSet(mod->surfaces[i].flags,SURF_DRAWSKY)) sky++;
    }
    printf("WORLD version=%d models=%d surfaces=%d lit=%d sky=%d light_refs=%d textures=%d nodes=%d leaves=%d clipnodes=%d\n",
      world.version,mod->numsubmodels,mod->numsurfaces,lit,sky,light_refs,mod->numtextures,mod->numnodes,mod->numleafs,mod->numclipnodes);
    printf("BOUNDS min=(%.1f %.1f %.1f) max=(%.1f %.1f %.1f) pvs_bytes=%zu phs=%d\n",
      world.mins[0],world.mins[1],world.mins[2],world.maxs[0],world.maxs[1],world.maxs[2],world.visbytes,world.compressed_phs!=NULL);
    if(world.version!=30 || !mod->entities || !mod->nodes || !mod->hulls[1].planes) Host_Error("Incomplete model data");
    entities(mod);
    int walk_ok=walk_check(mod);
    Mem_Check();
    Mod_FreeAll();
    Mem_FreePool(&com_studiocache);
    g_fsapi.ShutdownStdio();
    Mem_FreePool(&host.mempool);
    return (!walk_ok||blocked||bad_vis||!total||no_floor||overlaps) ? 5 : 0;
}
